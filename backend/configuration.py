import os

import pandas as pd


FILTER_OPERATORS = {'==', '!=', 'contains', '>', '<', '>=', '<=', 'in'}
TRANSFORM_TYPES = {
    'binarizar',
    'binarizar_nueva',
    'recodificar',
    'corregir_outliers',
    'calcular_nueva',
    'texto_derivado',
    'concatenar_columnas',
    'indicador_compuesto',
    'imputar_nulos',
    'escalar_columna',
    'operar_columnas',
    'fecha_derivada',
    'columna_condicional',
}
OUTLIER_METHODS = {'clip', 'mediana', 'media', 'eliminar'}
NUMERIC_DERIVED_OPERATIONS = {'sumar', 'restar', 'multiplicar', 'dividir'}
TEXT_DERIVED_OPERATIONS = {'upper', 'lower', 'title', 'trim', 'length'}
COMPOSITE_MATCH_MODES = {'all_equal', 'any_equal', 'at_least_n'}
IMPUTE_STRATEGIES = {'media', 'mediana', 'moda', 'constante'}
SCALING_METHODS = {'minmax', 'zscore', 'robust'}
DATE_DERIVED_PARTS = {'year', 'month', 'day', 'quarter', 'weekday', 'week'}
METRIC_TYPES = {
    'count_non_null',
    'unique_count',
    'sum',
    'mean',
    'min',
    'max',
    'median',
    'null_pct',
    'non_null_pct',
    'group_count',
    'std',
    'variance',
    'p25',
    'p75',
    'mode',
    'group_mean',
    'correlation',
}


def _clean_string_list(values):
    if not isinstance(values, list):
        return []
    cleaned = []
    for value in values:
        text = str(value).strip()
        if text:
            cleaned.append(text)
    return cleaned


def _clean_filter(item):
    if not isinstance(item, dict):
        return None
    return {
        'col': str(item.get('col', '')).strip(),
        'op': str(item.get('op', '')).strip(),
        'val': item.get('val'),
    }


def _clean_transformation(item):
    if not isinstance(item, dict):
        return None
    return {
        'tipo': str(item.get('tipo', '')).strip(),
        'col': str(item.get('col', '')).strip(),
        'col2': str(item.get('col2', '')).strip(),
        'source_columns': _clean_string_list(item.get('source_columns', [])),
        'nueva_col': str(item.get('nueva_col', '')).strip(),
        'mapeo': item.get('mapeo', {}) if isinstance(item.get('mapeo', {}), dict) else {},
        'valores_si': _clean_string_list(item.get('valores_si', [])),
        'valores_no': _clean_string_list(item.get('valores_no', [])),
        'cambios': item.get('cambios', {}) if isinstance(item.get('cambios', {}), dict) else {},
        'metodo': str(item.get('metodo', 'clip')).strip() or 'clip',
        'estrategia': str(item.get('estrategia', '')).strip(),
        'operacion': str(item.get('operacion', '')).strip(),
        'valor': item.get('valor'),
        'valor_relleno': item.get('valor_relleno'),
        'decimales': item.get('decimales'),
        'separador': item.get('separador', ' '),
        'match_mode': str(item.get('match_mode', 'all_equal')).strip() or 'all_equal',
        'compare_value': item.get('compare_value', 1),
        'true_value': item.get('true_value', 1),
        'false_value': item.get('false_value', 0),
        'min_matches': item.get('min_matches'),
        'conditions': item.get('conditions', []) if isinstance(item.get('conditions', []), list) else [],
        'logic': str(item.get('logic', 'all')).strip() or 'all',
        'enabled': item.get('enabled', True) is not False,
        'source_values': _clean_string_list(item.get('source_values', [])),
    }


def _normalize_quality_rules(raw_quality):
    raw_quality = raw_quality if isinstance(raw_quality, dict) else {}
    max_null_pct_by_column = raw_quality.get('max_null_pct_by_column', {})
    if not isinstance(max_null_pct_by_column, dict):
        max_null_pct_by_column = {}

    normalized_by_column = {}
    for key, value in max_null_pct_by_column.items():
        column_name = str(key).strip()
        if not column_name:
            continue
        try:
            normalized_by_column[column_name] = float(value)
        except Exception:
            continue

    max_dataset_null_pct = raw_quality.get('max_dataset_null_pct')
    try:
        if max_dataset_null_pct not in (None, ''):
            max_dataset_null_pct = float(max_dataset_null_pct)
        else:
            max_dataset_null_pct = None
    except Exception:
        max_dataset_null_pct = None

    return {
        'required_columns': _clean_string_list(raw_quality.get('required_columns', [])),
        'reject_duplicates': raw_quality.get('reject_duplicates', False) is True,
        'max_dataset_null_pct': max_dataset_null_pct,
        'max_null_pct_by_column': normalized_by_column,
    }


def default_config_template(filename=None, columns=None):
    columns = list(columns or [])
    return {
        'version': 1,
        'source': {
            'filename': filename,
            'basename': os.path.splitext(filename)[0] if filename else None,
        },
        'analysis': {
            'selected_columns': columns,
            'filters': [],
            'transformations': [],
            'quality_rules': {
                'required_columns': [],
                'reject_duplicates': False,
                'max_dataset_null_pct': None,
                'max_null_pct_by_column': {},
            },
        },
        'report': {
            'title': 'Reporte de Analisis',
            'description': '',
            'sections': [],
            'report_columns': [],
            'metrics': [],
            'column_aliases': {},
            'narratives': {
                'issues_intro': '',
                'metrics_intro': '',
                'sections_intro': '',
                'charts_intro': '',
                'profile_intro': '',
                'preview_intro': '',
            },
            'include_issues_report': True,
            'include_charts': True,
            'include_profile': True,
            'include_preview': True,
            'include_executive_summary': True,
            'include_methodology': True,
            'include_data_dictionary': True,
            'include_audit_trail': True,
        },
    }


def normalize_config_payload(raw_config, filename=None, source_dataset_id=None):
    raw_config = raw_config if isinstance(raw_config, dict) else {}
    base = default_config_template(filename=filename)

    raw_analysis = raw_config.get('analysis') if isinstance(raw_config.get('analysis'), dict) else {}
    raw_report = raw_config.get('report') if isinstance(raw_config.get('report'), dict) else {}

    selected_columns = raw_analysis.get('selected_columns', raw_config.get('selected_columns', []))
    filters = raw_analysis.get('filters', raw_config.get('filtros', []))
    transformations = raw_analysis.get('transformations', raw_config.get('transformaciones', []))
    quality_rules = raw_analysis.get('quality_rules', raw_config.get('quality_rules', {}))

    report_title = raw_report.get('title', raw_config.get('title', base['report']['title']))
    report_description = raw_report.get('description', raw_config.get('description', ''))
    report_sections = raw_report.get('sections', raw_config.get('sections', []))
    report_columns = raw_report.get('report_columns', raw_config.get('report_columns', []))
    report_metrics = raw_report.get('metrics', raw_config.get('metrics', []))
    column_aliases = raw_report.get('column_aliases', raw_config.get('column_aliases', {}))
    narratives = raw_report.get('narratives', raw_config.get('narratives', {}))

    normalized = {
        'version': int(raw_config.get('version', 1) or 1),
        'source': {
            'filename': filename or raw_config.get('filename') or raw_analysis.get('filename'),
            'dataset_id': source_dataset_id or raw_config.get('source_dataset_id') or raw_analysis.get('dataset_id'),
        },
        'analysis': {
            'selected_columns': _clean_string_list(selected_columns),
            'filters': [item for item in (_clean_filter(f) for f in (filters if isinstance(filters, list) else [])) if item],
            'transformations': [
                item for item in (_clean_transformation(t) for t in (transformations if isinstance(transformations, list) else [])) if item
            ],
            'quality_rules': _normalize_quality_rules(quality_rules),
        },
        'report': {
            'title': str(report_title or base['report']['title']).strip() or base['report']['title'],
            'description': str(report_description or '').strip(),
            'sections': report_sections if isinstance(report_sections, list) else [],
            'report_columns': _clean_string_list(report_columns),
            'metrics': report_metrics if isinstance(report_metrics, list) else [],
            'column_aliases': column_aliases if isinstance(column_aliases, dict) else {},
            'narratives': narratives if isinstance(narratives, dict) else {},
            'include_issues_report': raw_report.get('include_issues_report', raw_config.get('include_issues_report', True)) is not False,
            'include_charts': raw_report.get('include_charts', raw_config.get('include_charts', True)) is not False,
            'include_profile': raw_report.get('include_profile', raw_config.get('include_profile', True)) is not False,
            'include_preview': raw_report.get('include_preview', raw_config.get('include_preview', True)) is not False,
            'include_executive_summary': raw_report.get('include_executive_summary', raw_config.get('include_executive_summary', True)) is not False,
            'include_methodology': raw_report.get('include_methodology', raw_config.get('include_methodology', True)) is not False,
            'include_data_dictionary': raw_report.get('include_data_dictionary', raw_config.get('include_data_dictionary', True)) is not False,
            'include_audit_trail': raw_report.get('include_audit_trail', raw_config.get('include_audit_trail', True)) is not False,
        },
    }

    return normalized


def validate_config_against_dataframe(config, df, stage='process'):
    errors = []
    columns = set(df.columns.tolist())
    quality_rules = config['analysis']['quality_rules']

    required_columns = quality_rules['required_columns']
    missing_required = [column for column in required_columns if column not in columns]
    if missing_required:
        errors.append(f"Columnas requeridas no disponibles: {', '.join(missing_required)}")

    if quality_rules['reject_duplicates'] and int(df.duplicated().sum()) > 0:
        errors.append('La configuracion bloquea datasets con filas duplicadas y el archivo actual contiene duplicados')

    max_dataset_null_pct = quality_rules['max_dataset_null_pct']
    if max_dataset_null_pct is not None:
        if max_dataset_null_pct < 0 or max_dataset_null_pct > 100:
            errors.append('max_dataset_null_pct debe estar entre 0 y 100')
        else:
            total_cells = len(df.index) * len(df.columns)
            actual_pct = 0 if total_cells == 0 else round((int(df.isna().sum().sum()) / total_cells) * 100, 2)
            if actual_pct > max_dataset_null_pct:
                errors.append(
                    f'El dataset supera el maximo global de nulos permitido ({actual_pct}% > {max_dataset_null_pct}%)'
                )

    for column_name, threshold in quality_rules['max_null_pct_by_column'].items():
        if column_name not in columns:
            errors.append(f'La regla de nulos por columna usa una columna inexistente: {column_name}')
            continue
        if threshold < 0 or threshold > 100:
            errors.append(f'El umbral de nulos para {column_name} debe estar entre 0 y 100')
            continue
        actual_pct = round(float(df[column_name].isna().mean() * 100), 2) if len(df.index) > 0 else 0
        if actual_pct > threshold:
            errors.append(
                f'La columna {column_name} supera el maximo de nulos permitido ({actual_pct}% > {threshold}%)'
            )

    selected_columns = config['analysis']['selected_columns']
    invalid_selected = [column for column in selected_columns if column not in columns]
    if invalid_selected:
        errors.append(f"Columnas seleccionadas invalidas: {', '.join(invalid_selected)}")

    for idx, filt in enumerate(config['analysis']['filters'], start=1):
        if not filt['col'] or filt['col'] not in columns:
            errors.append(f'Filtro {idx}: columna invalida')
        if filt['op'] not in FILTER_OPERATORS:
            errors.append(f"Filtro {idx}: operador invalido ({filt['op']})")
        if filt['op'] == 'in' and not isinstance(filt['val'], list):
            errors.append(f'Filtro {idx}: el operador in requiere una lista de valores')

    for idx, transform in enumerate(config['analysis']['transformations'], start=1):
        if transform['enabled'] is False:
            continue
        if transform['tipo'] not in TRANSFORM_TYPES:
            errors.append(f"Transformacion {idx}: tipo invalido ({transform['tipo']})")
            continue
        if not transform['col'] or transform['col'] not in columns:
            errors.append(f'Transformacion {idx}: columna invalida')
            continue
        if transform['tipo'] in {'binarizar', 'binarizar_nueva'}:
            has_mapping = bool(transform.get('mapeo'))
            yes_values = transform.get('valores_si', [])
            no_values = transform.get('valores_no', [])
            has_yes_no_lists = bool(yes_values) and bool(no_values)
            if not has_mapping and not has_yes_no_lists:
                errors.append(
                    f'Transformacion {idx}: define mapeo o listas de valores aceptados para Si y No'
                )
            if has_yes_no_lists:
                overlap = set(value.strip().lower() for value in yes_values) & set(value.strip().lower() for value in no_values)
                if overlap:
                    errors.append(
                        f"Transformacion {idx}: hay valores repetidos en Si/No ({', '.join(sorted(overlap))})"
                    )
        if transform['tipo'] == 'recodificar' and not transform['cambios']:
            errors.append(f'Transformacion {idx}: los cambios no pueden estar vacios')
        if transform['tipo'] == 'corregir_outliers':
            if transform['metodo'] not in OUTLIER_METHODS:
                errors.append(f"Transformacion {idx}: metodo invalido ({transform['metodo']})")
            numeric_series = pd.to_numeric(df[transform['col']], errors='coerce')
            if numeric_series.notna().sum() == 0:
                errors.append(f"Transformacion {idx}: {transform['col']} no es numerica para corregir outliers")
        if transform['tipo'] == 'calcular_nueva':
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform['operacion'] not in NUMERIC_DERIVED_OPERATIONS:
                errors.append(f"Transformacion {idx}: operacion numerica invalida ({transform['operacion']})")
            numeric_series = pd.to_numeric(df[transform['col']], errors='coerce')
            if numeric_series.notna().sum() == 0:
                errors.append(f"Transformacion {idx}: {transform['col']} no es numerica para derivar una nueva columna")
            numeric_value = None
            try:
                numeric_value = float(transform.get('valor'))
            except Exception:
                errors.append(f'Transformacion {idx}: el valor numerico es invalido')
            if transform.get('operacion') == 'dividir' and numeric_value == 0:
                errors.append(f'Transformacion {idx}: no se puede dividir entre cero')
        if transform['tipo'] == 'texto_derivado':
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform['operacion'] not in TEXT_DERIVED_OPERATIONS:
                errors.append(f"Transformacion {idx}: operacion de texto invalida ({transform['operacion']})")
        if transform['tipo'] == 'imputar_nulos':
            if transform.get('estrategia') not in IMPUTE_STRATEGIES:
                errors.append(f"Transformacion {idx}: estrategia de imputacion invalida ({transform.get('estrategia')})")
            if transform.get('estrategia') in {'media', 'mediana'}:
                numeric_series = pd.to_numeric(df[transform['col']], errors='coerce')
                if numeric_series.notna().sum() == 0:
                    errors.append(f"Transformacion {idx}: {transform['col']} no es numerica para imputar con {transform.get('estrategia')}")
            if transform.get('estrategia') == 'constante' and transform.get('valor_relleno') in (None, ''):
                errors.append(f'Transformacion {idx}: el valor constante de imputacion es obligatorio')
        if transform['tipo'] == 'escalar_columna':
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform.get('operacion') not in SCALING_METHODS:
                errors.append(f"Transformacion {idx}: metodo de escalado invalido ({transform.get('operacion')})")
            numeric_series = pd.to_numeric(df[transform['col']], errors='coerce')
            if numeric_series.notna().sum() == 0:
                errors.append(f"Transformacion {idx}: {transform['col']} no es numerica para escalar")
        if transform['tipo'] == 'operar_columnas':
            if not transform['col2'] or transform['col2'] not in columns:
                errors.append(f'Transformacion {idx}: la segunda columna es invalida')
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform.get('operacion') not in NUMERIC_DERIVED_OPERATIONS:
                errors.append(f"Transformacion {idx}: operacion entre columnas invalida ({transform.get('operacion')})")
            left = pd.to_numeric(df[transform['col']], errors='coerce')
            right = pd.to_numeric(df[transform.get('col2', '')], errors='coerce') if transform.get('col2') in columns else pd.Series(dtype='float64')
            if left.notna().sum() == 0 or right.notna().sum() == 0:
                errors.append(f'Transformacion {idx}: ambas columnas deben ser numericas para operar entre si')
        if transform['tipo'] == 'fecha_derivada':
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform.get('operacion') not in DATE_DERIVED_PARTS:
                errors.append(f"Transformacion {idx}: parte de fecha invalida ({transform.get('operacion')})")
            parsed = pd.to_datetime(df[transform['col']], errors='coerce')
            if parsed.notna().sum() == 0:
                errors.append(f"Transformacion {idx}: {transform['col']} no contiene fechas validas")
        if transform['tipo'] == 'concatenar_columnas':
            if not transform['col2'] or transform['col2'] not in columns:
                errors.append(f'Transformacion {idx}: la segunda columna es invalida')
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
        if transform['tipo'] == 'indicador_compuesto':
            source_columns = transform.get('source_columns', [])
            if not isinstance(source_columns, list) or len(source_columns) == 0:
                errors.append(f'Transformacion {idx}: debes elegir al menos una columna origen')
            else:
                invalid_sources = [column for column in source_columns if column not in columns]
                if invalid_sources:
                    errors.append(
                        f"Transformacion {idx}: columnas origen invalidas ({', '.join(invalid_sources)})"
                    )
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform.get('match_mode') not in COMPOSITE_MATCH_MODES:
                errors.append(f"Transformacion {idx}: modo de coincidencia invalido ({transform.get('match_mode')})")
            if transform.get('match_mode') == 'at_least_n':
                try:
                    min_matches = int(transform.get('min_matches'))
                    if min_matches < 1:
                        raise ValueError()
                except Exception:
                    errors.append(f'Transformacion {idx}: min_matches debe ser un entero mayor que 0')
        if transform['tipo'] == 'columna_condicional':
            if not transform['nueva_col']:
                errors.append(f'Transformacion {idx}: la nueva columna es obligatoria')
            if transform.get('logic') not in {'all', 'any'}:
                errors.append(f"Transformacion {idx}: logica invalida ({transform.get('logic')})")
            conditions = transform.get('conditions', [])
            if not isinstance(conditions, list) or len(conditions) == 0:
                errors.append(f'Transformacion {idx}: debes definir al menos una condicion')
            else:
                for cond_idx, condition in enumerate(conditions, start=1):
                    cleaned = _clean_filter(condition)
                    if not cleaned or cleaned['col'] not in columns or cleaned['op'] not in FILTER_OPERATORS:
                        errors.append(f'Transformacion {idx}: condicion {cond_idx} invalida')

    if stage != 'report':
        return errors

    report_columns = config['report']['report_columns']
    invalid_report_columns = [column for column in report_columns if column not in columns]
    if invalid_report_columns:
        errors.append(f"Columnas de reporte invalidas: {', '.join(invalid_report_columns)}")

    column_aliases = config['report']['column_aliases']
    for original_name in column_aliases:
        if original_name not in columns:
            errors.append(f'Alias definido para una columna inexistente: {original_name}')

    for idx, metric in enumerate(config['report']['metrics'], start=1):
        if not isinstance(metric, dict):
            errors.append(f'Metrica {idx}: formato invalido')
            continue
        metric_type = str(metric.get('type', '')).strip()
        if metric_type not in METRIC_TYPES:
            errors.append(f"Metrica {idx}: tipo invalido ({metric_type})")
        metric_column = str(metric.get('column', '')).strip()
        raw_group_by = metric.get('group_by', [])
        group_by = _clean_string_list(raw_group_by) if isinstance(raw_group_by, list) else [str(raw_group_by).strip()] if str(raw_group_by).strip() else []

        if metric_type in {'count_non_null', 'unique_count', 'sum', 'mean', 'min', 'max', 'median', 'null_pct', 'non_null_pct', 'std', 'variance', 'p25', 'p75', 'mode'}:
            if not metric_column or metric_column not in columns:
                errors.append(f'Metrica {idx}: columna invalida')
        if metric_type == 'group_count':
            if not group_by:
                errors.append(f'Metrica {idx}: group_by invalido')
            else:
                invalid_group_by = [col for col in group_by if col not in columns]
                if invalid_group_by:
                    errors.append(f"Metrica {idx}: group_by invalido ({', '.join(invalid_group_by)})")
        if metric_type == 'group_mean':
            if not metric_column or metric_column not in columns:
                errors.append(f'Metrica {idx}: columna invalida para promedio agrupado')
            if not group_by:
                errors.append(f'Metrica {idx}: group_by invalido para promedio agrupado')
            else:
                invalid_group_by = [col for col in group_by if col not in columns]
                if invalid_group_by:
                    errors.append(f"Metrica {idx}: group_by invalido para promedio agrupado ({', '.join(invalid_group_by)})")
            if metric_column in columns:
                numeric = pd.to_numeric(df[metric_column], errors='coerce')
                if numeric.notna().sum() == 0:
                    errors.append(f'Metrica {idx}: la columna de promedio agrupado debe ser numerica')
        if metric_type == 'correlation':
            metric_col2 = str(metric.get('col2', '')).strip()
            if not metric_column or metric_column not in columns or not metric_col2 or metric_col2 not in columns:
                errors.append(f'Metrica {idx}: correlation requiere dos columnas validas')
            else:
                left = pd.to_numeric(df[metric_column], errors='coerce')
                right = pd.to_numeric(df[metric_col2], errors='coerce')
                if left.notna().sum() == 0 or right.notna().sum() == 0:
                    errors.append(f'Metrica {idx}: correlation requiere dos columnas numericas')

    for idx, section in enumerate(config['report']['sections'], start=1):
        if not isinstance(section, dict):
            errors.append(f'Seccion {idx}: formato invalido')
            continue
        section_columns = _clean_string_list(section.get('columns', []))
        invalid_section_columns = [column for column in section_columns if column not in columns]
        if invalid_section_columns:
            errors.append(f"Seccion {idx}: columnas invalidas ({', '.join(invalid_section_columns)})")
        for filter_idx, filt in enumerate(section.get('filters', []), start=1):
            cleaned = _clean_filter(filt)
            if not cleaned or cleaned['col'] not in columns or cleaned['op'] not in FILTER_OPERATORS:
                errors.append(f'Seccion {idx}: filtro {filter_idx} invalido')

    return errors