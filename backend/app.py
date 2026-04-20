from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
from pandas.errors import EmptyDataError
from transformer import DataTransformer
from database import MongoManager
from configuration import default_config_template, normalize_config_payload, validate_config_against_dataframe
import os
from werkzeug.utils import secure_filename

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, '..', 'frontend', 'dist'))
if os.path.exists(FRONTEND_DIR):
    app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='/')
else:
    app = Flask(__name__)

CORS(app) # Importante para que React pueda comunicarse
db = MongoManager()

UPLOAD_FOLDER = os.path.join(BASE_DIR, 'uploads')
OUTPUT_FOLDER = os.path.join(BASE_DIR, 'outputs')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(OUTPUT_FOLDER, exist_ok=True)


def _read_table_flexible(path, nrows=None):
    """Read CSV/XLSX with multiple parsing strategies for real-world files."""
    ext = os.path.splitext(path)[1].lower()
    if ext in {'.xlsx', '.xls'}:
        return pd.read_excel(path, nrows=nrows)

    encodings = ['utf-8-sig', 'utf-8', 'latin-1', 'cp1252']
    separators = [None, ',', ';', '\t', '|']
    last_error = None

    for enc in encodings:
        for sep in separators:
            try:
                if sep is None:
                    df = pd.read_csv(path, sep=None, engine='python', encoding=enc, nrows=nrows)
                else:
                    df = pd.read_csv(path, sep=sep, engine='python', encoding=enc, nrows=nrows)

                # Skip parser attempts that produced no columns.
                if len(df.columns) == 0:
                    continue
                return df
            except Exception as exc:
                last_error = exc
                continue

    if isinstance(last_error, EmptyDataError):
        raise ValueError('El archivo esta vacio o no contiene cabeceras validas')
    raise ValueError(f'No se pudo interpretar el archivo: {last_error}')


def _json_safe_records(df):
    """Convert DataFrame rows to JSON-safe dicts (NaN -> null)."""
    safe_df = df.astype(object).where(pd.notna(df), None)
    return safe_df.to_dict(orient='records')


def _json_safe_value(value):
    if value is None or pd.isna(value):
        return None
    if isinstance(value, pd.Timestamp):
        return value.isoformat()
    if hasattr(value, 'item'):
        try:
            return value.item()
        except Exception:
            pass
    return value


def _classify_series(series):
    if pd.api.types.is_bool_dtype(series):
        return 'booleano'
    if pd.api.types.is_numeric_dtype(series):
        return 'numerico'
    if pd.api.types.is_datetime64_any_dtype(series):
        return 'fecha'

    sample = series.dropna().astype(str).head(20)
    if len(sample) > 0:
        parsed = pd.to_datetime(sample, errors='coerce', utc=True)
        if parsed.notna().mean() >= 0.8:
            return 'fecha'
    return 'texto'


def _build_dataset_profile(df):
    total_rows = int(len(df))
    total_columns = int(len(df.columns))
    duplicate_rows = int(df.duplicated().sum()) if total_rows else 0
    null_cells = int(df.isna().sum().sum()) if total_rows and total_columns else 0
    total_cells = total_rows * total_columns if total_rows and total_columns else 0

    columns_profile = []
    for column in df.columns:
        series = df[column]
        null_count = int(series.isna().sum())
        unique_count = int(series.nunique(dropna=True))
        profile = {
            'name': column,
            'type': _classify_series(series),
            'null_count': null_count,
            'null_pct': round((null_count / total_rows) * 100, 2) if total_rows else 0,
            'unique_count': unique_count,
            'unique_pct': round((unique_count / total_rows) * 100, 2) if total_rows else 0,
            'sample_values': [
                _json_safe_value(value) for value in series.dropna().astype(object).head(3).tolist()
            ],
        }

        if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
            numeric_series = pd.to_numeric(series, errors='coerce')
            q1 = numeric_series.quantile(0.25)
            q3 = numeric_series.quantile(0.75)
            iqr = q3 - q1
            outlier_count = 0
            if pd.notna(iqr) and iqr > 0:
                lower = q1 - 1.5 * iqr
                upper = q3 + 1.5 * iqr
                outlier_count = int(((numeric_series < lower) | (numeric_series > upper)).sum())
            profile.update({
                'min': None if numeric_series.dropna().empty else round(float(numeric_series.min()), 4),
                'max': None if numeric_series.dropna().empty else round(float(numeric_series.max()), 4),
                'mean': None if numeric_series.dropna().empty else round(float(numeric_series.mean()), 4),
                'outlier_count': outlier_count,
            })

        columns_profile.append(profile)

    return {
        'dataset': {
            'rows': total_rows,
            'columns': total_columns,
            'duplicate_rows': duplicate_rows,
            'duplicate_pct': round((duplicate_rows / total_rows) * 100, 2) if total_rows else 0,
            'null_cells': null_cells,
            'null_pct': round((null_cells / total_cells) * 100, 2) if total_cells else 0,
        },
        'columns': columns_profile,
    }


def _build_value_counts(series, include_nulls=False, only_unique_once=False, search_text=''):
    """Build frequency rows for a series with optional filtering/search."""
    if series is None:
        return [], 0

    source = series if include_nulls else series.dropna()
    if source.empty:
        return [], 0

    counts = source.value_counts(dropna=not include_nulls)
    if only_unique_once:
        counts = counts[counts == 1]

    search = str(search_text or '').strip().lower()
    if search:
        counts = counts[counts.index.map(lambda value: search in str(value).lower())]

    total_base = int(len(source))
    rows = []
    for value, count in counts.items():
        safe_value = _json_safe_value(value)
        label = '(nulo)' if safe_value is None else str(safe_value)
        rows.append({
            'value': safe_value,
            'label': label,
            'count': int(count),
            'pct': round((int(count) / total_base) * 100, 2) if total_base else 0,
        })

    return rows, total_base


def _apply_transformations(transformer, transformations):
    for item in transformations:
        tipo = item.get('tipo')
        if tipo == 'binarizar':
            transformer.binarizar(
                item['col'],
                item.get('mapeo', {}),
                item.get('valores_si', []),
                item.get('valores_no', []),
            )
        elif tipo == 'binarizar_nueva':
            transformer.binarizar_nueva_columna(
                item['col'],
                item.get('nueva_col', ''),
                item.get('mapeo', {}),
                item.get('valores_si', []),
                item.get('valores_no', []),
            )
        elif tipo == 'recodificar':
            transformer.recodificar(item['col'], item.get('cambios', {}))
        elif tipo == 'corregir_outliers':
            transformer.corregir_outliers(item['col'], item.get('metodo', 'clip'))
        elif tipo == 'calcular_nueva':
            transformer.calcular_nueva_columna(
                item['col'],
                item.get('nueva_col', ''),
                item.get('operacion', 'multiplicar'),
                item.get('valor', 1),
                item.get('decimales'),
            )
        elif tipo == 'texto_derivado':
            transformer.derivar_texto(
                item['col'],
                item.get('nueva_col', ''),
                item.get('operacion', 'upper'),
            )
        elif tipo == 'imputar_nulos':
            transformer.imputar_nulos(
                item['col'],
                item.get('estrategia', 'media'),
                item.get('valor_relleno'),
                item.get('nueva_col', ''),
            )
        elif tipo == 'escalar_columna':
            transformer.escalar_columna(
                item['col'],
                item.get('nueva_col', ''),
                item.get('operacion', 'minmax'),
                item.get('decimales'),
            )
        elif tipo == 'operar_columnas':
            transformer.operar_entre_columnas(
                item['col'],
                item.get('col2', ''),
                item.get('nueva_col', ''),
                item.get('operacion', 'sumar'),
                item.get('decimales'),
            )
        elif tipo == 'fecha_derivada':
            transformer.derivar_fecha(
                item['col'],
                item.get('nueva_col', ''),
                item.get('operacion', 'year'),
            )
        elif tipo == 'columna_condicional':
            transformer.crear_columna_condicional(
                item.get('conditions', []),
                item.get('nueva_col', ''),
                item.get('true_value', 1),
                item.get('false_value', 0),
                item.get('logic', 'all'),
            )
        elif tipo == 'concatenar_columnas':
            transformer.concatenar_columnas(
                item['col'],
                item.get('col2', ''),
                item.get('nueva_col', ''),
                item.get('separador', ' '),
            )
        elif tipo == 'indicador_compuesto':
            transformer.crear_indicador_compuesto(
                item.get('source_columns', []),
                item.get('nueva_col', ''),
                item.get('match_mode', 'all_equal'),
                item.get('compare_value', 1),
                item.get('true_value', 1),
                item.get('false_value', 0),
                item.get('min_matches'),
            )


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({
        "status": "ok",
        "mongo_disponible": db.disponible()
    })


@app.route('/api/datasets', methods=['GET'])
def list_datasets():
    if not db.disponible():
        return jsonify({"error": "MongoDB no disponible"}), 503
    try:
        limit = request.args.get('limit', default=25, type=int)
        limit = max(1, min(limit, 100))
        items = db.listar_datasets(limit=limit)
        return jsonify({"items": items, "total": len(items)})
    except Exception as exc:
        return jsonify({"error": f"No se pudo listar datasets: {str(exc)}"}), 500


@app.route('/api/presets', methods=['GET'])
def list_presets():
    if not db.disponible():
        return jsonify({"error": "MongoDB no disponible"}), 503
    try:
        limit = request.args.get('limit', default=50, type=int)
        limit = max(1, min(limit, 100))
        items = db.listar_plantillas(limit=limit)
        return jsonify({"items": items, "total": len(items)})
    except Exception as exc:
        return jsonify({"error": f"No se pudieron listar presets: {str(exc)}"}), 500


@app.route('/api/presets', methods=['POST'])
def save_preset():
    if not db.disponible():
        return jsonify({"error": "MongoDB no disponible"}), 503

    payload = request.json or {}
    preset_name = str(payload.get('name', '')).strip()
    description = str(payload.get('description', '')).strip()
    filename = payload.get('filename')
    source_dataset_id = payload.get('source_dataset_id')
    visible_columns = payload.get('visible_columns', [])

    if not preset_name:
        return jsonify({"error": "El preset necesita un nombre"}), 400

    normalized = normalize_config_payload(payload, filename=filename, source_dataset_id=source_dataset_id)

    if filename:
        csv_path = os.path.join(UPLOAD_FOLDER, secure_filename(filename))
        if os.path.exists(csv_path):
            try:
                df = _read_table_flexible(csv_path)
                validation_errors = validate_config_against_dataframe(normalized, df, stage='report')
                if validation_errors:
                    return jsonify({"error": "Configuracion invalida", "details": validation_errors}), 400
            except Exception as exc:
                return jsonify({"error": f"No se pudo validar el preset: {str(exc)}"}), 400

    try:
        preset_id = db.guardar_plantilla({
            'name': preset_name,
            'description': description,
            'filename': filename,
            'source_dataset_id': source_dataset_id,
            'analysis': normalized['analysis'],
            'report': normalized['report'],
            'visible_columns': visible_columns if isinstance(visible_columns, list) else [],
            'version': normalized['version'],
        })
        return jsonify({
            'id': preset_id,
            'name': preset_name,
            'description': description,
            'analysis': normalized['analysis'],
            'report': normalized['report'],
            'visible_columns': visible_columns if isinstance(visible_columns, list) else [],
            'version': normalized['version'],
            'storage': 'mongo',
        }), 201
    except Exception as exc:
        return jsonify({"error": f"No se pudo guardar el preset: {str(exc)}"}), 500


@app.route('/api/presets/<preset_id>', methods=['DELETE'])
def delete_preset(preset_id):
    if not db.disponible():
        return jsonify({"error": "MongoDB no disponible"}), 503
    try:
        deleted = db.eliminar_plantilla(preset_id)
        if not deleted:
            return jsonify({"error": "Preset no encontrado"}), 404
        return jsonify({"message": "Preset eliminado"})
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"No se pudo eliminar el preset: {str(exc)}"}), 500

@app.route('/api/upload', methods=['POST'])
def upload_csv():
    if 'file' not in request.files:
        return jsonify({"error": "No hay archivo"}), 400
 
    file = request.files['file']
    if not file.filename:
        return jsonify({"error": "Nombre de archivo invalido"}), 400

    safe_name = secure_filename(file.filename)
    ext = os.path.splitext(safe_name)[1].lower()
    if ext not in {'.csv', '.xlsx', '.xls'}:
        return jsonify({"error": "Formato no soportado. Usa CSV o Excel (.xlsx/.xls)."}), 400

    path = os.path.join(UPLOAD_FOLDER, safe_name)
    file.save(path)

    try:
        df = _read_table_flexible(path)
    except Exception as exc:
        return jsonify({"error": f"No se pudo leer el CSV: {str(exc)}"}), 400

    columnas = df.columns.tolist()
    data_preview = _json_safe_records(df.head(5))
    profile = _build_dataset_profile(df)
    config_template = default_config_template(filename=safe_name, columns=columnas)

    mongo_dataset_id = None
    if db.disponible():
        try:
            mongo_dataset_id = db.guardar_dataset(
                filename=safe_name,
                stage='upload',
                df=df,
                profile=profile,
                config=config_template,
            )
        except Exception:
            # Keep upload success even if Mongo insert fails.
            mongo_dataset_id = None

    return jsonify({
        "filename": safe_name,
        "columns": columnas,
        "preview": data_preview,
        "profile": profile,
        "config_template": config_template,
        "mongo_dataset_id": mongo_dataset_id,
    })

@app.route('/api/process', methods=['POST'])
def process_data():
    payload = request.json or {}
    filename = payload.get('filename')
    source_dataset_id = payload.get('source_dataset_id')

    if not filename:
        return jsonify({"error": "Falta el nombre del archivo"}), 400

    csv_path = os.path.join(UPLOAD_FOLDER, secure_filename(filename))
    if not os.path.exists(csv_path):
        return jsonify({"error": "Archivo no encontrado en el servidor"}), 404

    # 1. Cargar Data
    try:
        df = _read_table_flexible(csv_path)
    except Exception as exc:
        return jsonify({"error": f"No se pudo leer el CSV: {str(exc)}"}), 400

    config = normalize_config_payload(payload, filename=filename, source_dataset_id=source_dataset_id)
    validation_errors = validate_config_against_dataframe(config, df, stage='process')
    if validation_errors:
        return jsonify({"error": "Configuracion invalida", "details": validation_errors}), 400

    selected_columns = config['analysis']['selected_columns']
    active_transformations = [
        item for item in config['analysis']['transformations'] if item.get('enabled', True) is not False
    ]

    rows_before = len(df)
    transformer = DataTransformer(df)

    # 2. Aplicar lógica dinámica basada en el diccionario
    transformer.aplicar_filtros(config['analysis']['filters'])

    _apply_transformations(transformer, active_transformations)

    df_final = transformer.obtener_resultado()

    if isinstance(selected_columns, list) and len(selected_columns) > 0:
        valid_columns = [c for c in selected_columns if c in df_final.columns]
        if valid_columns:
            df_final = df_final[valid_columns]

    rows_after = len(df_final)

    # 3. Guardar resultado limpio (Temporal)
    output_filename = f"clean_{secure_filename(filename)}"
    output_path = os.path.join(OUTPUT_FOLDER, output_filename)
    df_final.to_csv(output_path, index=False)

    mongo_dataset_id = None
    if db.disponible():
        try:
            mongo_dataset_id = db.guardar_dataset(
                filename=filename,
                stage='process',
                df=df_final,
                profile=_build_dataset_profile(df_final),
                config=config,
                output_file=output_filename,
                parent_id=source_dataset_id,
            )
        except Exception:
            mongo_dataset_id = None

    return jsonify({
        "message": "Procesamiento completado",
        "download_path": f"/api/download/{output_filename}",
        "summary": {
            "rows_before": rows_before,
            "rows_after": rows_after,
            "columns": df_final.columns.tolist(),
            "selected_columns": len(df_final.columns.tolist()),
            "applied_transforms": len(active_transformations),
            "applied_filters": len(config['analysis']['filters'])
        },
        "preview": _json_safe_records(df_final.head(5)),
        "applied_rules": {
            "version": config.get('version', 1),
            "source": config.get('source', {}),
            "analysis": config.get('analysis', {}),
        },
        "mongo_dataset_id": mongo_dataset_id,
    })


@app.route('/api/download/<path:filename>', methods=['GET'])
def download_processed_file(filename):
    return send_from_directory(OUTPUT_FOLDER, filename, as_attachment=True)


@app.route('/api/report', methods=['POST'])
def generate_report():
    payload = request.json or {}
    filename = payload.get('filename')
    source_dataset_id = payload.get('source_dataset_id')

    if not filename:
        return jsonify({"error": "Falta el nombre del archivo"}), 400

    csv_path = os.path.join(UPLOAD_FOLDER, secure_filename(filename))
    if not os.path.exists(csv_path):
        return jsonify({"error": "Archivo no encontrado en el servidor"}), 404

    try:
        df = _read_table_flexible(csv_path)
    except Exception as exc:
        return jsonify({"error": f"No se pudo leer el archivo: {str(exc)}"}), 400

    config = normalize_config_payload(payload, filename=filename, source_dataset_id=source_dataset_id)
    validation_errors = validate_config_against_dataframe(config, df, stage='report')
    if validation_errors:
        return jsonify({"error": "Configuracion invalida", "details": validation_errors}), 400

    active_transformations = [
        item for item in config['analysis']['transformations'] if item.get('enabled', True) is not False
    ]

    rows_before = len(df)
    transformer = DataTransformer(df)

    transformer.aplicar_filtros(config['analysis']['filters'])

    _apply_transformations(transformer, active_transformations)

    df_final = transformer.obtener_resultado()

    selected_columns = config['analysis']['selected_columns']
    if isinstance(selected_columns, list) and len(selected_columns) > 0:
        valid_cols = [c for c in selected_columns if c in df_final.columns]
        if valid_cols:
            df_final = df_final[valid_cols]

    config_summary = {
        'rows_before': rows_before,
        'rows_after': len(df_final),
        'applied_transforms': len(active_transformations),
        'applied_filters': len(config['analysis']['filters']),
        'selected_columns': len(df_final.columns),
    }

    profile = _build_dataset_profile(df_final)

    base_name = os.path.splitext(secure_filename(filename))[0]
    from datetime import datetime as _dt
    _ts = _dt.now().strftime('%Y%m%d_%H%M%S')
    report_name = f"report_{base_name}_{_ts}.pdf"
    report_path = os.path.join(OUTPUT_FOLDER, report_name)

    try:
        import sys
        sys.path.insert(0, BASE_DIR)
        from utils.pdf_generator import crear_reporte_pdf
        crear_reporte_pdf(
            df=df_final,
            profile=profile,
            config_summary=config_summary,
            output_path=report_path,
            analysis_config=config['analysis'],
            source_info=config.get('source', {}),
            title=config['report'].get('title', 'Reporte de Analisis'),
            description=config['report'].get('description', ''),
            sections=config['report'].get('sections', []),
            report_columns=config['report'].get('report_columns') or None,
            metrics=config['report'].get('metrics', []),
            column_aliases=config['report'].get('column_aliases', {}),
            narratives=config['report'].get('narratives', {}),
            include_issues_report=config['report'].get('include_issues_report', True),
            include_executive_summary=config['report'].get('include_executive_summary', True),
            include_methodology=config['report'].get('include_methodology', True),
            include_data_dictionary=config['report'].get('include_data_dictionary', True),
            include_audit_trail=config['report'].get('include_audit_trail', True),
            include_charts=config['report'].get('include_charts', True),
            include_profile=config['report'].get('include_profile', True),
            include_preview=config['report'].get('include_preview', True),
        )
    except Exception as exc:
        import traceback
        return jsonify({"error": f"Error generando PDF: {str(exc)}", "detail": traceback.format_exc()}), 500

    mongo_dataset_id = None
    if db.disponible():
        try:
            mongo_dataset_id = db.guardar_dataset(
                filename=filename,
                stage='report',
                df=df_final,
                profile=profile,
                config=config,
                output_file=report_name,
                parent_id=source_dataset_id,
            )
        except Exception:
            mongo_dataset_id = None

    return jsonify({
        "message": "Reporte generado correctamente",
        "download_path": f"/api/download/{report_name}",
        "mongo_dataset_id": mongo_dataset_id,
    })


@app.route('/api/value-counts', methods=['POST'])
def column_value_counts():
    payload = request.json or {}
    filename = payload.get('filename')
    column = payload.get('column')

    if not filename:
        return jsonify({'error': 'Falta el nombre del archivo'}), 400
    if not column:
        return jsonify({'error': 'Falta la columna a analizar'}), 400

    csv_path = os.path.join(UPLOAD_FOLDER, secure_filename(filename))
    if not os.path.exists(csv_path):
        return jsonify({'error': 'Archivo no encontrado en el servidor'}), 404

    try:
        df = _read_table_flexible(csv_path)
    except Exception as exc:
        return jsonify({'error': f'No se pudo leer el archivo: {str(exc)}'}), 400

    if column not in df.columns:
        return jsonify({'error': f'La columna "{column}" no existe en el dataset'}), 400

    filters = payload.get('filters', [])
    if isinstance(filters, list) and filters:
        transformer = DataTransformer(df)
        transformer.aplicar_filtros(filters)
        df = transformer.obtener_resultado()

    include_nulls = bool(payload.get('include_nulls', False))
    only_unique_once = bool(payload.get('only_unique_once', False))
    search_text = payload.get('search', '')
    top_n = payload.get('top_n', 50)
    try:
        top_n = max(1, min(int(top_n), 500))
    except Exception:
        top_n = 50

    rows, total_base = _build_value_counts(
        series=df[column],
        include_nulls=include_nulls,
        only_unique_once=only_unique_once,
        search_text=search_text,
    )

    total_distinct = len(rows)
    top_rows = rows[:top_n]

    return jsonify({
        'column': column,
        'rows_filtered': int(len(df)),
        'total_base': total_base,
        'total_distinct': total_distinct,
        'returned': len(top_rows),
        'items': top_rows,
        'params': {
            'include_nulls': include_nulls,
            'only_unique_once': only_unique_once,
            'search': str(search_text or ''),
            'top_n': top_n,
            'filters_count': len(filters) if isinstance(filters, list) else 0,
        },
    })





# SPA fallback: sirve React para rutas que NO sean /api/
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_react(path):
    # No interceptar rutas de API
    if path.startswith('api/'):
        return jsonify({"error": "Not Found"}), 404
        
    # Si el archivo existe en dist, servirlo directamente (CSS, JS, imágenes)
    full_path = os.path.join(FRONTEND_DIR, path) if path else ''
    if path and os.path.exists(full_path) and os.path.isfile(full_path):
        return send_from_directory(FRONTEND_DIR, path)
        
    # Para cualquier otra ruta, servir index.html (SPA routing)
    if os.path.exists(os.path.join(FRONTEND_DIR, 'index.html')):
        return send_from_directory(FRONTEND_DIR, 'index.html')
    
    return jsonify({"error": "Frontend not built or path not found"}), 404


if __name__ == '__main__':
    # On Windows, the debug reloader can occasionally crash with WinError 10038.
    # Keep debug mode but disable the reloader/threaded server for stability.
    app.run(debug=True, port=5000, use_reloader=False, threaded=False)