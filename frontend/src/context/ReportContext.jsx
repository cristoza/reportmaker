import React, { createContext, useState, useEffect } from 'react'
import axios from 'axios'








const API_BASE = 'http://localhost:5000'
const FILTER_OPERATORS = [
  { value: '==', label: 'Igual a', help: 'Exactamente este valor. Para texto: "USA". Para número: 25' },
  { value: '!=', label: 'Distinto de', help: 'Todo excepto este valor. Lo opuesto a "igual a"' },
  { value: 'contains', label: 'Contiene', help: 'Busca dentro del texto. "Juan" encuentra "Juan Carlos"' },
  { value: '>', label: 'Mayor que', help: 'Valores estrictamente mayores. edad > 18 excluye a 18' },
  { value: '<', label: 'Menor que', help: 'Valores estrictamente menores. precio < 100 excluye a 100' },
  { value: '>=', label: 'Mayor o igual', help: 'Mayor o exactamente igual. edad >= 18 incluye a 18' },
  { value: '<=', label: 'Menor o igual', help: 'Menor o exactamente igual. precio <= 100 incluye a 100' },
  { value: 'in', label: 'En lista (a,b,c)', help: 'Coincide con cualquier valor de la lista. pais in CO,MX,AR' },
]

const IMPUTE_STRATEGIES = [
  { value: 'media', label: 'Media (promedio)', help: 'Rellena con el valor promedio. Mejor para datos normales sin outliers' },
  { value: 'mediana', label: 'Mediana', help: 'Rellena con el valor central. Mejor si hay outliers o valores extremos' },
  { value: 'moda', label: 'Moda (valor más frecuente)', help: 'Rellena con el valor que más aparece. Útil para datos categóricos' },
  { value: 'constante', label: 'Constante', help: 'Rellena todos con el mismo valor que especifiques (ej: "Sin dato", 0)' },
]

const MATH_OPERATIONS = [
  { value: 'multiplicar', label: 'Multiplicar ×', help: 'Multiplica la columna por un valor. Ej: ingreso_mensual × 12' },
  { value: 'sumar', label: 'Sumar +', help: 'Suma un valor a toda la columna. Ej: edad + 5' },
  { value: 'restar', label: 'Restar −', help: 'Resta un valor a toda la columna. Ej: precio − descuento' },
  { value: 'dividir', label: 'Dividir ÷', help: 'Divide la columna por un valor. Ej: total ÷ 100' },
]

const SCALING_OPERATIONS = [
  { value: 'minmax', label: 'Min-Max (0 a 1)', help: 'Normaliza entre 0 y 1. Escala manteniendo proporciones. Para modelos de ML' },
  { value: 'zscore', label: 'Z-Score (media 0)', help: 'Estandariza con media 0, desv.std 1. Mejor si datos son normales. Para modelos avanzados' },
  { value: 'robust', label: 'Robust (resistente)', help: 'Ignora outliers extremos. Más seguro si hay valores muy extraños' },
]

const TEXT_OPERATIONS = [
  { value: 'upper', label: 'MAYÚSCULAS', help: 'Convierte todo a mayúsculas. "Juan" → "JUAN"' },
  { value: 'lower', label: 'minúsculas', help: 'Convierte todo a minúsculas. "Juan" → "juan"' },
  { value: 'title', label: 'Title Case', help: 'Primera letra de cada palabra en mayúscula. "juan carlos" → "Juan Carlos"' },
  { value: 'trim', label: 'Trim (quitar espacios)', help: 'Elimina espacios al inicio y final. "  Juan  " → "Juan"' },
  { value: 'length', label: 'Longitud (caracteres)', help: 'Calcula cuántos caracteres tiene. "Juan" → 4' },
]

const OUTLIER_METHODS = [
  { value: 'clip', label: 'Corte (clip)', help: 'Limita valores a percentiles 5-95. Cambios mínimos' },
  { value: 'mediana', label: 'Reemplazar por mediana', help: 'Sustituye outliers por valor central. Limpio pero pierde info' },
  { value: 'media', label: 'Reemplazar por media', help: 'Sustituye outliers por promedio. Menos robusto que mediana' },
  { value: 'eliminar', label: 'Eliminar filas extremas', help: 'Borra filas completas con outliers. Cuidado: puede perder datos' },
]

const COMPOUND_MATCH_MODES = [
  { value: 'all_equal', label: 'Todas iguales a', help: 'Se activa SOLO si TODAS las columnas origen tienen el mismo valor exacto' },
  { value: 'any_equal', label: 'Alguna igual a', help: 'Se activa si AL MENOS UNA de las columnas origen tiene ese valor' },
  { value: 'at_least_n', label: 'Al menos N iguales a', help: 'Se activa si N o más columnas origen tienen ese valor. Define N abajo' },
]

const DATE_OPERATIONS = [
  { value: 'year', label: 'Año', help: '2024-01-15 → 2024' },
  { value: 'month', label: 'Mes', help: '2024-01-15 → 1 (enero)' },
  { value: 'day', label: 'Día del mes', help: '2024-01-15 → 15' },
  { value: 'quarter', label: 'Trimestre', help: '2024-01-15 → Q1' },
  { value: 'weekday', label: 'Día de semana', help: '2024-01-15 → 1 (lunes)' },
  { value: 'week', label: 'Semana ISO', help: '2024-01-15 → 3 (3ª semana del año)' },
]

const CONDITIONAL_LOGIC = [
  { value: 'all', label: 'Todas las condiciones', help: '✓ Se activa SOLO si TODOS los filtros son verdaderos (AND)' },
  { value: 'any', label: 'Cualquier condición', help: '✓ Se activa si al menos UNO de los filtros es verdadero (OR)' },
]

const STEPS = [
  { id: 1, label: 'Cargar' },
  { id: 2, label: 'Perfil' },
  { id: 3, label: 'Configurar' },
  { id: 4, label: 'Procesar' },
  { id: 5, label: 'Exportar' },
]

const PRESET_STORAGE_KEY = 'reportes_config_presets_v1'
const HISTORY_STORAGE_KEY = 'reportes_run_history_v1'
const createConfigDraftDefault = () => ({
  transformaciones: [],
  filtros: [],
  quality_rules: {
    required_columns: [],
    reject_duplicates: false,
    max_dataset_null_pct: '',
    max_null_pct_by_column: {},
  },
})
const REPORT_DRAFT_DEFAULT = {
  title: 'Reporte de Análisis',
  description: '',
  sections: [],
  report_columns: [],
  metrics: [],
  column_aliases: {},
  narratives: {
    executive_intro: '',
    methodology_intro: '',
    issues_intro: '',
    metrics_intro: '',
    sections_intro: '',
    charts_intro: '',
    profile_intro: '',
    data_dictionary_intro: '',
    preview_intro: '',
  },
  include_issues_report: true,
  include_executive_summary: true,
  include_methodology: true,
  include_data_dictionary: true,
  include_audit_trail: true,
  include_charts: true,
  include_profile: true,
  include_preview: true,
}
const SECTION_DRAFT_DEFAULT = {
  title: '',
  text: '',
  columns: [],
  table_title: '',
  max_rows: 10,
  filters: [],
}

const METRIC_DRAFT_DEFAULT = {
  title: '',
  type: 'count_non_null',
  column: '',
  col2: '',
  group_by: [],
  exclude_nulls: true,
  top_n: 10,
}

const TRANSFORM_HELP = {
  binarizar: {
    title: 'Binarizar',
    description: 'Convierte una columna a dos categorías simples usando un mapeo editable.',
    example: 'Ejemplo: Si=1, No=0',
  },
  binarizar_nueva: {
    title: 'Binarizar en nueva columna',
    description: 'Genera una columna derivada sin tocar la columna original.',
    example: 'Ejemplo: activo -> activo_bin con Si=1, No=0',
  },
  recodificar: {
    title: 'Recodificar',
    description: 'Renombra o agrupa categorías para que el dataset sea más consistente y legible.',
    example: 'Ejemplo: U=Urbano, R=Rural',
  },
  corregir_outliers: {
    title: 'Corregir outliers',
    description: 'Ajusta valores extremos con estrategias que preservan mejor la base analítica.',
    example: 'Recomendado en bases pequeñas: clip o mediana',
  },
  calcular_nueva: {
    title: 'Calcular nueva columna',
    description: 'Genera una columna numérica derivada a partir de una columna existente usando una operación simple.',
    example: 'Ejemplo: ingreso_anual = ingreso_mensual * 12',
  },
  texto_derivado: {
    title: 'Texto derivado',
    description: 'Crea una columna nueva a partir de texto existente con formato, limpieza o longitud.',
    example: 'Ejemplo: nombre_upper, ciudad_trim, titulo_length',
  },
  concatenar_columnas: {
    title: 'Concatenar columnas',
    description: 'Combina dos columnas en una nueva columna usando un separador configurable.',
    example: 'Ejemplo: nombre_completo = nombre + apellido',
  },
  indicador_compuesto: {
    title: 'Indicador compuesto',
    description: 'Crea una nueva columna basada en varias columnas origen y una condición lógica compartida.',
    example: 'Ejemplo: riesgo_alto = 1 si col1, col2 y col3 son 1',
  },
  imputar_nulos: {
    title: 'Imputar nulos',
    description: 'Rellena valores faltantes con media, mediana, moda o un valor constante.',
    example: 'Ejemplo: edad_imputada con mediana o ciudad con valor "Sin dato"',
  },
  escalar_columna: {
    title: 'Escalar columna',
    description: 'Crea una versión normalizada o estandarizada de una variable numérica.',
    example: 'Ejemplo: ingreso_zscore o score_minmax',
  },
  operar_columnas: {
    title: 'Operar columnas',
    description: 'Genera una columna nueva a partir de dos variables numéricas.',
    example: 'Ejemplo: margen = ingreso - costo',
  },
  fecha_derivada: {
    title: 'Fecha derivada',
    description: 'Extrae año, mes, día, trimestre o semana desde una columna de fecha.',
    example: 'Ejemplo: fecha_compra -> mes_compra',
  },
  columna_condicional: {
    title: 'Columna condicional',
    description: 'Crea una nueva variable con lógica tipo if/else usando una o varias condiciones.',
    example: 'Ejemplo: segmento = Alto si ingreso > 5000 y edad >= 30',
  },
}

const SECTION_TEMPLATES = [
  {
    label: 'Hallazgos clave',
    title: 'Hallazgos clave',
    text: 'Resume aquí los patrones principales, los resultados que más importan y los puntos que deben leerse primero.',
    columns: [],
    table_title: '',
    max_rows: 10,
    filters: [],
  },
  {
    label: 'Metodología',
    title: 'Metodología aplicada',
    text: 'Describe qué filtros, transformaciones y criterios de calidad se aplicaron antes del análisis.',
    columns: [],
    table_title: '',
    max_rows: 10,
    filters: [],
  },
  {
    label: 'Detalle tabular',
    title: 'Detalle tabular de resultados',
    text: 'Incluye una tabla controlada con las columnas que soportan la interpretación del reporte.',
    columns: [],
    table_title: 'Tabla de apoyo analítico',
    max_rows: 12,
    filters: [],
  },
  {
    label: 'Conclusiones',
    title: 'Conclusiones y siguientes pasos',
    text: 'Cierra el reporte con decisiones sugeridas, riesgos detectados y próximos pasos recomendados.',
    columns: [],
    table_title: '',
    max_rows: 10,
    filters: [],
  },
]

const TUTORIAL_GUIDES = {
  configurar: [
    {
      title: 'Filtros',
      tip: 'Reduce el dataset antes de transformar. Ideal para segmentar por pais, estado o rango numerico.',
      example: 'Ejemplo: edad >= 18 o pais in CO,MX,AR',
    },
    {
      title: 'Transformaciones',
      tip: 'Sirven para crear nuevas variables o limpiar valores existentes sin editar el archivo original.',
      example: 'Ejemplo: imputar_nulos en ingreso y luego escalar_columna para modelado.',
    },
    {
      title: 'Control de calidad',
      tip: 'Define reglas para bloquear procesos cuando el dataset no cumple minimos de confianza.',
      example: 'Ejemplo: bloquear duplicados y maximo 20% de nulos globales.',
    },
  ],
  exportar: [
    {
      title: 'Metricas e indicadores',
      tip: 'Resume KPIs del analisis. Puedes medir por columna o agrupando por categoria.',
      example: 'Ejemplo: mean(ventas) agrupado por region con exclude_nulls activado.',
    },
    {
      title: 'Problemas detectados',
      tip: 'Activa este bloque para mostrar nulos, outliers, duplicados y baja variabilidad con severidad.',
      example: 'Ejemplo: severidad Alta cuando una columna supera 40% de nulos.',
    },
    {
      title: 'Narrativa',
      tip: 'Cada textarea agrega contexto antes del bloque del PDF para que negocio entienda el resultado.',
      example: 'Ejemplo: explicar metodologia y alcance antes de mostrar tablas tecnicas.',
    },
  ],
}

const GUIDED_OBJECTIVES = [
  {
    id: 'clean_fast',
    label: 'Limpieza rapida',
    hint: 'Primero controla nulos y outliers para estabilizar el dataset.',
    suggestedTransform: 'imputar_nulos',
  },
  {
    id: 'feature_engineering',
    label: 'Crear variables',
    hint: 'Deriva nuevas columnas numericas o condicionales para analisis avanzado.',
    suggestedTransform: 'calcular_nueva',
  },
  {
    id: 'categorical_order',
    label: 'Ordenar categorias',
    hint: 'Unifica texto y categorias para reportes consistentes.',
    suggestedTransform: 'recodificar',
  },
  {
    id: 'model_ready',
    label: 'Preparar para modelo',
    hint: 'Binariza y escala variables para una base lista para ML.',
    suggestedTransform: 'escalar_columna',
  },
]

function isLikelyNumericType(typeName) {
  const raw = String(typeName || '').toLowerCase()
  return raw.includes('num') || raw.includes('int') || raw.includes('float') || raw.includes('double') || raw.includes('decimal')
}

function isLikelyDateType(typeName) {
  const raw = String(typeName || '').toLowerCase()
  return raw.includes('fecha') || raw.includes('date') || raw.includes('time')
}

function estimateFilterMatches(rows, filter) {
  if (!Array.isArray(rows) || rows.length === 0 || !filter?.col || !filter?.op) return null
  const col = filter.col
  const op = filter.op
  const val = filter.val
  const source = rows.filter((r) => r && Object.prototype.hasOwnProperty.call(r, col))
  if (source.length === 0) return 0

  const matched = source.filter((row) => {
    const cell = row[col]
    const cellStr = String(cell ?? '')
    if (op === '==') return cellStr === String(val)
    if (op === '!=') return cellStr !== String(val)
    if (op === 'contains') return cellStr.toLowerCase().includes(String(val).toLowerCase())
    if (op === 'in') {
      const list = Array.isArray(val) ? val : String(val || '').split(',').map((v) => v.trim()).filter(Boolean)
      return list.map((v) => String(v)).includes(cellStr)
    }
    const nCell = Number(cell)
    const nVal = Number(val)
    if (Number.isNaN(nCell) || Number.isNaN(nVal)) return false
    if (op === '>') return nCell > nVal
    if (op === '<') return nCell < nVal
    if (op === '>=') return nCell >= nVal
    if (op === '<=') return nCell <= nVal
    return false
  }).length

  return matched
}

function downloadSampleCsv() {
  const sample = [
    'id,edad,ingreso,zona,activo',
    '1,34,1800,U,Si',
    '2,52,3200,R,No',
    '3,29,2100,U,Si',
    '4,61,5600,R,No',
    '5,41,2500,U,Si',
    '6,39,99999,U,Si',
  ].join('\n')
  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', 'sample_dataset.csv')
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function triggerJsonDownload(filename, contentObject) {
  const blob = new Blob([JSON.stringify(contentObject, null, 2)], { type: 'application/json;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function normalizeFilterValue(rawValue, operator) {
  if (operator === 'in') {
    return rawValue
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  }
  return rawValue.trim()
}

function parseMappingText(rawText) {
  return String(rawText || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .reduce((acc, pair) => {
      const [from, ...rest] = pair.split('=')
      if (!from || rest.length === 0) return acc
      const left = from.trim()
      const right = rest.join('=').trim()
      if (!left || !right) return acc
      acc[left] = right
      return acc
    }, {})
}

function mappingToText(mapping) {
  return Object.entries(mapping || {})
    .map(([from, to]) => `${from}=${to}`)
    .join(', ')
}

function parseAcceptedValues(rawText) {
  return String(rawText || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function acceptedValuesToText(values) {
  return (Array.isArray(values) ? values : []).join(', ')
}

function acceptedFromLegacyMapping(mapping, targetValue) {
  if (!mapping || typeof mapping !== 'object') return []
  const normalizedTarget = String(targetValue)
  return Object.entries(mapping)
    .filter(([, value]) => String(value) === normalizedTarget)
    .map(([key]) => String(key).trim())
    .filter(Boolean)
}

function binaryAcceptedValues(rule, targetValue) {
  const field = targetValue === '1' ? 'valores_si' : 'valores_no'
  const explicit = Array.isArray(rule?.[field]) ? rule[field] : []
  if (explicit.length > 0) return explicit
  return acceptedFromLegacyMapping(rule?.mapeo, targetValue)
}

function inferBinaryAcceptedValues(values) {
  const yesTokens = new Set(['si', 'sí', 'yes', 'true', '1', 'y', 't'])
  const noTokens = new Set(['no', 'false', '0', 'n', 'f'])
  const yes = []
  const no = []

  ;(Array.isArray(values) ? values : []).forEach((raw) => {
    const clean = String(raw || '').trim()
    const token = clean.toLowerCase()
    if (!clean) return
    if (yesTokens.has(token)) {
      yes.push(clean)
    } else if (noTokens.has(token)) {
      no.push(clean)
    }
  })

  return {
    yes: [...new Set(yes)],
    no: [...new Set(no)],
  }
}

function buildAnalysisPayload(config, selectedColumns) {
  return {
    selected_columns: Array.isArray(selectedColumns) ? selectedColumns : [],
    filters: Array.isArray(config?.filtros) ? config.filtros : [],
    transformations: Array.isArray(config?.transformaciones) ? config.transformaciones : [],
    quality_rules: config?.quality_rules || createConfigDraftDefault().quality_rules,
  }
}

function buildReportPayload(reportDraft) {
  return {
    title: reportDraft.title,
    description: reportDraft.description,
    sections: reportDraft.sections,
    report_columns: reportDraft.report_columns,
    metrics: reportDraft.metrics,
    column_aliases: reportDraft.column_aliases,
    narratives: reportDraft.narratives,
    include_issues_report: reportDraft.include_issues_report,
    include_executive_summary: reportDraft.include_executive_summary,
    include_methodology: reportDraft.include_methodology,
    include_data_dictionary: reportDraft.include_data_dictionary,
    include_audit_trail: reportDraft.include_audit_trail,
    include_charts: reportDraft.include_charts,
    include_profile: reportDraft.include_profile,
    include_preview: reportDraft.include_preview,
  }
}

function hydratePresetToState(preset) {
  if (preset?.analysis) {
    const nextReport = preset.report || {}
    return {
      config: {
        ...createConfigDraftDefault(),
        transformaciones: Array.isArray(preset.analysis.transformations) ? preset.analysis.transformations : [],
        filtros: Array.isArray(preset.analysis.filters) ? preset.analysis.filters : [],
        quality_rules: {
          ...createConfigDraftDefault().quality_rules,
          ...(preset.analysis.quality_rules || {}),
        },
      },
      reportDraft: {
        ...REPORT_DRAFT_DEFAULT,
        ...nextReport,
        narratives: {
          ...REPORT_DRAFT_DEFAULT.narratives,
          ...(nextReport.narratives || {}),
        },
      },
      visibleColumns: Array.isArray(preset.visible_columns) ? preset.visible_columns : [],
    }
  }

  const nextReport = preset?.reportDraft || {}
  return {
    config: {
      ...createConfigDraftDefault(),
      ...(preset?.config || {}),
      quality_rules: {
        ...createConfigDraftDefault().quality_rules,
        ...(preset?.config?.quality_rules || {}),
      },
    },
    reportDraft: {
      ...REPORT_DRAFT_DEFAULT,
      ...nextReport,
      narratives: {
        ...REPORT_DRAFT_DEFAULT.narratives,
        ...(nextReport.narratives || {}),
      },
    },
    visibleColumns: Array.isArray(preset?.visibleColumns) ? preset.visibleColumns : [],
  }
}

function getColumnAlerts(col, totalRows) {
  const alerts = []
  if (col.null_pct != null && col.null_pct >= 40) {
    alerts.push({ type: 'warn', label: `${col.null_pct}% nulos` })
  }
  if (col.outlier_count != null && col.outlier_count > 0) {
    alerts.push({ type: 'danger', label: `${col.outlier_count} outliers` })
  }
  if (
    totalRows > 0 &&
    col.unique_count != null &&
    col.type !== 'booleano' &&
    (col.unique_count / totalRows) * 100 < 2
  ) {
    alerts.push({ type: 'info', label: 'Baja variación' })
  }
  return alerts
}

function summarizeRule(rule) {
  if (!rule || !rule.tipo) return 'Regla sin detalles'
  if (rule.tipo === 'imputar_nulos') return `Estrategia: ${rule.estrategia || 'media'}`
  if (rule.tipo === 'corregir_outliers') return `Metodo: ${rule.metodo || 'clip'}`
  if (rule.tipo === 'calcular_nueva') return `Operacion: ${rule.operacion || 'multiplicar'} con ${rule.valor ?? 1}`
  if (rule.tipo === 'texto_derivado') return `Formato: ${rule.operacion || 'upper'}`
  if (rule.tipo === 'fecha_derivada') return `Extrae: ${rule.operacion || 'year'}`
  if (rule.tipo === 'operar_columnas') return `Con columna: ${rule.col2 || '(sin definir)'}`
  if (rule.tipo === 'binarizar' || rule.tipo === 'binarizar_nueva') {
    const si = Array.isArray(rule.valores_si) ? rule.valores_si.length : 0
    const no = Array.isArray(rule.valores_no) ? rule.valores_no.length : 0
    return `Valores Si/No: ${si}/${no}`
  }
  return 'Configuracion lista'
}


export const ReportContext = createContext()

export const ReportProvider = ({ children }) => {

  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState({ columns: [], data: [] })
  const [profile, setProfile] = useState({ dataset: null, columns: [] })
  const [config, setConfig] = useState(createConfigDraftDefault)
  const [visibleColumns, setVisibleColumns] = useState([])
  const [selectedType, setSelectedType] = useState('binarizar')
  const [selectedOutlierMethod, setSelectedOutlierMethod] = useState('clip')
  const [newColName, setNewColName] = useState('')
  const [numericDraft, setNumericDraft] = useState({ operation: 'multiplicar', value: '1', decimals: '', newCol: '' })
  const [textDraft, setTextDraft] = useState({ operation: 'upper', newCol: '' })
  const [concatDraft, setConcatDraft] = useState({ col2: '', newCol: '', separator: ' ' })
  const [compositeDraft, setCompositeDraft] = useState({
    newCol: '',
    matchMode: 'all_equal',
    compareValue: '1',
    trueValue: '1',
    falseValue: '0',
    minMatches: '2',
  })
  const [imputeDraft, setImputeDraft] = useState({ strategy: 'media', fillValue: '', newCol: '' })
  const [scaleDraft, setScaleDraft] = useState({ method: 'minmax', newCol: '', decimals: '4' })
  const [columnOpDraft, setColumnOpDraft] = useState({ col2: '', operation: 'sumar', newCol: '', decimals: '' })
  const [dateDraft, setDateDraft] = useState({ operation: 'year', newCol: '' })
  const [conditionalDraft, setConditionalDraft] = useState({
    newCol: '',
    logic: 'all',
    trueValue: '1',
    falseValue: '0',
    conditions: [{ col: '', op: '==', val: '' }],
  })
  const [presetName, setPresetName] = useState('')
  const [filterDraft, setFilterDraft] = useState({ col: '', op: '==', val: '' })
  const [filterDraftCounts, setFilterDraftCounts] = useState(null)
  const [isLoadingFilterCounts, setIsLoadingFilterCounts] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [step, setStep] = useState(1)
  const [uploadKey, setUploadKey] = useState(0)
  const [backendOk, setBackendOk] = useState(null)
  const [mongoAvailable, setMongoAvailable] = useState(false)
  const [sourceDatasetId, setSourceDatasetId] = useState(null)
  const [processResult, setProcessResult] = useState(null)
  const [reportDraft, setReportDraft] = useState(REPORT_DRAFT_DEFAULT)
  const [sectionDraft, setSectionDraft] = useState(SECTION_DRAFT_DEFAULT)
  const [sectionFilterDraft, setSectionFilterDraft] = useState({ col: '', op: '==', val: '' })
  const [metricDraft, setMetricDraft] = useState(METRIC_DRAFT_DEFAULT)
  const [editingMetricIndex, setEditingMetricIndex] = useState(null)
  const [editingSectionIndex, setEditingSectionIndex] = useState(null)
  const [showSectionForm, setShowSectionForm] = useState(false)
  const [showMetricForm, setShowMetricForm] = useState(false)
  const [isGeneratingReport, setIsGeneratingReport] = useState(false)
  const [reportResult, setReportResult] = useState(null)
  const [savedPresets, setSavedPresets] = useState([])
  const [runHistory, setRunHistory] = useState([])
  const [selectedColumnPreview, setSelectedColumnPreview] = useState(null)
  const [columnPreviewData, setColumnPreviewData] = useState(null)
  const [columnCountsData, setColumnCountsData] = useState(null)
  const [isLoadingColumnCounts, setIsLoadingColumnCounts] = useState(false)
  const [columnCountsControls, setColumnCountsControls] = useState({
    search: '',
    onlyUniqueOnce: false,
    includeNulls: false,
    topN: 50,
  })
  const [isLoadingPresets, setIsLoadingPresets] = useState(false)
  const [showTutorials, setShowTutorials] = useState(true)
  const [lastProcessedRules, setLastProcessedRules] = useState(null)
  const [selectedObjective, setSelectedObjective] = useState(GUIDED_OBJECTIVES[0].id)
  const [guidedFocusMode, setGuidedFocusMode] = useState(true)

  const renderTutorialGuide = (key) => {
    if (!showTutorials) return null
    const blocks = TUTORIAL_GUIDES[key] || []
    if (blocks.length === 0) return null

    return (
      <section className="card reveal tutorial-card">
        <div className="panel-header">
          <h2>Tutorial rapido</h2>
          <span className="pill">Guia contextual</span>
        </div>
        <div className="tutorial-grid">
          {blocks.map((block) => (
            <article key={`${key}-${block.title}`} className="tutorial-item">
              <h3>{block.title}</h3>
              <p>{block.tip}</p>
              <small>{block.example}</small>
            </article>
          ))}
        </div>
      </section>
    )
  }

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const res = await axios.get(`${API_BASE}/api/health`)
        setBackendOk(true)
        setMongoAvailable(Boolean(res.data?.mongo_disponible))
      } catch {
        setBackendOk(false)
        setMongoAvailable(false)
      }
    }

    checkBackend()
  }, [])

  useEffect(() => {
    try {
      const rawPresets = localStorage.getItem(PRESET_STORAGE_KEY)
      if (rawPresets) {
        const parsed = JSON.parse(rawPresets)
        if (Array.isArray(parsed)) setSavedPresets(parsed)
      }
      const rawHistory = localStorage.getItem(HISTORY_STORAGE_KEY)
      if (rawHistory) {
        const parsedHistory = JSON.parse(rawHistory)
        if (Array.isArray(parsedHistory)) setRunHistory(parsedHistory)
      }
    } catch {
      // ignore storage parsing errors
    }
  }, [])

  useEffect(() => {
    if (!mongoAvailable) return undefined

    let cancelled = false

    const loadRemotePresets = async () => {
      setIsLoadingPresets(true)
      try {
        const res = await axios.get(`${API_BASE}/api/presets`)
        if (!cancelled) {
          setSavedPresets(Array.isArray(res.data?.items) ? res.data.items : [])
        }
      } finally {
        if (!cancelled) setIsLoadingPresets(false)
      }
    }

    loadRemotePresets()

    return () => {
      cancelled = true
    }
  }, [mongoAvailable])

  const handleUpload = async (e) => {
    const selectedFile = e.target.files[0]
    if (!selectedFile) return

    setErrorMsg('')
    setSuccessMsg('')
    setIsUploading(true)
    setProcessResult(null)

    const formData = new FormData()
    formData.append('file', selectedFile)

    try {
      const res = await axios.post(`${API_BASE}/api/upload`, formData)
      setFile(selectedFile.name)
      const nextColumns = Array.isArray(res.data?.columns) ? res.data.columns : []
      const nextData = Array.isArray(res.data?.preview) ? res.data.preview : []
      const nextProfile = {
        dataset: res.data?.profile?.dataset || null,
        columns: Array.isArray(res.data?.profile?.columns) ? res.data.profile.columns : [],
      }
      setPreview({ columns: nextColumns, data: nextData })
      setProfile(nextProfile)
      setConfig({
        ...createConfigDraftDefault(),
        ...(res.data?.config_template?.analysis
          ? {
              transformaciones: res.data.config_template.analysis.transformations || [],
              filtros: res.data.config_template.analysis.filters || [],
              quality_rules: {
                ...createConfigDraftDefault().quality_rules,
                ...(res.data.config_template.analysis.quality_rules || {}),
              },
            }
          : {}),
      })
      setReportDraft({
        ...REPORT_DRAFT_DEFAULT,
        ...(res.data?.config_template?.report || {}),
        narratives: {
          ...REPORT_DRAFT_DEFAULT.narratives,
          ...(res.data?.config_template?.report?.narratives || {}),
        },
      })
      setVisibleColumns([])
      setFilterDraft({ col: nextColumns[0] || '', op: '==', val: '' })
      setSectionFilterDraft({ col: nextColumns[0] || '', op: '==', val: '' })
      setNumericDraft({ operation: 'multiplicar', value: '1', decimals: '', newCol: '' })
      setTextDraft({ operation: 'upper', newCol: '' })
      setConcatDraft({ col2: nextColumns[1] || '', newCol: '', separator: ' ' })
      setCompositeDraft({
        newCol: '',
        matchMode: 'all_equal',
        compareValue: '1',
        trueValue: '1',
        falseValue: '0',
        minMatches: '2',
      })
      setImputeDraft({ strategy: 'media', fillValue: '', newCol: '' })
      setScaleDraft({ method: 'minmax', newCol: '', decimals: '4' })
      setColumnOpDraft({ col2: nextColumns[1] || '', operation: 'sumar', newCol: '', decimals: '' })
      setDateDraft({ operation: 'year', newCol: '' })
      setConditionalDraft({
        newCol: '',
        logic: 'all',
        trueValue: '1',
        falseValue: '0',
        conditions: [{ col: nextColumns[0] || '', op: '==', val: '' }],
      })
      setSourceDatasetId(res.data?.mongo_dataset_id || null)
      setSuccessMsg('Archivo subido correctamente.')
      setBackendOk(true)
      setStep(2)
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Error subiendo archivo')
    } finally {
      setIsUploading(false)
    }
  }

  function getColumnDetectedValues(columnName) {
    const profileColumn = (profile?.columns || []).find((column) => column.name === columnName)
    const previewValues = (preview?.data || [])
      .map((row) => row?.[columnName])
      .filter((value) => value != null && String(value).trim() !== '')
      .map((value) => String(value))

    const sampleValues = Array.isArray(profileColumn?.sample_values)
      ? profileColumn.sample_values
          .filter((value) => value != null && String(value).trim() !== '')
          .map((value) => String(value))
      : []

    return [...new Set([...previewValues, ...sampleValues])].slice(0, 20)
  }

  const updateRecodingValue = (index, sourceValue, targetValue) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => {
        if (idx !== index) return rule
        return {
          ...rule,
          cambios: {
            ...(rule.cambios || {}),
            [sourceValue]: targetValue,
          },
        }
      }),
    }))
  }

  const addTransform = (col, tipo) => {
    const duplicatedRule = config.transformaciones.some((rule) => {
      if (rule.col !== col || rule.tipo !== tipo) return false
      if (tipo === 'binarizar_nueva') {
        return (rule.nueva_col || '') === (newColName.trim() || `${col}_bin`)
      }
      if (tipo === 'calcular_nueva') {
        return (rule.nueva_col || '') === (numericDraft.newCol.trim() || `${col}_${numericDraft.operation}`)
      }
      if (tipo === 'texto_derivado') {
        return (rule.nueva_col || '') === (textDraft.newCol.trim() || `${col}_${textDraft.operation}`)
      }
      if (tipo === 'concatenar_columnas') {
        return (rule.nueva_col || '') === (concatDraft.newCol.trim() || `${col}_${concatDraft.col2}`)
      }
      if (tipo === 'indicador_compuesto') {
        return (rule.nueva_col || '') === (compositeDraft.newCol.trim() || `${col}_indicador`)
      }
      if (tipo === 'imputar_nulos') {
        return (rule.nueva_col || rule.col || '') === (imputeDraft.newCol.trim() || col)
      }
      if (tipo === 'escalar_columna') {
        return (rule.nueva_col || '') === (scaleDraft.newCol.trim() || `${col}_${scaleDraft.method}`)
      }
      if (tipo === 'operar_columnas') {
        return (rule.nueva_col || '') === (columnOpDraft.newCol.trim() || `${col}_${columnOpDraft.operation}_${columnOpDraft.col2}`)
      }
      if (tipo === 'fecha_derivada') {
        return (rule.nueva_col || '') === (dateDraft.newCol.trim() || `${col}_${dateDraft.operation}`)
      }
      if (tipo === 'columna_condicional') {
        return (rule.nueva_col || '') === (conditionalDraft.newCol.trim() || `${col}_condicional`)
      }
      return true
    })

    if (duplicatedRule) {
      setErrorMsg(`Ya existe una regla ${tipo} para la columna ${col}`)
      return
    }

    if (tipo === 'concatenar_columnas' && !concatDraft.col2) {
      setErrorMsg('Selecciona la segunda columna para concatenar')
      return
    }
    if (tipo === 'operar_columnas' && !columnOpDraft.col2) {
      setErrorMsg('Selecciona la segunda columna para operar')
      return
    }

    const detectedValues = (tipo === 'recodificar' || tipo === 'binarizar' || tipo === 'binarizar_nueva')
      ? getColumnDetectedValues(col)
      : []
    const inferredBinary = inferBinaryAcceptedValues(detectedValues)

    const nuevaRegla =
      tipo === 'recodificar'
        ? {
            col,
            tipo,
            source_values: detectedValues,
            cambios: detectedValues.reduce((acc, value) => {
              acc[value] = value
              return acc
            }, {}),
            enabled: true,
          }
        : tipo === 'binarizar_nueva'
          ? {
              col,
              tipo,
              nueva_col: newColName.trim() || `${col}_bin`,
              mapeo: {},
              valores_si: inferredBinary.yes,
              valores_no: inferredBinary.no,
              enabled: true,
            }
          : tipo === 'calcular_nueva'
            ? {
                col,
                tipo,
                nueva_col: numericDraft.newCol.trim() || `${col}_${numericDraft.operation}`,
                operacion: numericDraft.operation,
                valor: numericDraft.value,
                decimales: numericDraft.decimals,
                enabled: true,
              }
            : tipo === 'texto_derivado'
              ? {
                  col,
                  tipo,
                  nueva_col: textDraft.newCol.trim() || `${col}_${textDraft.operation}`,
                  operacion: textDraft.operation,
                  enabled: true,
                }
              : tipo === 'concatenar_columnas'
                ? {
                    col,
                    tipo,
                    col2: concatDraft.col2,
                    nueva_col: concatDraft.newCol.trim() || `${col}_${concatDraft.col2}`,
                    separador: concatDraft.separator,
                    enabled: true,
                  }
                : tipo === 'indicador_compuesto'
                  ? {
                      col,
                      tipo,
                      source_columns: [col],
                      nueva_col: compositeDraft.newCol.trim() || `${col}_indicador`,
                      match_mode: compositeDraft.matchMode,
                      compare_value: compositeDraft.compareValue,
                      true_value: compositeDraft.trueValue,
                      false_value: compositeDraft.falseValue,
                      min_matches: compositeDraft.minMatches,
                      enabled: true,
                    }
                  : tipo === 'imputar_nulos'
                    ? {
                        col,
                        tipo,
                        estrategia: imputeDraft.strategy,
                        valor_relleno: imputeDraft.fillValue,
                        nueva_col: imputeDraft.newCol.trim(),
                        enabled: true,
                      }
                    : tipo === 'escalar_columna'
                      ? {
                          col,
                          tipo,
                          operacion: scaleDraft.method,
                          nueva_col: scaleDraft.newCol.trim() || `${col}_${scaleDraft.method}`,
                          decimales: scaleDraft.decimals,
                          enabled: true,
                        }
                      : tipo === 'operar_columnas'
                        ? {
                            col,
                            tipo,
                            col2: columnOpDraft.col2,
                            operacion: columnOpDraft.operation,
                            nueva_col: columnOpDraft.newCol.trim() || `${col}_${columnOpDraft.operation}_${columnOpDraft.col2}`,
                            decimales: columnOpDraft.decimals,
                            enabled: true,
                          }
                        : tipo === 'fecha_derivada'
                          ? {
                              col,
                              tipo,
                              operacion: dateDraft.operation,
                              nueva_col: dateDraft.newCol.trim() || `${col}_${dateDraft.operation}`,
                              enabled: true,
                            }
                          : tipo === 'columna_condicional'
                            ? {
                                col,
                                tipo,
                                nueva_col: conditionalDraft.newCol.trim() || `${col}_condicional`,
                                logic: conditionalDraft.logic,
                                true_value: conditionalDraft.trueValue,
                                false_value: conditionalDraft.falseValue,
                                conditions: (conditionalDraft.conditions || []).map((condition) => ({
                                  col: condition.col,
                                  op: condition.op,
                                  val: condition.val,
                                })),
                                enabled: true,
                              }
          : tipo === 'corregir_outliers'
            ? { col, tipo, metodo: selectedOutlierMethod, enabled: true }
            : { col, tipo, mapeo: {}, valores_si: inferredBinary.yes, valores_no: inferredBinary.no, enabled: true }

    setConfig((prev) => ({
      ...prev,
      transformaciones: [...prev.transformaciones, nuevaRegla],
    }))

    setErrorMsg('')
    setSuccessMsg(`Regla agregada: ${tipo} en columna ${col}`)
  }

  const removeTransformRule = (index) => {
    if (!window.confirm('¿Seguro que deseas eliminar esta transformación?')) return;
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.filter((_, idx) => idx !== index),
    }))
  }

  const toggleTransformEnabled = (index) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => (
        idx === index ? { ...rule, enabled: rule.enabled !== false ? false : true } : rule
      )),
    }))
  }

  const moveTransform = (index, dir) => {
    setConfig((prev) => {
      const nextIndex = index + dir
      if (nextIndex < 0 || nextIndex >= prev.transformaciones.length) return prev
      const arr = [...prev.transformaciones]
      const tmp = arr[index]
      arr[index] = arr[nextIndex]
      arr[nextIndex] = tmp
      return { ...prev, transformaciones: arr }
    })
  }

  const updateTransformRule = (index, patch) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => (
        idx === index ? { ...rule, ...patch } : rule
      )),
    }))
  }

  const toggleTransformSourceColumn = (index, columnName) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => {
        if (idx !== index) return rule
        const current = Array.isArray(rule.source_columns) ? rule.source_columns : []
        const nextColumns = current.includes(columnName)
          ? current.filter((col) => col !== columnName)
          : [...current, columnName]
        return {
          ...rule,
          source_columns: nextColumns,
        }
      }),
    }))
  }

  const updateConditionalDraftCondition = (index, patch) => {
    setConditionalDraft((prev) => ({
      ...prev,
      conditions: prev.conditions.map((condition, idx) => (
        idx === index ? { ...condition, ...patch } : condition
      )),
    }))
  }

  const addConditionalDraftCondition = () => {
    setConditionalDraft((prev) => ({
      ...prev,
      conditions: [...prev.conditions, { col: previewColumns[0] || '', op: '==', val: '' }],
    }))
  }

  const removeConditionalDraftCondition = (index) => {
    setConditionalDraft((prev) => ({
      ...prev,
      conditions: prev.conditions.filter((_, idx) => idx !== index),
    }))
  }

  const updateTransformCondition = (ruleIndex, conditionIndex, patch) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => {
        if (idx !== ruleIndex) return rule
        return {
          ...rule,
          conditions: (rule.conditions || []).map((condition, cIdx) => (
            cIdx === conditionIndex ? { ...condition, ...patch } : condition
          )),
        }
      }),
    }))
  }

  const addTransformCondition = (ruleIndex) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => (
        idx === ruleIndex
          ? {
              ...rule,
              conditions: [...(rule.conditions || []), { col: previewColumns[0] || '', op: '==', val: '' }],
            }
          : rule
      )),
    }))
  }

  const removeTransformCondition = (ruleIndex, conditionIndex) => {
    setConfig((prev) => ({
      ...prev,
      transformaciones: prev.transformaciones.map((rule, idx) => (
        idx === ruleIndex
          ? {
              ...rule,
              conditions: (rule.conditions || []).filter((_, cIdx) => cIdx !== conditionIndex),
            }
          : rule
      )),
    }))
  }

  const appendHistory = (entry) => {
    const next = [entry, ...runHistory].slice(0, 12)
    setRunHistory(next)
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next))
  }

  const updateQualityRules = (patch) => {
    setConfig((prev) => ({
      ...prev,
      quality_rules: {
        ...createConfigDraftDefault().quality_rules,
        ...(prev.quality_rules || {}),
        ...patch,
      },
    }))
  }

  const toggleRequiredColumn = (columnName) => {
    setConfig((prev) => {
      const current = Array.isArray(prev.quality_rules?.required_columns)
        ? prev.quality_rules.required_columns
        : []
      const nextRequired = current.includes(columnName)
        ? current.filter((col) => col !== columnName)
        : [...current, columnName]
      return {
        ...prev,
        quality_rules: {
          ...createConfigDraftDefault().quality_rules,
          ...(prev.quality_rules || {}),
          required_columns: nextRequired,
        },
      }
    })
  }

  const savePreset = async () => {
    const name = presetName.trim()
    if (!name) {
      setErrorMsg('Escribe un nombre para guardar el preset')
      return
    }
    const createdAt = new Date().toISOString()

    try {
      if (mongoAvailable) {
        const res = await axios.post(`${API_BASE}/api/presets`, {
          name,
          filename: file,
          source_dataset_id: sourceDatasetId,
          visible_columns: visibleColumns,
          version: 1,
          analysis: buildAnalysisPayload(config, displayColumns),
          report: buildReportPayload(reportDraft),
        })
        setSavedPresets((prev) => [{ ...res.data, createdAt }, ...prev].slice(0, 20))
      } else {
        const preset = {
          id: `${Date.now()}`,
          name,
          config,
          reportDraft,
          visibleColumns,
          storage: 'local',
          createdAt,
        }
        const next = [preset, ...savedPresets].slice(0, 20)
        setSavedPresets(next)
        localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(next))
      }
      setPresetName('')
      setErrorMsg('')
      setSuccessMsg(`Preset guardado: ${name}`)
    } catch (err) {
      const detail = err.response?.data?.details
      const message = Array.isArray(detail)
        ? detail.join(' | ')
        : err.response?.data?.error || 'No se pudo guardar el preset'
      setErrorMsg(message)
    }
  }

  const applyPreset = (preset) => {
    const hydrated = hydratePresetToState(preset)
    setConfig(hydrated.config)
    setReportDraft(hydrated.reportDraft)
    setVisibleColumns(hydrated.visibleColumns)
    setSuccessMsg(`Preset aplicado: ${preset.name}`)
  }

  const deletePreset = async (presetId) => {
    if (!window.confirm('¿Estás seguro de que deseas eliminar este preset permanentemente?')) return;
    const target = savedPresets.find((preset) => preset.id === presetId)
    if (!target) return

    if (target.storage === 'mongo' && mongoAvailable) {
      try {
        await axios.delete(`${API_BASE}/api/presets/${presetId}`)
        setSavedPresets((prev) => prev.filter((preset) => preset.id !== presetId))
      } catch (err) {
        setErrorMsg(err.response?.data?.error || 'No se pudo eliminar el preset')
      }
      return
    }

    const next = savedPresets.filter((p) => p.id !== presetId)
    setSavedPresets(next)
    localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(next))
  }

  const openColumnPreview = (columnName) => {
    const colProfile = profileColumns.find((c) => c.name === columnName)
    if (!colProfile) return
    
    const columnValues = previewData.map((row) => row[columnName]).filter((v) => v != null && v !== '')
    
    setColumnPreviewData({
      name: columnName,
      type: colProfile.type,
      null_pct: colProfile.null_pct,
      unique_count: colProfile.unique_count,
      outlier_count: colProfile.outlier_count || 0,
      sample_values: colProfile.sample_values || [],
      values: columnValues.slice(0, 20), // primeros 20 valores de la vista previa
    })
    setColumnCountsControls({
      search: '',
      onlyUniqueOnce: false,
      includeNulls: false,
      topN: 50,
    })
    setColumnCountsData(null)
    setSelectedColumnPreview(columnName)
    fetchColumnCounts(columnName, {
      search: '',
      onlyUniqueOnce: false,
      includeNulls: false,
      topN: 50,
    })
  }

  const fetchColumnCounts = async (columnName, controls = columnCountsControls) => {
    if (!file || !columnName) return
    setIsLoadingColumnCounts(true)
    try {
      const payload = {
        filename: file,
        column: columnName,
        filters: Array.isArray(config?.filtros) ? config.filtros : [],
        include_nulls: Boolean(controls.includeNulls),
        only_unique_once: Boolean(controls.onlyUniqueOnce),
        search: String(controls.search || '').trim(),
        top_n: Number(controls.topN) || 50,
      }
      const res = await axios.post(`${API_BASE}/api/value-counts`, payload)
      setColumnCountsData(res.data || null)
    } catch (err) {
      setColumnCountsData(null)
      setErrorMsg(err.response?.data?.error || 'No se pudo obtener el conteo de valores')
    } finally {
      setIsLoadingColumnCounts(false)
    }
  }

  useEffect(() => {
    if (filterDraft.col) {
      fetchFilterDraftCounts(filterDraft.col)
    } else {
      setFilterDraftCounts(null)
    }
  }, [filterDraft.col, file, config.filtros]) // Fetch counts whenever filter col or existing filters change

  const fetchFilterDraftCounts = async (colName) => {
    if (!file || !colName) return
    setIsLoadingFilterCounts(true)
    try {
      const payload = {
        filename: file,
        column: colName,
        filters: Array.isArray(config?.filtros) ? config.filtros : [],
        include_nulls: false,
        only_unique_once: false,
        search: '',
        top_n: 15,
      }
      const res = await axios.post(`${API_BASE}/api/value-counts`, payload)
      setFilterDraftCounts(res.data || null)
    } catch {
      setFilterDraftCounts(null)
    } finally {
      setIsLoadingFilterCounts(false)
    }
  }

  const clearRules = () => {
    if (!window.confirm('⚠️ ¿Estás seguro de reiniciar toda la configuración? Perderás todos los filtros y transformaciones.')) return;
    setConfig(createConfigDraftDefault())
    setSuccessMsg('Configuracion reiniciada')
  }

  const applyGuidedSuggestion = (transformType) => {
    setSelectedType(transformType)
    setSuccessMsg(`Sugerencia aplicada: ahora estas configurando '${transformType}'`)
  }

  const toggleVisibleColumn = (column) => {
    setVisibleColumns((prev) => {
      if (prev.includes(column)) {
        return prev.filter((c) => c !== column)
      }
      return [...prev, column]
    })
  }

  const addFilterRule = () => {
    if (!filterDraft.col) {
      setErrorMsg('Selecciona una columna para crear un filtro')
      return
    }

    const normalizedValue = normalizeFilterValue(filterDraft.val, filterDraft.op)
    if ((Array.isArray(normalizedValue) && normalizedValue.length === 0) || normalizedValue === '') {
      setErrorMsg('Ingresa un valor para el filtro')
      return
    }

    const newFilter = {
      col: filterDraft.col,
      op: filterDraft.op,
      val: normalizedValue,
    }

    setConfig((prev) => ({
      ...prev,
      filtros: [...prev.filtros, newFilter],
    }))
    setErrorMsg('')
    setSuccessMsg(`Filtro agregado sobre ${filterDraft.col}`)
    // Reset completely so the dropdown closes and the user can pick a new column seamlessly
    setFilterDraft({ col: '', op: '==', val: '' })
  }

  const removeFilterRule = (index) => {
    if (!window.confirm('¿Seguro que deseas eliminar este filtro?')) return;
    setConfig((prev) => ({
      ...prev,
      filtros: prev.filtros.filter((_, idx) => idx !== index),
    }))
  }

  const toggleReportColumn = (col) => {
    setReportDraft((prev) => {
      const next = prev.report_columns.includes(col)
        ? prev.report_columns.filter((c) => c !== col)
        : [...prev.report_columns, col]
      return { ...prev, report_columns: next }
    })
  }

  const updateColumnAlias = (col, aliasValue) => {
    setReportDraft((prev) => ({
      ...prev,
      column_aliases: {
        ...prev.column_aliases,
        [col]: aliasValue,
      },
    }))
  }

  const addMetric = () => {
    const needsColumn = ['count_non_null', 'unique_count', 'sum', 'mean', 'min', 'max', 'median', 'null_pct', 'non_null_pct', 'std', 'variance', 'p25', 'p75', 'mode', 'correlation', 'group_mean'].includes(metricDraft.type)
    if (needsColumn && !metricDraft.column) {
      setErrorMsg('Selecciona una columna para esta métrica')
      return
    }
    if (['group_count', 'group_mean'].includes(metricDraft.type) && !metricDraft.group_by) {
      setErrorMsg('Selecciona la columna por la cual agrupar')
      return
    }
    if (metricDraft.type === 'correlation' && !metricDraft.col2) {
      setErrorMsg('Selecciona la segunda columna para la correlación')
      return
    }
    setReportDraft((prev) => {
      const nextMetrics = [...prev.metrics]
      if (editingMetricIndex != null) {
        nextMetrics[editingMetricIndex] = { ...metricDraft }
      } else {
        nextMetrics.push({ ...metricDraft })
      }
      return {
        ...prev,
        metrics: nextMetrics,
      }
    })
    setMetricDraft(METRIC_DRAFT_DEFAULT)
    setEditingMetricIndex(null)
    setShowMetricForm(false)
    setErrorMsg('')
  }

  const removeMetric = (idx) => {
    if (!window.confirm('¿Seguro que deseas eliminar esta métrica?')) return;
    setReportDraft((prev) => ({
      ...prev,
      metrics: prev.metrics.filter((_, index) => index !== idx),
    }))
  }

  const editMetric = (idx) => {
    const metric = reportDraft.metrics[idx]
    if (!metric) return
    setMetricDraft({ ...METRIC_DRAFT_DEFAULT, ...metric })
    setEditingMetricIndex(idx)
    setShowMetricForm(true)
  }

  const editSection = (idx) => {
    const section = reportDraft.sections[idx]
    if (!section) return
    setSectionDraft({ ...SECTION_DRAFT_DEFAULT, ...section })
    setSectionFilterDraft({ col: previewColumns[0] || '', op: '==', val: '' })
    setEditingSectionIndex(idx)
    setShowSectionForm(true)
  }

  const moveSection = (index, dir) => {
    setReportDraft((prev) => {
      const nextIndex = index + dir
      if (nextIndex < 0 || nextIndex >= prev.sections.length) return prev
      const sections = [...prev.sections]
      const current = sections[index]
      sections[index] = sections[nextIndex]
      sections[nextIndex] = current
      return { ...prev, sections }
    })
  }

  const openSectionTemplate = (template) => {
    setSectionDraft({ ...SECTION_DRAFT_DEFAULT, ...template })
    setSectionFilterDraft({ col: previewColumns[0] || '', op: '==', val: '' })
    setEditingSectionIndex(null)
    setShowSectionForm(true)
  }

  const addSectionFilterRule = () => {
    if (!sectionFilterDraft.col) {
      setErrorMsg('Selecciona una columna para el filtro de sección')
      return
    }
    const normalizedValue = normalizeFilterValue(sectionFilterDraft.val, sectionFilterDraft.op)
    if ((Array.isArray(normalizedValue) && normalizedValue.length === 0) || normalizedValue === '') {
      setErrorMsg('Ingresa un valor para el filtro de sección')
      return
    }

    const newFilter = {
      col: sectionFilterDraft.col,
      op: sectionFilterDraft.op,
      val: normalizedValue,
    }

    setSectionDraft((prev) => ({
      ...prev,
      filters: [...(prev.filters || []), newFilter],
    }))
    setSectionFilterDraft((prev) => ({ ...prev, val: '' }))
    setErrorMsg('')
  }

  const removeSectionFilterRule = (index) => {
    setSectionDraft((prev) => ({
      ...prev,
      filters: (prev.filters || []).filter((_, idx) => idx !== index),
    }))
  }

  const toggleSectionDraftColumn = (col) => {
    setSectionDraft((prev) => {
      const next = prev.columns.includes(col)
        ? prev.columns.filter((c) => c !== col)
        : [...prev.columns, col]
      return { ...prev, columns: next }
    })
  }

  const addSection = () => {
    if (!sectionDraft.title.trim()) {
      setErrorMsg('La sección necesita un título')
      return
    }
    setReportDraft((prev) => ({
      ...prev,
      sections: editingSectionIndex != null
        ? prev.sections.map((section, idx) => (
          idx === editingSectionIndex
            ? {
                ...SECTION_DRAFT_DEFAULT,
                ...sectionDraft,
                max_rows: Number(sectionDraft.max_rows) || 10,
              }
            : section
        ))
        : [
            ...prev.sections,
            {
              ...SECTION_DRAFT_DEFAULT,
              ...sectionDraft,
              max_rows: Number(sectionDraft.max_rows) || 10,
            },
          ],
    }))
    setSectionDraft(SECTION_DRAFT_DEFAULT)
    setSectionFilterDraft({ col: previewColumns[0] || '', op: '==', val: '' })
    setEditingSectionIndex(null)
    setShowSectionForm(false)
    setErrorMsg('')
  }

  const removeSection = (idx) => {
    if (!window.confirm('¿Seguro que deseas eliminar esta sección completa de tu reporte?')) return;
    setReportDraft((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== idx),
    }))
  }

  // Variable derivada: transformaciones activas (disponible en todo el contexto)
  const activeTransformations = (config.transformaciones || []).filter((t) => t.enabled !== false)

  const generateReport = async () => {
    if (!file) {
      setErrorMsg('Primero debes subir un archivo CSV')
      return
    }
    setErrorMsg('')
    setSuccessMsg('')
    setIsGeneratingReport(true)
    setReportResult(null)
    try {
      const activeTransformations = config.transformaciones.filter((t) => t.enabled !== false)
      const payload = {
        filename: file,
        source_dataset_id: sourceDatasetId,
        version: 1,
        analysis: {
          ...buildAnalysisPayload(config, displayColumns),
          transformations: activeTransformations,
        },
        report: buildReportPayload(reportDraft),
      }
      const res = await axios.post(`${API_BASE}/api/report`, payload)
      setReportResult(res.data)
      if (res.data?.mongo_dataset_id) {
        setSourceDatasetId(res.data.mongo_dataset_id)
      }
      setSuccessMsg('Reporte PDF generado correctamente')
      appendHistory({
        type: 'report',
        at: new Date().toISOString(),
        file,
        filters: config.filtros.length,
        transforms: activeTransformations.length,
        rows: processResult?.summary?.rows_after ?? processResult?.summary?.rows_before ?? null,
      })
    } catch (err) {
      const detail = err.response?.data?.details
      let message = Array.isArray(detail)
        ? detail.join(' | ')
        : err.response?.data?.error || 'Error desconocido'
      
      if (message.includes('NoneType')) {
        message = 'Ocurrió un error interno al intentar procesar un valor vacío. Intenta imputar los nulos o excluirlos antes de continuar.'
      } else if (message.includes('dict object')) {
        message = 'La estructura de configuración está corrupta. Refresca e intenta de nuevo.'
      }
      
      setErrorMsg(`No se pudo generar el reporte PDF 📄: ${message}`)
    } finally {
      setIsGeneratingReport(false)
    }
  }

  const processData = async () => {
    if (!file) {
      setErrorMsg('Primero debes subir un archivo CSV')
      return
    }

    setErrorMsg('')
    setSuccessMsg('')
    setIsProcessing(true)

    try {
      const activeTransformations = config.transformaciones.filter((t) => t.enabled !== false)
      const payload = {
        filename: file,
        source_dataset_id: sourceDatasetId,
        version: 1,
        analysis: {
          ...buildAnalysisPayload(config, displayColumns),
          transformations: activeTransformations,
        },
      }
      const res = await axios.post(`${API_BASE}/api/process`, payload)
      setProcessResult(res.data)
      setLastProcessedRules(
        res.data?.applied_rules || {
          version: payload.version,
          source: { filename: file, dataset_id: sourceDatasetId },
          analysis: payload.analysis,
        }
      )
      if (res.data?.mongo_dataset_id) {
        setSourceDatasetId(res.data.mongo_dataset_id)
      }
      const processedPreview = Array.isArray(res.data?.preview) ? res.data.preview : null
      const processedColumns = Array.isArray(res.data?.summary?.columns) ? res.data.summary.columns : null
      setPreview((prev) => ({
        columns: processedColumns || prev.columns,
        data: processedPreview || prev.data,
      }))
      setSuccessMsg(res.data.message || 'Procesamiento completado')
      appendHistory({
        type: 'process',
        at: new Date().toISOString(),
        file,
        rows_before: res.data?.summary?.rows_before ?? null,
        rows_after: res.data?.summary?.rows_after ?? null,
        filters: config.filtros.length,
        transforms: activeTransformations.length,
      })
    } catch (err) {
      const detail = err.response?.data?.details
      const message = Array.isArray(detail)
        ? detail.join(' | ')
        : err.response?.data?.error || 'Error procesando dataset'
      setErrorMsg(message)
    } finally {
      setIsProcessing(false)
    }
  }

  const downloadDatasetWithRules = () => {
    if (!processResult?.download_path) {
      setErrorMsg('Primero debes procesar el dataset para poder descargarlo con reglas')
      return
    }

    const csvUrl = `${API_BASE}${processResult.download_path}`
    const csvLink = document.createElement('a')
    csvLink.href = csvUrl
    csvLink.setAttribute('download', '')
    document.body.appendChild(csvLink)
    csvLink.click()
    document.body.removeChild(csvLink)

    const baseName = String(file || 'dataset').replace(/\.[^/.]+$/, '')
    const rulesPayload = {
      exported_at: new Date().toISOString(),
      file: file || null,
      summary: processResult?.summary || {},
      download_path: processResult?.download_path || null,
      applied_rules: lastProcessedRules || null,
    }
    triggerJsonDownload(`${baseName}_reglas_aplicadas.json`, rulesPayload)
    setSuccessMsg('Descarga iniciada: CSV + reglas aplicadas (JSON)')
  }

  const previewColumns = Array.isArray(preview?.columns) ? preview.columns : []
  const previewData = Array.isArray(preview?.data) ? preview.data : []
  const profileColumns = Array.isArray(profile?.columns) ? profile.columns : []
  const datasetProfile = profile?.dataset
  const displayColumns = visibleColumns.length > 0
    ? previewColumns.filter((col) => visibleColumns.includes(col))
    : previewColumns
  const hasColumns = previewColumns.length > 0
  const totalRows = datasetProfile?.rows || 0
  const alertCount = profileColumns.filter(
    (col) => getColumnAlerts(col, totalRows).length > 0
  ).length
  const numericColumns = profileColumns
    .filter((c) => isLikelyNumericType(c.type))
    .map((c) => c.name)
  const dateColumns = profileColumns
    .filter((c) => isLikelyDateType(c.type))
    .map((c) => c.name)
  const isCurrentTransformNumericOnly = ['corregir_outliers', 'calcular_nueva', 'escalar_columna', 'operar_columnas'].includes(selectedType)
  const isCurrentTransformDateOnly = selectedType === 'fecha_derivada'
  const estimatedMatches = estimateFilterMatches(previewData, filterDraft)
  const isSmallDataset = totalRows > 0 && totalRows < 1000

  const recommendations = []
  if (datasetProfile?.duplicate_rows > 0) {
    recommendations.push(`Hay ${datasetProfile.duplicate_rows} filas duplicadas. Considera filtrarlas o deduplicar antes del reporte.`)
  }
  if (isSmallDataset) {
    recommendations.push(`⚠️ Dataset pequeño (${totalRows} registros): Es crítico mantener todos los datos. Usa 'corregir_outliers' con clip/mediana en lugar de eliminar filas.`)
  }
  profileColumns.forEach((col) => {
    if (col.null_pct >= 40) {
      recommendations.push(`${col.name}: ${col.null_pct}% nulos. Evalúa imputar o excluir esta columna.`)
    }
    if (col.outlier_count > 0 && isLikelyNumericType(col.type)) {
      const outliersMsg = `${col.name}: ${col.outlier_count} outliers. Puedes aplicar 'corregir_outliers'`
      if (isSmallDataset) {
        recommendations.push(`${outliersMsg} con método clip o mediana (NO eliminar).`)
      } else {
        recommendations.push(`${outliersMsg} con método clip/mediana/eliminar.`)
      }
    }
  })

  const validationWarnings = []
  if (config.transformaciones.length === 0 && config.filtros.length === 0) {
    validationWarnings.push('No hay reglas activas: el procesamiento no cambiará el dataset.')
  }
  if (config.quality_rules?.reject_duplicates && (datasetProfile?.duplicate_rows || 0) > 0) {
    validationWarnings.push('La configuracion bloqueara el procesamiento porque existen filas duplicadas.')
  }
  if (
    config.quality_rules?.max_dataset_null_pct !== '' &&
    config.quality_rules?.max_dataset_null_pct != null &&
    datasetProfile?.null_pct > Number(config.quality_rules.max_dataset_null_pct)
  ) {
    validationWarnings.push('El dataset supera el maximo global de nulos configurado.')
  }
  if (displayColumns.length === 0 && previewColumns.length > 0) {
    validationWarnings.push('No hay columnas visibles seleccionadas: se utilizarán todas automáticamente.')
  }
  if (reportDraft.include_preview && reportDraft.report_columns.length === 0 && step === 5) {
    validationWarnings.push('La tabla del PDF incluirá todas las columnas (máximo 12).')
  }
  if (selectedType === 'corregir_outliers' && numericColumns.length === 0) {
    validationWarnings.push('No se detectaron columnas numéricas para corregir outliers.')
  }
  if (selectedType === 'calcular_nueva' && numericColumns.length === 0) {
    validationWarnings.push('No se detectaron columnas numéricas para crear columnas calculadas.')
  }
  if (selectedType === 'escalar_columna' && numericColumns.length === 0) {
    validationWarnings.push('No se detectaron columnas numéricas para escalar.')
  }
  if (selectedType === 'operar_columnas' && numericColumns.length === 0) {
    validationWarnings.push('No se detectaron columnas numéricas para operar entre columnas.')
  }
  if (selectedType === 'concatenar_columnas' && !concatDraft.col2) {
    validationWarnings.push('Selecciona una segunda columna para poder concatenar.')
  }
  if (selectedType === 'fecha_derivada' && dateColumns.length === 0) {
    validationWarnings.push('No se detectaron columnas de fecha para derivar año, mes o trimestre.')
  }
  if (selectedType === 'columna_condicional') {
    validationWarnings.push('La columna condicional permite construir variables tipo if/else con una o varias condiciones.')
  }
  if (selectedType === 'indicador_compuesto') {
    validationWarnings.push('El indicador compuesto se agrega desde una columna y luego puedes sumar más columnas dentro de la regla activa.')
    if (compositeDraft.matchMode === 'at_least_n' && Number(compositeDraft.minMatches || 0) < 1) {
      validationWarnings.push('En el modo "al menos N", el valor N debe ser mayor que 0.')
    }
  }
  if (isSmallDataset && config.transformaciones.some(t => t.tipo === 'corregir_outliers' && t.metodo === 'eliminar')) {
    validationWarnings.push('⚠️ ALERTA: Tienes activada la opción "eliminar" outliers en un dataset pequeño. Esto eliminará filas completas. Considera usar "clip" o "mediana" en su lugar.')
  }
  const reportMetricColumns = reportDraft.report_columns.length > 0 ? reportDraft.report_columns : previewColumns
  const metricNeedsNumeric = ['sum', 'mean', 'min', 'max', 'median', 'std', 'variance', 'p25', 'p75', 'correlation', 'group_mean'].includes(metricDraft.type)
  const metricColumnsForSelector = metricNeedsNumeric ? numericColumns : previewColumns
  const selectedTransformHelp = TRANSFORM_HELP[selectedType]
  const activeObjective = GUIDED_OBJECTIVES.find((objective) => objective.id === selectedObjective) || GUIDED_OBJECTIVES[0]

  const guideChecklist = [
    { label: 'Dataset cargado', done: Boolean(file && previewColumns.length > 0) },
    { label: 'Objetivo seleccionado', done: Boolean(selectedObjective) },
    { label: 'Reglas de filtro/transformacion', done: config.filtros.length + config.transformaciones.length > 0 },
    {
      label: 'Control de calidad definido',
      done:
        Boolean(config.quality_rules?.reject_duplicates)
        || Boolean(config.quality_rules?.required_columns?.length)
        || config.quality_rules?.max_dataset_null_pct !== '' && config.quality_rules?.max_dataset_null_pct != null,
    },
  ]
  const guideDoneCount = guideChecklist.filter((item) => item.done).length
  const guideProgressPct = Math.round((guideDoneCount / guideChecklist.length) * 100)
  const guidedNextAction = !guideChecklist[1].done
    ? 'Selecciona un objetivo para recibir una ruta recomendada.'
    : !(guideChecklist[2].done)
      ? `Empieza agregando una regla de tipo '${activeObjective.suggestedTransform}'.`
      : !(guideChecklist[3].done)
        ? 'Activa al menos un control de calidad para evitar errores en produccion.'
        : 'Tu configuracion esta bien encaminada. Ya puedes procesar el dataset.'

  const contextValue = {
    // Constantes
    API_BASE,
    COMPOUND_MATCH_MODES,
    CONDITIONAL_LOGIC,
    DATE_OPERATIONS,
    FILTER_OPERATORS,
    GUIDED_OBJECTIVES,
    HISTORY_STORAGE_KEY,
    IMPUTE_STRATEGIES,
    MATH_OPERATIONS,
    METRIC_DRAFT_DEFAULT,
    OUTLIER_METHODS,
    PRESET_STORAGE_KEY,
    REPORT_DRAFT_DEFAULT,
    SCALING_OPERATIONS,
    SECTION_DRAFT_DEFAULT,
    SECTION_TEMPLATES,
    STEPS,
    TEXT_OPERATIONS,
    TRANSFORM_HELP,
    TUTORIAL_GUIDES,
    // Estado
    backendOk, columnCountsControls, columnCountsData, columnOpDraft,
    columnPreviewData, compositeDraft, concatDraft, conditionalDraft,
    config, dateDraft, editingMetricIndex, editingSectionIndex, errorMsg,
    file, filterDraft, filterDraftCounts, guidedFocusMode, imputeDraft,
    isGeneratingReport, isLoadingColumnCounts, isLoadingFilterCounts,
    isLoadingPresets, isProcessing, isUploading, lastProcessedRules,
    metricDraft, mongoAvailable, newColName, numericDraft, presetName,
    preview, processResult, profile, reportDraft, reportResult, runHistory,
    savedPresets, scaleDraft, sectionDraft, sectionFilterDraft,
    selectedColumnPreview, selectedObjective, selectedOutlierMethod,
    selectedType, showMetricForm, showSectionForm, showTutorials,
    sourceDatasetId, step, successMsg, textDraft, uploadKey, visibleColumns,
    // Variables derivadas
    activeTransformations, activeObjective,
    displayColumns, hasColumns, isSmallDataset, numericColumns, dateColumns,
    validationWarnings, totalRows, isCurrentTransformNumericOnly,
    isCurrentTransformDateOnly, isLikelyNumericType, isLikelyDateType,
    metricColumnsForSelector, metricNeedsNumeric,
    reportMetricColumns, selectedTransformHelp, binaryAcceptedValues, recommendations,
    guideChecklist, guideDoneCount, guideProgressPct, guidedNextAction,
    // Setters
    setBackendOk, setColumnCountsControls, setColumnCountsData, setColumnOpDraft,
    setColumnPreviewData, setCompositeDraft, setConcatDraft, setConditionalDraft,
    setConfig, setDateDraft, setEditingMetricIndex, setEditingSectionIndex,
    setErrorMsg, setFile, setFilterDraft, setFilterDraftCounts, setGuidedFocusMode,
    setImputeDraft, setIsGeneratingReport, setIsLoadingColumnCounts,
    setIsLoadingFilterCounts, setIsLoadingPresets, setIsProcessing, setIsUploading,
    setLastProcessedRules, setMetricDraft, setMongoAvailable, setNewColName,
    setNumericDraft, setPresetName, setPreview, setProcessResult, setProfile,
    setReportDraft, setReportResult, setRunHistory, setSavedPresets, setScaleDraft,
    setSectionDraft, setSectionFilterDraft, setSelectedColumnPreview,
    setSelectedObjective, setSelectedOutlierMethod, setSelectedType,
    setShowMetricForm, setShowSectionForm, setShowTutorials, setSourceDatasetId,
    setStep, setSuccessMsg, setTextDraft, setUploadKey, setVisibleColumns,
    // Funciones
    acceptedFromLegacyMapping, acceptedValuesToText, addConditionalDraftCondition,
    addFilterRule, addMetric, addSection, addSectionFilterRule, addTransform,
    addTransformCondition, appendHistory, applyGuidedSuggestion, applyPreset,
    buildAnalysisPayload, buildReportPayload, clearRules,
    createConfigDraftDefault, deletePreset, downloadDatasetWithRules,
    downloadSampleCsv, editMetric, editSection, estimateFilterMatches,
    fetchColumnCounts, fetchFilterDraftCounts, generateReport, getColumnAlerts,
    getColumnDetectedValues, handleUpload, hydratePresetToState,
    inferBinaryAcceptedValues, mappingToText, moveSection,
    moveTransform, normalizeFilterValue, openColumnPreview, openSectionTemplate,
    parseAcceptedValues, parseMappingText, processData,
    removeConditionalDraftCondition, removeFilterRule, removeMetric, removeSection,
    removeSectionFilterRule, removeTransformCondition, removeTransformRule,
    renderTutorialGuide, savePreset, summarizeRule, toggleReportColumn,
    toggleRequiredColumn, toggleSectionDraftColumn, toggleTransformEnabled,
    toggleTransformSourceColumn, toggleVisibleColumn, triggerJsonDownload,
    updateColumnAlias, updateConditionalDraftCondition, updateQualityRules,
    updateRecodingValue, updateTransformCondition, updateTransformRule,
  }

  return (
    <ReportContext.Provider value={contextValue}>
      {children}
    </ReportContext.Provider>
  )
}
