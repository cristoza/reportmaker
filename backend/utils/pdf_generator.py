import os
from datetime import datetime

import pandas as pd

try:
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    MATPLOTLIB_AVAILABLE = True
except Exception:
    # Allow PDF generation without charts when matplotlib is not installed.
    MATPLOTLIB_AVAILABLE = False
    plt = None

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (
    HRFlowable, Image, PageBreak, Paragraph, SimpleDocTemplate,
    Spacer, Table, TableStyle,
)

# ── Palette ────────────────────────────────────────────────────────────────────
_PRIMARY   = colors.HexColor('#0f658f')
_SECONDARY = colors.HexColor('#2fb378')
_LIGHT_BG  = colors.HexColor('#f0faff')
_WARN_BG   = colors.HexColor('#fff8dc')
_DANGER_BG = colors.HexColor('#fff0e8')
_ALT_ROW   = colors.HexColor('#f7fdff')
_LINE      = colors.HexColor('#d0e8f0')
_TEXT_DARK = colors.HexColor('#0d2030')
_TEXT_MID  = colors.HexColor('#4a6272')
_WHITE     = colors.white


# ── Helpers ────────────────────────────────────────────────────────────────────

def _get_alerts(col, total_rows):
    alerts = []
    if col.get('null_pct', 0) >= 40:
        alerts.append({'type': 'warn', 'label': f"{col['null_pct']}% nulos"})
    if col.get('outlier_count', 0) > 0:
        alerts.append({'type': 'danger', 'label': f"{col['outlier_count']} outliers"})
    if (
        total_rows > 0
        and col.get('unique_count') is not None
        and col.get('type') != 'booleano'
        and (col['unique_count'] / total_rows) * 100 < 2
    ):
        alerts.append({'type': 'info', 'label': 'Baja variación'})
    return alerts


def _alias_map(column_aliases):
    if isinstance(column_aliases, dict):
        return {str(k): str(v).strip() for k, v in column_aliases.items() if str(v).strip()}
    return {}


def _display_name(name, aliases):
    return aliases.get(name, name)


def _fmt_value(value):
    if value is None or (hasattr(pd, 'isna') and pd.isna(value)):
        return '—'
    if isinstance(value, float):
        return str(round(value, 4))
    return str(value)


def _safe_text(value):
    text = str(value or '').strip()
    return text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def _apply_filter_rules(df, filters):
    if not isinstance(filters, list) or not filters:
        return df

    out = df.copy()
    for rule in filters:
        if not isinstance(rule, dict):
            continue
        col = rule.get('col')
        op = rule.get('op')
        val = rule.get('val')
        if col not in out.columns or not op:
            continue

        series = out[col]
        if op == '==':
            out = out[series.astype(str) == str(val)]
        elif op == '!=':
            out = out[series.astype(str) != str(val)]
        elif op in {'>', '<', '>=', '<='}:
            numeric_series = pd.to_numeric(series, errors='coerce')
            numeric_val = pd.to_numeric(pd.Series([val]), errors='coerce').iloc[0]
            if pd.isna(numeric_val):
                continue
            if op == '>':
                out = out[numeric_series > numeric_val]
            elif op == '<':
                out = out[numeric_series < numeric_val]
            elif op == '>=':
                out = out[numeric_series >= numeric_val]
            elif op == '<=':
                out = out[numeric_series <= numeric_val]
        elif op == 'in':
            values = val if isinstance(val, list) else [val]
            values = [str(v).strip() for v in values if str(v).strip()]
            out = out[series.astype(str).isin(values)]
        elif op == 'contains':
            out = out[series.astype(str).str.contains(str(val), case=False, na=False)]

    return out


def _styles():
    base = getSampleStyleSheet()['Normal']
    return {
        'title': ParagraphStyle(
            'RT', parent=base, fontSize=24, leading=30,
            textColor=_PRIMARY, fontName='Helvetica-Bold', spaceAfter=2,
        ),
        'subtitle': ParagraphStyle(
            'RS', parent=base, fontSize=10, leading=13,
            textColor=_TEXT_MID, fontName='Helvetica', spaceAfter=2,
        ),
        'section': ParagraphStyle(
            'RH', parent=base, fontSize=12, leading=15,
            textColor=_PRIMARY, fontName='Helvetica-Bold',
            spaceBefore=12, spaceAfter=5,
        ),
        'body': ParagraphStyle(
            'RB', parent=base, fontSize=9, leading=12,
            textColor=_TEXT_DARK, fontName='Helvetica',
        ),
        'small': ParagraphStyle(
            'RL', parent=base, fontSize=7.5, leading=10,
            textColor=_TEXT_MID, fontName='Helvetica',
        ),
        'cell': ParagraphStyle(
            'RC', parent=base, fontSize=7.5, leading=10,
            textColor=_TEXT_DARK, fontName='Helvetica', wordWrap='CJK',
        ),
        'th': ParagraphStyle(
            'RTH', parent=base, fontSize=7.5, leading=10,
            textColor=_WHITE, fontName='Helvetica-Bold', alignment=TA_CENTER,
        ),
        'kpi': ParagraphStyle(
            'RKPI', parent=base, fontSize=9, leading=22,
            fontName='Helvetica', alignment=TA_CENTER,
        ),
    }


def _page_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.5)
    canvas.setFillColor(_TEXT_MID)
    canvas.drawString(2 * cm, 1.1 * cm, 'Sistema de Reportes – Cristopher Zambrano 2026')
    canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, f'Página {doc.page}')
    canvas.restoreState()


# ── Building blocks ────────────────────────────────────────────────────────────

def _kpi_table(stats, styles):
    items = list(stats.items())
    n = len(items)
    if n == 0:
        return Spacer(1, 1)
    row = [
        Paragraph(
            f'<font size="16"><b>{_safe_text(v)}</b></font><br/>'
            f'<font size="7.5" color="#4a6272">{_safe_text(k)}</font>',
            styles['kpi'],
        )
        for k, v in items
    ]
    col_w = (A4[0] - 4 * cm) / n
    tbl = Table([row], colWidths=[col_w] * n, rowHeights=[54])
    tbl.setStyle(TableStyle([
        ('BACKGROUND',    (0, 0), (-1, -1), _LIGHT_BG),
        ('BOX',           (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID',     (0, 0), (-1, -1), 0.5, _LINE),
        ('ALIGN',         (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN',        (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING',    (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    return tbl


def _profile_table(columns_profile, total_rows, styles, aliases=None):
    aliases = aliases or {}
    headers = ['Columna', 'Tipo', '% Nulos', 'Únicos', 'Min', 'Max', 'Media', 'Alertas']
    header_row = [Paragraph(h, styles['th']) for h in headers]
    rows = [header_row]

    for col in columns_profile:
        alerts = _get_alerts(col, total_rows)
        alert_txt = ' | '.join(a['label'] for a in alerts) if alerts else '—'
        rows.append([
            Paragraph(_safe_text(_display_name(col['name'], aliases)), styles['cell']),
            Paragraph(_safe_text(col.get('type', '')), styles['cell']),
            Paragraph(_safe_text(f"{col.get('null_pct', 0)}%"), styles['cell']),
            Paragraph(_safe_text(str(col.get('unique_count', ''))), styles['cell']),
            Paragraph(_safe_text(str(col.get('min', '—') or '—')), styles['cell']),
            Paragraph(_safe_text(str(col.get('max', '—') or '—')), styles['cell']),
            Paragraph(_safe_text(str(col.get('mean', '—') or '—')), styles['cell']),
            Paragraph(_safe_text(alert_txt), styles['cell']),
        ])

    col_widths = [3.6*cm, 1.5*cm, 1.3*cm, 1.3*cm, 1.3*cm, 1.3*cm, 1.5*cm, 2.6*cm]
    tbl = Table(rows, colWidths=col_widths, repeatRows=1)

    style_cmds = [
        ('BACKGROUND',    (0, 0), (-1, 0), _PRIMARY),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
        ('BOX',           (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID',     (0, 0), (-1, -1), 0.3, _LINE),
        ('VALIGN',        (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING',    (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING',   (0, 0), (-1, -1), 4),
        ('RIGHTPADDING',  (0, 0), (-1, -1), 4),
    ]
    for i, col in enumerate(columns_profile, start=1):
        alerts = _get_alerts(col, total_rows)
        if any(a['type'] == 'danger' for a in alerts):
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), _DANGER_BG))
        elif any(a['type'] == 'warn' for a in alerts):
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), _WARN_BG))

    tbl.setStyle(TableStyle(style_cmds))
    return tbl


def _data_table(df, styles, columns=None, aliases=None, max_rows=25):
    aliases = aliases or {}
    if isinstance(columns, list) and columns:
        cols = [c for c in columns if c in df.columns]
        if not cols:
            cols = df.columns.tolist()
    else:
        cols = df.columns.tolist()
    if len(cols) > 12:
        cols = cols[:12]
    preview = df[cols].head(max(1, int(max_rows or 25)))

    header_row = [Paragraph(_safe_text(_display_name(c, aliases)), styles['th']) for c in cols]
    data_rows = [header_row]
    for _, row in preview.iterrows():
        data_rows.append([
            Paragraph(_safe_text(str(row[c]) if row[c] is not None else ''), styles['cell'])
            for c in cols
        ])

    avail_w = A4[0] - 4 * cm
    col_w = avail_w / len(cols)
    tbl = Table(data_rows, colWidths=[col_w] * len(cols), repeatRows=1)
    tbl.setStyle(TableStyle([
        ('BACKGROUND',     (0, 0), (-1, 0), _PRIMARY),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
        ('BOX',            (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID',      (0, 0), (-1, -1), 0.3, _LINE),
        ('VALIGN',         (0, 0), (-1, -1), 'TOP'),
        ('FONTSIZE',       (0, 1), (-1, -1), 7),
        ('TOPPADDING',     (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING',  (0, 0), (-1, -1), 3),
        ('LEFTPADDING',    (0, 0), (-1, -1), 3),
        ('RIGHTPADDING',   (0, 0), (-1, -1), 3),
    ]))
    return tbl


def _simple_metric_table(rows, styles):
    data = [[Paragraph('Indicador', styles['th']), Paragraph('Resultado', styles['th']), Paragraph('Base válida', styles['th'])]]
    for row in rows:
        data.append([
            Paragraph(row['label'], styles['cell']),
            Paragraph(_fmt_value(row['value']), styles['cell']),
            Paragraph(_fmt_value(row['base']), styles['cell']),
        ])

    tbl = Table(data, colWidths=[7.5 * cm, 4.2 * cm, 3.3 * cm], repeatRows=1)
    tbl.setStyle(TableStyle([
        ('BACKGROUND',     (0, 0), (-1, 0), _PRIMARY),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
        ('BOX',            (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID',      (0, 0), (-1, -1), 0.3, _LINE),
        ('VALIGN',         (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING',     (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING',  (0, 0), (-1, -1), 4),
        ('LEFTPADDING',    (0, 0), (-1, -1), 4),
        ('RIGHTPADDING',   (0, 0), (-1, -1), 4),
    ]))
    return tbl


def _group_metric_table(headers, rows, styles):
    data = [[Paragraph(_safe_text(headers[0]), styles['th']), Paragraph(_safe_text(headers[1]), styles['th'])]]
    for left, right in rows:
        data.append([
            Paragraph(_safe_text(_fmt_value(left)), styles['cell']),
            Paragraph(_safe_text(_fmt_value(right)), styles['cell']),
        ])
    tbl = Table(data, colWidths=[7.5 * cm, 7.5 * cm], repeatRows=1)
    tbl.setStyle(TableStyle([
        ('BACKGROUND',     (0, 0), (-1, 0), _PRIMARY),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
        ('BOX',            (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID',      (0, 0), (-1, -1), 0.3, _LINE),
        ('VALIGN',         (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING',     (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING',  (0, 0), (-1, -1), 4),
        ('LEFTPADDING',    (0, 0), (-1, -1), 4),
        ('RIGHTPADDING',   (0, 0), (-1, -1), 4),
    ]))
    return tbl


def _note_box(text, styles):
    clean_text = _safe_text(text)
    if not clean_text:
        return None
    tbl = Table([[Paragraph(clean_text, styles['body'])]], colWidths=[A4[0] - 4 * cm])
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), _LIGHT_BG),
        ('BOX', (0, 0), (-1, -1), 0.6, _LINE),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    return tbl


def _summary_lines(profile, config_summary):
    ds = profile.get('dataset', {})
    columns_profile = profile.get('columns', [])
    total_rows = ds.get('rows', 0)
    lines = []
    lines.append(f"El dataset final contiene {ds.get('rows', 0)} filas y {ds.get('columns', 0)} columnas tras aplicar {config_summary.get('applied_transforms', 0)} transformaciones y {config_summary.get('applied_filters', 0)} filtros.")
    if ds.get('duplicate_rows', 0) > 0:
        lines.append(f"Se detectan {ds.get('duplicate_rows', 0)} filas duplicadas ({ds.get('duplicate_pct', 0)}%), lo que merece revisión antes de decisiones críticas.")
    lines.append(f"La proporción global de nulos es {ds.get('null_pct', 0)}%.")

    worst_null = sorted(columns_profile, key=lambda item: item.get('null_pct', 0), reverse=True)[:3]
    worst_null = [col for col in worst_null if col.get('null_pct', 0) > 0]
    if worst_null:
        lines.append(
            'Columnas con mayor ausencia de datos: ' + ', '.join([f"{col['name']} ({col.get('null_pct', 0)}%)" for col in worst_null]) + '.'
        )

    outlier_cols = [col for col in columns_profile if col.get('outlier_count', 0) > 0][:3]
    if outlier_cols:
        lines.append(
            'Columnas con valores atípicos detectados: ' + ', '.join([f"{col['name']} ({col.get('outlier_count', 0)})" for col in outlier_cols]) + '.'
        )

    low_variance = [col for col in columns_profile if total_rows > 0 and col.get('type') != 'booleano' and (col.get('unique_count', 0) / total_rows) * 100 < 2][:3]
    if low_variance:
        lines.append(
            'Columnas con baja variabilidad: ' + ', '.join([col['name'] for col in low_variance]) + '.'
        )
    return lines


def _simple_list(lines, styles):
    blocks = []
    for line in lines:
        blocks.append(Paragraph(f"• {_safe_text(line)}", styles['body']))
        blocks.append(Spacer(1, 3))
    return blocks


def _methodology_tables(analysis_config, styles, aliases=None):
    aliases = aliases or {}
    filters = analysis_config.get('filters', []) if isinstance(analysis_config, dict) else []
    transformations = analysis_config.get('transformations', []) if isinstance(analysis_config, dict) else []
    quality_rules = analysis_config.get('quality_rules', {}) if isinstance(analysis_config, dict) else {}
    selected_columns = analysis_config.get('selected_columns', []) if isinstance(analysis_config, dict) else []

    quality_lines = []
    if quality_rules.get('required_columns'):
        quality_lines.append('Columnas requeridas: ' + ', '.join([_display_name(col, aliases) for col in quality_rules.get('required_columns', [])]))
    if quality_rules.get('reject_duplicates'):
        quality_lines.append('La configuración bloquea datasets con duplicados.')
    if quality_rules.get('max_dataset_null_pct') is not None:
        quality_lines.append(f"Máximo global de nulos permitido: {quality_rules.get('max_dataset_null_pct')}%")
    for col_name, threshold in (quality_rules.get('max_null_pct_by_column') or {}).items():
        quality_lines.append(f"Nulos máximos en {_display_name(col_name, aliases)}: {threshold}%")
    if selected_columns:
        quality_lines.append('Columnas finales seleccionadas: ' + ', '.join([_display_name(col, aliases) for col in selected_columns]))

    filter_rows = [['Filtro', 'Definición']]
    for idx, filt in enumerate(filters, start=1):
        filter_rows.append([
            f'Filtro {idx}',
            f"{_display_name(filt.get('col', ''), aliases)} {filt.get('op', '')} {','.join(filt.get('val', [])) if isinstance(filt.get('val'), list) else filt.get('val', '')}",
        ])

    transform_rows = [['Regla', 'Detalle']]
    for idx, transform in enumerate(transformations, start=1):
        detail = f"Tipo: {transform.get('tipo', '')}"
        if transform.get('col'):
            detail += f" · Columna: {_display_name(transform.get('col'), aliases)}"
        if transform.get('col2'):
            detail += f" · Columna 2: {_display_name(transform.get('col2'), aliases)}"
        if transform.get('nueva_col'):
            detail += f" · Nueva: {transform.get('nueva_col')}"
        if transform.get('operacion'):
            detail += f" · Operación: {transform.get('operacion')}"
        if transform.get('estrategia'):
            detail += f" · Estrategia: {transform.get('estrategia')}"
        if transform.get('match_mode'):
            detail += f" · Match: {transform.get('match_mode')}"
        transform_rows.append([f'Regla {idx}', detail])

    tables = []
    if quality_lines:
        tables.append(_note_box('\n'.join(quality_lines), styles))
    if len(filter_rows) > 1:
        tbl = Table(filter_rows, colWidths=[3 * cm, 11.5 * cm], repeatRows=1)
        tbl.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), _PRIMARY),
            ('TEXTCOLOR', (0, 0), (-1, 0), _WHITE),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
            ('BOX', (0, 0), (-1, -1), 0.5, _LINE),
            ('INNERGRID', (0, 0), (-1, -1), 0.3, _LINE),
            ('FONTSIZE', (0, 0), (-1, -1), 7.5),
        ]))
        tables.append(tbl)
    if len(transform_rows) > 1:
        tbl = Table(transform_rows, colWidths=[3 * cm, 11.5 * cm], repeatRows=1)
        tbl.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), _PRIMARY),
            ('TEXTCOLOR', (0, 0), (-1, 0), _WHITE),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
            ('BOX', (0, 0), (-1, -1), 0.5, _LINE),
            ('INNERGRID', (0, 0), (-1, -1), 0.3, _LINE),
            ('FONTSIZE', (0, 0), (-1, -1), 7.5),
        ]))
        tables.append(tbl)
    return tables


def _data_dictionary_table(columns_profile, styles, aliases=None):
    aliases = aliases or {}
    rows = [[Paragraph('Columna', styles['th']), Paragraph('Alias', styles['th']), Paragraph('Tipo', styles['th']), Paragraph('% Nulos', styles['th']), Paragraph('Únicos %', styles['th']), Paragraph('Muestra', styles['th'])]]
    for col in columns_profile:
        rows.append([
            Paragraph(_safe_text(col.get('name', '')), styles['cell']),
            Paragraph(_safe_text(_display_name(col.get('name', ''), aliases)), styles['cell']),
            Paragraph(_safe_text(col.get('type', '')), styles['cell']),
            Paragraph(_safe_text(f"{col.get('null_pct', 0)}%"), styles['cell']),
            Paragraph(_safe_text(f"{col.get('unique_pct', 0)}%"), styles['cell']),
            Paragraph(_safe_text(' | '.join([_fmt_value(v) for v in col.get('sample_values', [])]) or '—'), styles['cell']),
        ])
    tbl = Table(rows, colWidths=[3.3 * cm, 3 * cm, 1.7 * cm, 1.4 * cm, 1.6 * cm, 4.5 * cm], repeatRows=1)
    tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), _PRIMARY),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
        ('BOX', (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID', (0, 0), (-1, -1), 0.3, _LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]))
    return tbl


def _issues_summary(profile, config_summary, aliases=None):
    aliases = aliases or {}
    ds = profile.get('dataset', {})
    columns_profile = profile.get('columns', [])
    total_rows = max(int(ds.get('rows', 0) or 0), 1)
    issues = []

    duplicate_rows = int(ds.get('duplicate_rows', 0) or 0)
    if duplicate_rows > 0:
        issues.append({
            'severity': 'Alta',
            'type': 'Duplicados',
            'detail': f"Se detectaron {duplicate_rows} filas duplicadas ({ds.get('duplicate_pct', 0)}%).",
            'impact': 'Puede distorsionar métricas y modelos por sobre-representación.',
        })

    dataset_null_pct = float(ds.get('null_pct', 0) or 0)
    if dataset_null_pct >= 20:
        sev = 'Alta' if dataset_null_pct >= 35 else 'Media'
        issues.append({
            'severity': sev,
            'type': 'Nulos globales',
            'detail': f"El dataset tiene {dataset_null_pct}% de celdas nulas.",
            'impact': 'Puede reducir cobertura analítica y sesgar resultados.',
        })

    for col in columns_profile:
        col_name = _display_name(col.get('name', ''), aliases)
        null_pct = float(col.get('null_pct', 0) or 0)
        outlier_count = int(col.get('outlier_count', 0) or 0)
        unique_pct = float(col.get('unique_pct', 0) or 0)
        col_type = str(col.get('type', ''))

        if null_pct >= 40:
            issues.append({
                'severity': 'Alta',
                'type': 'Nulos por columna',
                'detail': f"{col_name}: {null_pct}% de valores nulos.",
                'impact': 'Puede invalidar comparaciones y cálculos de esa variable.',
            })
        elif null_pct >= 20:
            issues.append({
                'severity': 'Media',
                'type': 'Nulos por columna',
                'detail': f"{col_name}: {null_pct}% de valores nulos.",
                'impact': 'Requiere imputación o filtrado según objetivo analítico.',
            })

        outlier_pct = round((outlier_count / total_rows) * 100, 2)
        if outlier_count > 0 and outlier_pct >= 1:
            sev = 'Alta' if outlier_pct >= 5 else 'Media'
            issues.append({
                'severity': sev,
                'type': 'Outliers',
                'detail': f"{col_name}: {outlier_count} atípicos detectados ({outlier_pct}%).",
                'impact': 'Puede afectar medias, varianzas y modelos sensibles a extremos.',
            })

        if col_type != 'booleano' and unique_pct < 2:
            issues.append({
                'severity': 'Baja',
                'type': 'Baja variabilidad',
                'detail': f"{col_name}: solo {unique_pct}% de valores únicos.",
                'impact': 'Aporta poca señal y puede no ser útil para segmentación o predicción.',
            })

    if int(config_summary.get('rows_after', 0) or 0) == 0:
        issues.append({
            'severity': 'Alta',
            'type': 'Resultado vacío',
            'detail': 'No quedaron filas tras aplicar filtros y transformaciones.',
            'impact': 'No se puede sostener el análisis final con datos vacíos.',
        })

    severity_rank = {'Alta': 0, 'Media': 1, 'Baja': 2}
    issues.sort(key=lambda item: (severity_rank.get(item['severity'], 3), item['type']))
    return issues


def _issues_table(issues, styles):
    rows = [[
        Paragraph('Severidad', styles['th']),
        Paragraph('Tipo', styles['th']),
        Paragraph('Detalle detectado', styles['th']),
        Paragraph('Impacto potencial', styles['th']),
    ]]
    for issue in issues:
        rows.append([
            Paragraph(_safe_text(issue.get('severity', '')), styles['cell']),
            Paragraph(_safe_text(issue.get('type', '')), styles['cell']),
            Paragraph(_safe_text(issue.get('detail', '')), styles['cell']),
            Paragraph(_safe_text(issue.get('impact', '')), styles['cell']),
        ])

    tbl = Table(rows, colWidths=[2.1 * cm, 2.9 * cm, 6.3 * cm, 4.8 * cm], repeatRows=1)
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), _PRIMARY),
        ('TEXTCOLOR', (0, 0), (-1, 0), _WHITE),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [_WHITE, _ALT_ROW]),
        ('BOX', (0, 0), (-1, -1), 0.5, _LINE),
        ('INNERGRID', (0, 0), (-1, -1), 0.3, _LINE),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 4),
        ('RIGHTPADDING', (0, 0), (-1, -1), 4),
    ]

    for i, issue in enumerate(issues, start=1):
        severity = issue.get('severity')
        if severity == 'Alta':
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), _DANGER_BG))
        elif severity == 'Media':
            style_cmds.append(('BACKGROUND', (0, i), (-1, i), _WARN_BG))

    tbl.setStyle(TableStyle(style_cmds))
    return tbl


def _group_metric_chart(rows, chart_title, output_dir, suffix):
    if not MATPLOTLIB_AVAILABLE or not rows:
        return None

    try:
        labels = [str(r[0]) for r in rows]
        values = []
        for r in rows:
            try:
                values.append(float(r[1]))
            except (TypeError, ValueError):
                values.append(0)
        if not values or all(v == 0 for v in values):
            return None
        plt.figure(figsize=(8, 3.8))
        bars = plt.bar(range(len(labels)), values, color='#0f658f', alpha=0.9)
        plt.title(chart_title[:70], fontsize=9, color='#0d2030')
        plt.xticks(range(len(labels)), [l[:18] for l in labels], rotation=35, ha='right', fontsize=7)
        plt.yticks(fontsize=7)
        plt.grid(axis='y', color='#e4f2f8', linewidth=0.8)
        plt.gca().spines[['top', 'right']].set_visible(False)
        for bar in bars:
            y = bar.get_height()
            label = str(round(float(y), 4)) if float(y) % 1 else str(int(y))
            plt.text(bar.get_x() + bar.get_width() / 2, y, label, ha='center', va='bottom', fontsize=6, color='#0d2030')
        plt.tight_layout()
        chart_path = os.path.join(output_dir, f'_metric_group_chart_{suffix}.png')
        plt.savefig(chart_path, dpi=150, bbox_inches='tight')
        plt.close()
        return chart_path
    except Exception:
        plt.close('all')
        return None


def _metric_blocks(df, metrics, styles, output_dir, aliases=None):
    aliases = aliases or {}
    blocks = []
    simple_rows = []

    for idx, metric in enumerate(metrics or []):
        metric_type = metric.get('type')
        column = metric.get('column')
        group_by_raw = metric.get('group_by')
        group_by = group_by_raw if isinstance(group_by_raw, list) else [group_by_raw] if group_by_raw else []
        col2 = metric.get('col2')
        title = (metric.get('title') or '').strip()
        exclude_nulls = metric.get('exclude_nulls', True)
        top_n = int(metric.get('top_n', 10) or 10)

        if metric_type in {'count_non_null', 'unique_count', 'sum', 'mean', 'min', 'max', 'median', 'null_pct', 'non_null_pct', 'std', 'variance', 'p25', 'p75', 'mode'} and column in df.columns:
            series = df[column]
            valid_series = series.dropna() if exclude_nulls else series
            label = title or f"{metric_type} de {_display_name(column, aliases)}"
            value = None
            if metric_type == 'count_non_null':
                value = int(series.notna().sum())
            elif metric_type == 'unique_count':
                value = int(valid_series.nunique(dropna=exclude_nulls))
            elif metric_type == 'sum':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.sum()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'mean':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.mean()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'min':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.min()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'max':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.max()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'median':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.median()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'std':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.std()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'variance':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.var()), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'p25':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.quantile(0.25)), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'p75':
                numeric = pd.to_numeric(valid_series, errors='coerce').dropna()
                value = round(float(numeric.quantile(0.75)), 4) if not numeric.empty else None
                valid_series = numeric
            elif metric_type == 'mode':
                mode_values = valid_series.mode(dropna=exclude_nulls)
                value = ', '.join(str(v) for v in mode_values.head(3).tolist()) if not mode_values.empty else None
            elif metric_type == 'null_pct':
                value = round(float(series.isna().mean() * 100), 2)
            elif metric_type == 'non_null_pct':
                value = round(float(series.notna().mean() * 100), 2)
            simple_rows.append({
                'label': label,
                'value': f"{value}%" if metric_type in {'null_pct', 'non_null_pct'} and value is not None else value,
                'base': int(len(valid_series)),
            })

        elif metric_type == 'group_count' and group_by and all(g in df.columns for g in group_by):
            work_df = df.copy()
            if exclude_nulls:
                subset = group_by.copy()
                if column and column in work_df.columns:
                    subset.append(column)
                work_df = work_df.dropna(subset=subset)
            if work_df.empty:
                continue

            group_by_display = ', '.join([_display_name(g, aliases) for g in group_by])

            if column and column in work_df.columns:
                grouped = work_df.groupby(group_by, dropna=False)[column].count().sort_values(ascending=False).head(top_n)
                metric_label = title or f"Conteo de {_display_name(column, aliases)} por {group_by_display}"
            else:
                grouped = work_df.groupby(group_by, dropna=False).size().sort_values(ascending=False).head(top_n)
                metric_label = title or f"Conteo por {group_by_display}"

            total_valid = grouped.sum()
            rows = []
            for group_value, val in grouped.items():
                group_val_str = ' | '.join(map(str, group_value)) if isinstance(group_value, tuple) else str(group_value)
                pct = (float(val) / float(total_valid) * 100) if total_valid else 0
                rows.append((group_val_str, f"{int(val)} ({round(pct, 2)}%)"))

            chart_rows = [( ' | '.join(map(str, g)) if isinstance(g, tuple) else str(g), int(val)) for g, val in grouped.items()]
            chart_path = _group_metric_chart(chart_rows, metric_label, output_dir, idx)

            blocks.append({
                'title': metric_label,
                'table': _group_metric_table([
                    group_by_display,
                    'Conteo válido (%)',
                ], rows, styles),
                'valid_base': int(len(work_df)),
                'chart_path': chart_path,
            })
        elif metric_type == 'group_mean' and group_by and all(g in df.columns for g in group_by) and column in df.columns:
            work_df = df.copy()
            subset = group_by + [column] if exclude_nulls else group_by
            if exclude_nulls:
                work_df = work_df.dropna(subset=subset)
            numeric = pd.to_numeric(work_df[column], errors='coerce')
            work_df = work_df.assign(__metric_value=numeric).dropna(subset=['__metric_value'])
            if work_df.empty:
                continue
            grouped = work_df.groupby(group_by, dropna=False)['__metric_value'].mean().sort_values(ascending=False).head(top_n)
            group_by_display = ', '.join([_display_name(g, aliases) for g in group_by])
            metric_label = title or f"Promedio de {_display_name(column, aliases)} por {group_by_display}"

            rows = []
            for group_value, val in grouped.items():
                group_val_str = ' | '.join(map(str, group_value)) if isinstance(group_value, tuple) else str(group_value)
                rows.append((group_val_str, round(float(val), 4)))

            chart_rows = [(' | '.join(map(str, g)) if isinstance(g, tuple) else str(g), float(val)) for g, val in grouped.items()]
            chart_path = _group_metric_chart(chart_rows, metric_label, output_dir, idx)
            blocks.append({
                'title': metric_label,
                'table': _group_metric_table([
                    group_by_display,
                    f"Promedio de {_display_name(column, aliases)}",
                ], rows, styles),
                'valid_base': int(len(work_df)),
                'chart_path': chart_path,
            })
        elif metric_type == 'correlation' and column in df.columns and col2 in df.columns:
            work_df = df[[column, col2]].copy()
            if exclude_nulls:
                work_df = work_df.dropna(subset=[column, col2])
            left = pd.to_numeric(work_df[column], errors='coerce')
            right = pd.to_numeric(work_df[col2], errors='coerce')
            corr_df = pd.DataFrame({'left': left, 'right': right}).dropna()
            if corr_df.empty:
                continue
            corr = corr_df['left'].corr(corr_df['right'])
            simple_rows.append({
                'label': title or f"Correlación entre {_display_name(column, aliases)} y {_display_name(col2, aliases)}",
                'value': None if pd.isna(corr) else round(float(corr), 4),
                'base': int(len(corr_df)),
            })

    if simple_rows:
        blocks.insert(0, {
            'title': 'Indicadores generales',
            'table': _simple_metric_table(simple_rows, styles),
            'valid_base': None,
            'chart_path': None,
        })
    return blocks


def _generate_charts(df, output_dir):
    if not MATPLOTLIB_AVAILABLE:
        return None

    numeric_cols = df.select_dtypes(include='number').columns.tolist()
    if not numeric_cols:
        return None

    cols_to_plot = numeric_cols[:4]
    n = len(cols_to_plot)
    fig, axes = plt.subplots(1, n, figsize=(4 * n, 3.5))
    if n == 1:
        axes = [axes]

    for ax, col in zip(axes, cols_to_plot):
        series = df[col].dropna()
        n_bins = min(30, max(5, len(series) // 10))
        ax.hist(series, bins=n_bins, color='#0f658f', edgecolor='white',
                linewidth=0.5, alpha=0.85)
        ax.set_title(col[:24], fontsize=8, fontweight='bold', color='#0d2030')
        ax.set_xlabel('Valor', fontsize=7, color='#4a6272')
        ax.set_ylabel('Frecuencia', fontsize=7, color='#4a6272')
        ax.tick_params(labelsize=6)
        ax.spines[['top', 'right']].set_visible(False)
        ax.set_facecolor('#f0faff')
        ax.grid(axis='y', color='white', linewidth=0.7)

    fig.patch.set_facecolor('#ffffff')
    plt.tight_layout()
    chart_path = os.path.join(output_dir, '_chart_tmp.png')
    plt.savefig(chart_path, dpi=150, bbox_inches='tight')
    plt.close(fig)
    return chart_path


# ── Public API ─────────────────────────────────────────────────────────────────

def crear_reporte_pdf(
    df,
    profile,
    config_summary,
    output_path,
    analysis_config=None,
    source_info=None,
    title='Reporte de Análisis',
    description='',
    sections=None,
    report_columns=None,
    metrics=None,
    column_aliases=None,
    narratives=None,
    include_issues_report=True,
    include_executive_summary=True,
    include_methodology=True,
    include_data_dictionary=True,
    include_audit_trail=True,
    include_charts=True,
    include_profile=True,
    include_preview=True,
):
    """Generate a styled A4 PDF report.

    Parameters
    ----------
    df              : processed DataFrame
    profile         : result of _build_dataset_profile(df)
    config_summary  : dict {rows_before, rows_after, applied_transforms,
                            applied_filters, selected_columns}
    output_path     : absolute path for the output PDF file
    title           : report title shown on the cover
    include_charts  : embed numeric distribution histograms
    include_profile : include per-column quality table
    include_preview : include data preview table (up to 25 rows)
    """
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    output_dir = os.path.dirname(output_path)
    styles = _styles()
    aliases = _alias_map(column_aliases)
    narratives = narratives if isinstance(narratives, dict) else {}
    analysis_config = analysis_config if isinstance(analysis_config, dict) else {}
    source_info = source_info if isinstance(source_info, dict) else {}

    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=2 * cm, rightMargin=2 * cm,
        topMargin=2.5 * cm, bottomMargin=2.5 * cm,
    )

    story = []

    # Cover header
    story.append(HRFlowable(width='100%', thickness=4, color=_PRIMARY, spaceAfter=10))
    story.append(Paragraph(title, styles['title']))
    date_str = datetime.now().strftime('%d/%m/%Y %H:%M')
    story.append(Paragraph(
        f"Generado el {date_str}  ·  "
        f"Filas: {config_summary.get('rows_before', len(df))} → "
        f"{config_summary.get('rows_after', len(df))}",
        styles['subtitle'],
    ))
    story.append(HRFlowable(width='100%', thickness=1, color=_LINE, spaceBefore=8, spaceAfter=14))

    # Intro description
    if description and description.strip():
        story.append(Paragraph(description.strip(), styles['body']))
        story.append(Spacer(1, 10))

    # KPI cards
    ds = profile.get('dataset', {})
    total_rows = ds.get('rows', len(df))
    profile_cols = profile.get('columns', [])
    alert_count = sum(1 for c in profile_cols if _get_alerts(c, total_rows))

    kpis = {
        'Filas': ds.get('rows', len(df)),
        'Columnas': ds.get('columns', len(df.columns)),
        'Duplicadas': ds.get('duplicate_rows', 0),
        '% Nulos': f"{ds.get('null_pct', 0)}%",
        'Alertas': alert_count,
        'Filtros': config_summary.get('applied_filters', 0),
        'Transforms': config_summary.get('applied_transforms', 0),
    }
    story.append(_kpi_table(kpis, styles))
    story.append(Spacer(1, 14))

    if include_executive_summary:
        story.append(Paragraph('Resumen Ejecutivo', styles['section']))
        executive_note = _note_box(narratives.get('executive_intro', ''), styles)
        if executive_note:
            story.append(executive_note)
            story.append(Spacer(1, 6))
        for block in _simple_list(_summary_lines(profile, config_summary), styles):
            story.append(block)
        story.append(Spacer(1, 8))

    if include_methodology:
        story.append(Paragraph('Metodología Aplicada', styles['section']))
        methodology_note = _note_box(narratives.get('methodology_intro', ''), styles)
        if methodology_note:
            story.append(methodology_note)
            story.append(Spacer(1, 6))
        source_label = source_info.get('filename') or 'Dataset sin nombre'
        story.append(Paragraph(f'Fuente analizada: {_safe_text(source_label)}', styles['small']))
        story.append(Spacer(1, 4))
        for table in _methodology_tables(analysis_config, styles, aliases=aliases):
            if table:
                story.append(table)
                story.append(Spacer(1, 6))

    if include_audit_trail:
        story.append(Paragraph('Trazabilidad del Pipeline', styles['section']))
        story.append(Paragraph(
            f"Filas originales: {config_summary.get('rows_before', len(df))} · Filas finales: {config_summary.get('rows_after', len(df))} · Filtros: {config_summary.get('applied_filters', 0)} · Transformaciones: {config_summary.get('applied_transforms', 0)}",
            styles['body'],
        ))
        story.append(Spacer(1, 8))

    if include_issues_report:
        issues = _issues_summary(profile, config_summary, aliases=aliases)
        story.append(Paragraph('Problemas Detectados en los Datos', styles['section']))
        issues_note = _note_box(narratives.get('issues_intro', ''), styles)
        if issues_note:
            story.append(issues_note)
            story.append(Spacer(1, 6))
        if issues:
            high = sum(1 for item in issues if item.get('severity') == 'Alta')
            medium = sum(1 for item in issues if item.get('severity') == 'Media')
            low = sum(1 for item in issues if item.get('severity') == 'Baja')
            story.append(Paragraph(
                f"Total incidencias: {len(issues)} (Alta: {high}, Media: {medium}, Baja: {low}).",
                styles['small'],
            ))
            story.append(Spacer(1, 4))
            story.append(_issues_table(issues, styles))
        else:
            story.append(Paragraph(
                'No se detectaron incidencias críticas de calidad con las reglas actuales.',
                styles['body'],
            ))
        story.append(Spacer(1, 10))

    metric_blocks = _metric_blocks(df, metrics or [], styles, output_dir, aliases)
    if metric_blocks:
        story.append(Paragraph('Indicadores del Reporte', styles['section']))
        metrics_note = _note_box(narratives.get('metrics_intro', ''), styles)
        if metrics_note:
            story.append(metrics_note)
            story.append(Spacer(1, 6))
        story.append(Paragraph(
            'Estos resultados usan bases válidas y pueden excluir nulos para reflejar números reales de análisis.',
            styles['small'],
        ))
        for metric_block in metric_blocks:
            metric_title = metric_block['title']
            metric_table = metric_block['table']
            valid_base = metric_block['valid_base']
            metric_chart = metric_block.get('chart_path')
            story.append(Spacer(1, 6))
            story.append(Paragraph(metric_title, styles['body']))
            if valid_base is not None:
                story.append(Paragraph(f'Base válida utilizada: {valid_base}', styles['small']))
            story.append(metric_table)
            if metric_chart and os.path.exists(metric_chart):
                story.append(Spacer(1, 5))
                story.append(Image(metric_chart, width=A4[0] - 4 * cm, height=5 * cm))
            story.append(Spacer(1, 8))

    # Custom sections
    if sections:
        sections_note = _note_box(narratives.get('sections_intro', ''), styles)
        if sections_note:
            story.append(Paragraph('Narrativa de Secciones', styles['section']))
            story.append(sections_note)
            story.append(Spacer(1, 8))
        for sec in sections:
            sec_title = (sec.get('title') or '').strip()
            sec_text  = (sec.get('text')  or '').strip()
            sec_cols  = sec.get('columns', [])
            sec_filters = sec.get('filters', [])
            sec_table_title = (sec.get('table_title') or '').strip()
            sec_max_rows = int(sec.get('max_rows', 10) or 10)
            section_df = _apply_filter_rules(df, sec_filters)
            if sec_title:
                story.append(Paragraph(sec_title, styles['section']))
            if sec_text:
                story.append(Paragraph(sec_text, styles['body']))
                story.append(Spacer(1, 6))
            if isinstance(sec_filters, list) and sec_filters:
                filter_txt = ' · '.join([
                    f"{f.get('col', '')} {f.get('op', '')} {','.join(f.get('val', [])) if isinstance(f.get('val'), list) else f.get('val', '')}"
                    for f in sec_filters if isinstance(f, dict)
                ])
                if filter_txt:
                    story.append(Paragraph(f"Filtro aplicado: {filter_txt}", styles['small']))
                    story.append(Paragraph(f"Registros resultantes: {len(section_df)}", styles['small']))
                    story.append(Spacer(1, 4))

            if isinstance(sec_cols, list) and sec_cols and not section_df.empty:
                if sec_table_title:
                    story.append(Paragraph(sec_table_title, styles['small']))
                    story.append(Spacer(1, 4))
                story.append(_data_table(section_df, styles, columns=sec_cols, aliases=aliases, max_rows=sec_max_rows))
                story.append(Spacer(1, 10))
            elif isinstance(sec_cols, list) and sec_cols:
                story.append(Paragraph('Sin registros para los filtros seleccionados en esta sección.', styles['small']))
                story.append(Spacer(1, 8))

    # Charts
    chart_tmp = None
    if include_charts:
        chart_tmp = _generate_charts(df, output_dir)
        if chart_tmp:
            story.append(Paragraph('Distribución de Variables Numéricas', styles['section']))
            charts_note = _note_box(narratives.get('charts_intro', ''), styles)
            if charts_note:
                story.append(charts_note)
                story.append(Spacer(1, 6))
            story.append(Image(chart_tmp, width=A4[0] - 4 * cm, height=6 * cm))
            story.append(Spacer(1, 10))

    # Quality profile table
    if include_profile and profile_cols:
        story.append(Paragraph('Perfil de Calidad por Columna', styles['section']))
        profile_note = _note_box(narratives.get('profile_intro', ''), styles)
        if profile_note:
            story.append(profile_note)
            story.append(Spacer(1, 6))
        story.append(Paragraph(
            'Filas en amarillo: ≥40% nulos.  Filas en naranja: outliers detectados.',
            styles['small'],
        ))
        story.append(Spacer(1, 5))
        story.append(_profile_table(profile_cols, total_rows, styles, aliases=aliases))
        story.append(Spacer(1, 14))

    if include_data_dictionary and profile_cols:
        story.append(Paragraph('Diccionario de Datos', styles['section']))
        dictionary_note = _note_box(narratives.get('data_dictionary_intro', ''), styles)
        if dictionary_note:
            story.append(dictionary_note)
            story.append(Spacer(1, 6))
        story.append(_data_dictionary_table(profile_cols, styles, aliases=aliases))
        story.append(Spacer(1, 12))

    # Data preview
    if include_preview and not df.empty:
        n_preview = min(25, len(df))
        story.append(PageBreak())
        story.append(Paragraph(f'Vista Previa de Datos ({n_preview} filas)', styles['section']))
        preview_note = _note_box(narratives.get('preview_intro', ''), styles)
        if preview_note:
            story.append(preview_note)
            story.append(Spacer(1, 6))
        story.append(_data_table(df, styles, columns=report_columns if report_columns else None, aliases=aliases, max_rows=n_preview))

    try:
        doc.build(story, onFirstPage=_page_footer, onLaterPages=_page_footer)
    finally:
        # Cleanup temp chart images even if doc.build() fails
        if chart_tmp and os.path.exists(chart_tmp):
            try:
                os.remove(chart_tmp)
            except OSError:
                pass

        for metric_block in metric_blocks:
            metric_chart = metric_block.get('chart_path')
            if metric_chart and os.path.exists(metric_chart):
                try:
                    os.remove(metric_chart)
                except OSError:
                    pass

    return output_path