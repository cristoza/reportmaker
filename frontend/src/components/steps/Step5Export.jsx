import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step5Export() {
  const contextValue = useContext(ReportContext)
  const {
    showTutorials, setShowTutorials, renderTutorialGuide, reportDraft, setReportDraft,
    previewColumns, toggleReportColumn, reportMetricColumns, updateColumnAlias,
    editMetric, removeMetric, showMetricForm, setShowMetricForm, metricDraft,
    setMetricDraft, metricColumnsForSelector, numericColumns, addMetric,
    editingMetricIndex, METRIC_DRAFT_DEFAULT, setEditingMetricIndex, SECTION_TEMPLATES,
    openSectionTemplate, editSection, moveSection, removeSection, showSectionForm,
    setShowSectionForm, sectionDraft, setSectionDraft, toggleSectionDraftColumn,
    sectionFilterDraft, setSectionFilterDraft, FILTER_OPERATORS, addSectionFilterRule,
    removeSectionFilterRule, SECTION_DRAFT_DEFAULT, setEditingSectionIndex, addSection,
    generateReport, isGeneratingReport, reportResult, API_BASE, setStep, setFile,
    setPreview, setProfile, setConfig, createConfigDraftDefault, setProcessResult,
    setReportResult, setSourceDatasetId, setVisibleColumns, setUploadKey,
    REPORT_DRAFT_DEFAULT, setSuccessMsg, setErrorMsg, setSelectedType, setNumericDraft,
    setTextDraft, setConcatDraft, setCompositeDraft, setImputeDraft, setScaleDraft,
    setColumnOpDraft, setDateDraft, setConditionalDraft, setSelectedOutlierMethod,
    setNewColName, setPresetName
  } = contextValue

  return (
    <React.Fragment>
      {/* ════ Step 5: Exportar PDF ══════════════════════ */}
      
        <div className="step-body">
          <section className="card reveal" style={{ marginBottom: '14px' }}>
            <label className="column-flag">
              <input
                type="checkbox"
                checked={showTutorials}
                onChange={(e) => setShowTutorials(e.target.checked)}
              />
              Mostrar tutorial en pantalla para entender cada opcion
            </label>
          </section>

          {renderTutorialGuide('exportar')}

          {/* ── Portada ── */}
          <CollapsibleSection title="📄 Portada del reporte" defaultOpen={true}>
            <div className="report-form">
              <label className="report-label" htmlFor="report-title">Título</label>
              <input
                id="report-title"
                type="text"
                className="report-input"
                value={reportDraft.title}
                onChange={(e) => setReportDraft((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Título del reporte"
              />
              <label className="report-label" htmlFor="report-desc">Descripción / Introducción</label>
              <textarea
                id="report-desc"
                className="report-input report-textarea"
                value={reportDraft.description}
                rows={3}
                onChange={(e) => setReportDraft((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Breve descripción del análisis que aparecerá al inicio del PDF..."
              />
            </div>
          </CollapsibleSection>

          {/* ── Columnas y Alias ── */}
          <CollapsibleSection title="📊 Columnas y alias" defaultOpen={false} badgeCount={reportDraft.report_columns.length || previewColumns.length}>
            <p className="helper-text" style={{ marginBottom: '10px' }}>
              Elige qué columnas aparecen en la tabla del reporte. Sin selección se incluyen todas.
            </p>
            <div className="report-col-row">
              <button
                type="button"
                className="step-nav__back"
                style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                onClick={() => setReportDraft((prev) => ({ ...prev, report_columns: [...previewColumns] }))}
              >
                Seleccionar todas
              </button>
              <button
                type="button"
                className="step-nav__back"
                style={{ padding: '5px 12px', fontSize: '0.8rem' }}
                onClick={() => setReportDraft((prev) => ({ ...prev, report_columns: [] }))}
              >
                Ninguna
              </button>
            </div>
            <div className="report-col-grid">
              {previewColumns.map((col) => (
                <label key={col} className="column-flag">
                  <input
                    type="checkbox"
                    checked={reportDraft.report_columns.includes(col)}
                    onChange={() => toggleReportColumn(col)}
                  />
                  {col}
                </label>
              ))}
            </div>

            <div style={{ margin: '20px 0', borderTop: '1px solid var(--ink-200)' }} />

            <h3 style={{ fontSize: '1rem', marginBottom: '10px' }}>Alias para PDF</h3>
            <p className="helper-text" style={{ marginBottom: '10px' }}>
              Cambia el nombre con el que se mostrará cada columna en el reporte sin modificar el dataset original.
            </p>
            <div className="alias-grid">
              {reportMetricColumns.map((col) => (
                <div key={`alias-${col}`} className="alias-row">
                  <span className="alias-row__name">{col}</span>
                  <input
                    type="text"
                    className="report-input"
                    placeholder={col}
                    value={reportDraft.column_aliases[col] || ''}
                    onChange={(e) => updateColumnAlias(col, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </CollapsibleSection>

          <CollapsibleSection title="📈 Métricas e indicadores" defaultOpen={false} badgeCount={reportDraft.metrics.length}>
            <p className="helper-text" style={{ marginBottom: '12px' }}>
              Agrega conteos reales sin nulos, sumas, promedios y resultados agrupados por otra columna para enriquecer el PDF.
            </p>

            {reportDraft.metrics.length > 0 && (
              <div className="section-list">
                {reportDraft.metrics.map((metric, idx) => (
                  <div key={`metric-${idx}`} className="section-card">
                    <div className="section-card__head">
                      <strong>{metric.title || metric.type}</strong>
                      <span className="pill" style={{ fontSize: '0.72rem' }}>{metric.type}</span>
                      <button
                        type="button"
                        className="filter-pill"
                        style={{ marginLeft: 'auto' }}
                        onClick={() => editMetric(idx)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="filter-pill"
                        style={{ background: 'rgba(255,210,190,0.7)', color: '#7a1500', border: '1px solid rgba(180,60,0,0.3)' }}
                        onClick={() => removeMetric(idx)}
                      >
                        × Eliminar
                      </button>
                    </div>
                    <p className="section-card__text">
                      Columna: {metric.column || 'todas'} · Agrupar por: {(Array.isArray(metric.group_by) && metric.group_by.length > 0) ? metric.group_by.join(', ') : (metric.group_by || 'sin agrupación')} · Base sin nulos: {metric.exclude_nulls ? 'sí' : 'no'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {!showMetricForm ? (
              <button type="button" className="action-btn" onClick={() => setShowMetricForm(true)}>
                + Agregar métrica
              </button>
            ) : (
              <div className="section-form">
                <label className="report-label">Título visible</label>
                <input
                  type="text"
                  className="report-input"
                  value={metricDraft.title}
                  onChange={(e) => setMetricDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Ej: Total de ingresos válidos"
                />

                <label className="report-label" style={{ marginTop: '8px' }}>Tipo de métrica</label>
                <select
                  className="report-input"
                  value={metricDraft.type}
                  onChange={(e) => setMetricDraft((prev) => ({ ...prev, type: e.target.value, column: '', col2: '', group_by: [] }))}
                >
                  <option value="count_non_null">Conteo sin nulos</option>
                  <option value="unique_count">Conteo de únicos</option>
                  <option value="sum">Suma numérica</option>
                  <option value="mean">Promedio numérico</option>
                  <option value="min">Mínimo numérico</option>
                  <option value="max">Máximo numérico</option>
                  <option value="median">Mediana numérica</option>
                  <option value="std">Desviación estándar</option>
                  <option value="variance">Varianza</option>
                  <option value="p25">Percentil 25</option>
                  <option value="p75">Percentil 75</option>
                  <option value="mode">Moda</option>
                  <option value="null_pct">% de nulos</option>
                  <option value="non_null_pct">% de no nulos</option>
                  <option value="group_count">Conteo agrupado por otra columna</option>
                  <option value="group_mean">Promedio agrupado</option>
                  <option value="correlation">Correlación entre dos columnas</option>
                </select>

                {!['group_count'].includes(metricDraft.type) && (
                  <>
                    <label className="report-label" style={{ marginTop: '8px' }}>Columna base</label>
                    <select
                      className="report-input"
                      value={metricDraft.column}
                      onChange={(e) => setMetricDraft((prev) => ({ ...prev, column: e.target.value }))}
                    >
                      <option value="">Selecciona columna</option>
                      {metricColumnsForSelector.map((col) => (
                        <option key={`metric-col-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </>
                )}

                {metricDraft.type === 'correlation' && (
                  <>
                    <label className="report-label" style={{ marginTop: '8px' }}>Segunda columna</label>
                    <select
                      className="report-input"
                      value={metricDraft.col2}
                      onChange={(e) => setMetricDraft((prev) => ({ ...prev, col2: e.target.value }))}
                    >
                      <option value="">Selecciona columna</option>
                      {numericColumns.map((col) => (
                        <option key={`metric-col2-${col}`} value={col}>{col}</option>
                      ))}
                    </select>
                  </>
                )}

                {['group_count', 'group_mean'].includes(metricDraft.type) && (
                  <>
                    <label className="report-label" style={{ marginTop: '8px' }}>{metricDraft.type === 'group_mean' ? 'Columna numérica a promediar' : 'Columna a contar (opcional)'}</label>
                    <select
                      className="report-input"
                      value={metricDraft.column}
                      onChange={(e) => setMetricDraft((prev) => ({ ...prev, column: e.target.value }))}
                    >
                      {metricDraft.type === 'group_count' && <option value="">Contar filas</option>}
                      {(metricDraft.type === 'group_mean' ? numericColumns : previewColumns).map((col) => (
                        <option key={`metric-count-${col}`} value={col}>{col}</option>
                      ))}
                    </select>

                    <label className="report-label" style={{ marginTop: '8px' }}>
                      Agrupar por (selecciona una o más columnas)
                    </label>
                    <div className="report-col-grid" style={{ marginTop: '4px' }}>
                      {previewColumns.map((col) => {
                        const isSelected = Array.isArray(metricDraft.group_by) 
                          ? metricDraft.group_by.includes(col) 
                          : metricDraft.group_by === col;
                        return (
                          <label key={`metric-group-${col}`} className="column-flag">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => setMetricDraft((prev) => {
                                const current = Array.isArray(prev.group_by) ? prev.group_by : (prev.group_by ? [prev.group_by] : []);
                                if (e.target.checked) {
                                  return { ...prev, group_by: [...current, col] };
                                }
                                return { ...prev, group_by: current.filter(c => c !== col) };
                              })}
                            />
                            {col}
                          </label>
                        );
                      })}
                    </div>

                    <label className="report-label" style={{ marginTop: '8px' }}>Máximo de grupos</label>
                    <input
                      type="number"
                      min="3"
                      max="20"
                      className="report-input"
                      value={metricDraft.top_n}
                      onChange={(e) => setMetricDraft((prev) => ({ ...prev, top_n: Number(e.target.value) || 10 }))}
                    />
                  </>
                )}

                <label className="column-flag" style={{ marginTop: '10px' }}>
                  <input
                    type="checkbox"
                    checked={metricDraft.exclude_nulls}
                    onChange={() => setMetricDraft((prev) => ({ ...prev, exclude_nulls: !prev.exclude_nulls }))}
                  />
                  Excluir nulos para usar bases reales
                </label>

                <div className="btn-row" style={{ marginTop: '12px' }}>
                  <button
                    type="button"
                    className="step-nav__back"
                    onClick={() => {
                      setShowMetricForm(false)
                      setMetricDraft(METRIC_DRAFT_DEFAULT)
                      setEditingMetricIndex(null)
                    }}
                  >
                    Cancelar
                  </button>
                  <button type="button" className="process-btn" onClick={addMetric}>
                    {editingMetricIndex != null ? 'Guardar cambios' : 'Confirmar métrica'}
                  </button>
                </div>
              </div>
            )}
          </CollapsibleSection>

          {/* ── Secciones personalizadas ── */}
          <CollapsibleSection title="📑 Secciones personalizadas" defaultOpen={false} badgeCount={reportDraft.sections.length}>
            <p className="helper-text" style={{ marginBottom: '12px' }}>
              Cada sección ocupa su propio bloque en el PDF: un título, un párrafo y una tabla opcional de columnas específicas.
            </p>

            <div className="template-row">
              {SECTION_TEMPLATES.map((template) => (
                <button
                  key={template.label}
                  type="button"
                  className="filter-pill"
                  onClick={() => openSectionTemplate(template)}
                >
                  + {template.label}
                </button>
              ))}
            </div>

            {reportDraft.sections.length > 0 && (
              <div className="section-list">
                {reportDraft.sections.map((sec, idx) => (
                  <div key={idx} className="section-card">
                    <div className="section-card__head">
                      <strong>{sec.title}</strong>
                      {sec.columns.length > 0 && (
                        <span className="pill" style={{ fontSize: '0.72rem' }}>
                          {sec.columns.length} cols
                        </span>
                      )}
                      {(sec.filters || []).length > 0 && (
                        <span className="pill" style={{ fontSize: '0.72rem' }}>
                          {(sec.filters || []).length} filtros
                        </span>
                      )}
                      {sec.table_title && (
                        <span className="pill" style={{ fontSize: '0.72rem' }}>
                          tabla: {sec.table_title}
                        </span>
                      )}
                      <button
                        type="button"
                        className="filter-pill"
                        style={{ marginLeft: 'auto' }}
                        onClick={() => editSection(idx)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="filter-pill"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="filter-pill"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === reportDraft.sections.length - 1}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="filter-pill"
                        style={{ background: 'rgba(255,210,190,0.7)', color: '#7a1500', border: '1px solid rgba(180,60,0,0.3)' }}
                        onClick={() => removeSection(idx)}
                      >
                        × Eliminar
                      </button>
                    </div>
                    {sec.text && <p className="section-card__text">{sec.text}</p>}
                    {sec.columns.length > 0 && (
                      <p className="section-card__cols">
                        {sec.columns.join(' · ')} · hasta {sec.max_rows || 10} filas
                      </p>
                    )}
                    {(sec.filters || []).length > 0 && (
                      <p className="section-card__text">
                        Filtros: {(sec.filters || []).map((f) => `${f.col} ${f.op} ${Array.isArray(f.val) ? f.val.join(',') : f.val}`).join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!showSectionForm ? (
              <button type="button" className="action-btn" onClick={() => setShowSectionForm(true)}>
                + Agregar sección
              </button>
            ) : (
              <div className="section-form">
                <label className="report-label">Título de la sección *</label>
                <input
                  type="text"
                  className="report-input"
                  value={sectionDraft.title}
                  onChange={(e) => setSectionDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="ej: Análisis de Ingresos"
                />
                <label className="report-label" style={{ marginTop: '8px' }}>Párrafo descriptivo</label>
                <textarea
                  className="report-input report-textarea"
                  value={sectionDraft.text}
                  rows={4}
                  onChange={(e) => setSectionDraft((prev) => ({ ...prev, text: e.target.value }))}
                  placeholder="Texto que aparecerá debajo del título de esta sección..."
                />
                <label className="report-label" style={{ marginTop: '8px' }}>Título interno de la tabla (opcional)</label>
                <input
                  type="text"
                  className="report-input"
                  value={sectionDraft.table_title}
                  onChange={(e) => setSectionDraft((prev) => ({ ...prev, table_title: e.target.value }))}
                  placeholder="Ej: Registros más relevantes para esta sección"
                />
                <label className="report-label" style={{ marginTop: '8px' }}>Máximo de filas de la tabla</label>
                <input
                  type="number"
                  min="3"
                  max="50"
                  className="report-input"
                  value={sectionDraft.max_rows}
                  onChange={(e) => setSectionDraft((prev) => ({ ...prev, max_rows: Number(e.target.value) || 10 }))}
                />
                <label className="report-label" style={{ marginTop: '8px' }}>
                  Columnas a mostrar en esta sección
                  {sectionDraft.columns.length > 0 && ` (${sectionDraft.columns.length} seleccionadas)`}
                  {sectionDraft.columns.length === 0 && ' — sin tabla'}
                </label>
                <div className="report-col-grid">
                  {previewColumns.map((col) => (
                    <label key={col} className="column-flag">
                      <input
                        type="checkbox"
                        checked={sectionDraft.columns.includes(col)}
                        onChange={() => toggleSectionDraftColumn(col)}
                      />
                      {col}
                    </label>
                  ))}
                </div>

                <label className="report-label" style={{ marginTop: '10px' }}>
                  Filtros de la sección (análisis segmentado)
                  {(sectionDraft.filters || []).length > 0 && ` (${sectionDraft.filters.length} activos)`}
                </label>
                <div className="filter-grid">
                  <select
                    value={sectionFilterDraft.col}
                    onChange={(e) => setSectionFilterDraft((prev) => ({ ...prev, col: e.target.value }))}
                  >
                    <option value="">Selecciona columna</option>
                    {previewColumns.map((col) => (
                      <option key={`sec-filter-col-${col}`} value={col}>{col}</option>
                    ))}
                  </select>
                  <select
                    value={sectionFilterDraft.op}
                    onChange={(e) => setSectionFilterDraft((prev) => ({ ...prev, op: e.target.value }))}
                  >
                    {FILTER_OPERATORS.map((op) => (
                      <option key={`sec-filter-op-${op.value}`} value={op.value}>{op.label}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={sectionFilterDraft.val}
                    placeholder={sectionFilterDraft.op === 'in' ? 'ej: F,M' : 'Valor'}
                    onChange={(e) => setSectionFilterDraft((prev) => ({ ...prev, val: e.target.value }))}
                  />
                  <button type="button" className="action-btn" onClick={addSectionFilterRule}>
                    + Filtro
                  </button>
                </div>

                {(sectionDraft.filters || []).length > 0 && (
                  <div className="filter-list">
                    {sectionDraft.filters.map((filtro, index) => (
                      <button
                        type="button"
                        className="filter-pill"
                        key={`section-filter-${filtro.col}-${index}`}
                        onClick={() => removeSectionFilterRule(index)}
                        title="Quitar filtro"
                      >
                        {filtro.col} {filtro.op} {Array.isArray(filtro.val) ? filtro.val.join(', ') : filtro.val} ×
                      </button>
                    ))}
                  </div>
                )}

                <div className="btn-row" style={{ marginTop: '12px' }}>
                  <button
                    type="button"
                    className="step-nav__back"
                    onClick={() => {
                      setShowSectionForm(false)
                      setSectionDraft(SECTION_DRAFT_DEFAULT)
                      setSectionFilterDraft({ col: previewColumns[0] || '', op: '==', val: '' })
                      setEditingSectionIndex(null)
                    }}
                  >
                    Cancelar
                  </button>
                  <button type="button" className="process-btn" onClick={addSection}>
                    {editingSectionIndex != null ? 'Guardar cambios' : 'Confirmar sección'}
                  </button>
                </div>
              </div>
            )}
          </CollapsibleSection>

          <CollapsibleSection title="✍️ Narrativa por bloques" defaultOpen={false}>
            <p className="helper-text" style={{ marginBottom: '10px' }}>
              Escribe textos que aparecerán antes de cada bloque del PDF para explicar el contexto de cada selección.
            </p>
            <div className="section-form" style={{ marginTop: 0 }}>
              <label className="report-label">Antes del resumen ejecutivo</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.executive_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, executive_intro: e.target.value },
                }))}
                placeholder="Ej: Este resumen concentra el estado general del dataset, sus riesgos y la escala del análisis aplicado..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes del bloque metodológico</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.methodology_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, methodology_intro: e.target.value },
                }))}
                placeholder="Ej: Aquí se documentan reglas de calidad, filtros y transformaciones aplicadas para asegurar reproducibilidad..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes de problemas detectados</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.issues_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, issues_intro: e.target.value },
                }))}
                placeholder="Ej: Se presenta el inventario de incidencias detectadas (nulos, outliers, duplicados y baja variabilidad) para priorizar acciones de limpieza..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes de métricas e indicadores</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.metrics_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, metrics_intro: e.target.value },
                }))}
                placeholder="Ej: En esta sección se presentan los indicadores más relevantes para la toma de decisiones..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes de secciones personalizadas</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.sections_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, sections_intro: e.target.value },
                }))}
                placeholder="Ej: A continuación se detalla el análisis narrativo con foco en los hallazgos clave del estudio..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes de gráficas</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.charts_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, charts_intro: e.target.value },
                }))}
                placeholder="Ej: Las gráficas siguientes permiten observar la distribución y concentración de las variables numéricas..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes de perfil de calidad</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.profile_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, profile_intro: e.target.value },
                }))}
                placeholder="Ej: Esta tabla resume la calidad del dataset por columna y permite detectar riesgos en los datos..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes del diccionario de datos</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.data_dictionary_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, data_dictionary_intro: e.target.value },
                }))}
                placeholder="Ej: El siguiente diccionario resume semántica, tipo detectado y muestras de cada variable incluida en el análisis..."
              />

              <label className="report-label" style={{ marginTop: '8px' }}>Antes de tabla final</label>
              <textarea
                className="report-input report-textarea"
                rows={2}
                value={reportDraft.narratives?.preview_intro || ''}
                onChange={(e) => setReportDraft((prev) => ({
                  ...prev,
                  narratives: { ...prev.narratives, preview_intro: e.target.value },
                }))}
                placeholder="Ej: Se incluye una muestra final de registros para validar consistencia y facilitar revisión manual..."
              />
            </div>
          </CollapsibleSection>

          {/* ── Opciones generales + generar ── */}
          <CollapsibleSection title="⚙️ Opciones generales + Generar" defaultOpen={true}>
            <div className="report-checks">
              {[
                { key: 'include_issues_report', label: 'Bloque de problemas detectados (nulos, outliers, duplicados)' },
                { key: 'include_executive_summary', label: 'Resumen ejecutivo automático' },
                { key: 'include_methodology', label: 'Bloque metodológico con filtros y transformaciones' },
                { key: 'include_data_dictionary', label: 'Diccionario de datos por columna' },
                { key: 'include_audit_trail', label: 'Trazabilidad del pipeline aplicado' },
                { key: 'include_charts',  label: 'Gráficas de distribución numérica' },
                { key: 'include_profile', label: 'Tabla de perfil de calidad por columna' },
                { key: 'include_preview', label: 'Tabla de datos al final (columnas seleccionadas arriba)' },
              ].map(({ key, label }) => (
                <label key={key} className="column-flag">
                  <input
                    type="checkbox"
                    checked={reportDraft[key]}
                    onChange={() => setReportDraft((prev) => ({ ...prev, [key]: !prev[key] }))}
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="btn-row" style={{ marginTop: '16px' }}>
              <button
                type="button"
                className="process-btn"
                onClick={generateReport}
                disabled={isGeneratingReport}
                style={{ position: 'relative' }}
              >
                {isGeneratingReport ? (
                  <>
                    <span className="spinner" style={{ marginRight: '8px' }}></span>
                    Generando reporte... esto puede tomar de 10 a 30 segundos ⏳
                  </>
                ) : (
                  <>
                    <Download size={18} /> Generar Reporte PDF
                  </>
                )}
              </button>
            </div>

            {reportResult?.download_path && (
              <div className="result-summary" style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '20px' }}>
                <p style={{ marginBottom: '4px', fontWeight: 600, color: '#0f658f' }}>✓ Reporte generado exitosamente</p>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <a
                      className="download-link"
                      href={`${API_BASE}${reportResult.download_path}`}
                      download
                    >
                      <Download size={16} /> Descargar reporte
                    </a>
                    <a
                      className="report-btn"
                      style={{ padding: '8px 16px', borderRadius: '6px', background: '#e1eff6', color: '#0f658f', textDecoration: 'none', fontWeight: 500, fontSize: '0.9rem' }}
                      href={`${API_BASE}${reportResult.download_path}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      ↗ Abrir en nueva pestaña
                    </a>
                </div>
                
                {/* Embedded PDF Viewer */}
                <div style={{ border: '1px solid var(--ink-200)', borderRadius: '8px', overflow: 'hidden', height: '650px', width: '100%', marginTop: '8px' }}>
                    <iframe
                        src={`${API_BASE}${reportResult.download_path}`}
                        style={{ width: '100%', height: '100%', border: 'none' }}
                        title="Visor PDF Embebido"
                    />
                </div>
              </div>
            )}
          </CollapsibleSection>

          <div className="step-nav">
            <button type="button" className="step-nav__back" onClick={() => setStep(4)}>
              ← Procesar
            </button>
            <button
              type="button"
              className="step-nav__back"
              onClick={() => {
                setFile(null)
                setStep(1)
                setPreview({ columns: [], data: [] })
                setProfile({ dataset: null, columns: [] })
                setConfig(createConfigDraftDefault())
                setProcessResult(null)
                setReportResult(null)
                setSourceDatasetId(null)
                setVisibleColumns([])
                setUploadKey((k) => k + 1)
                setReportDraft(REPORT_DRAFT_DEFAULT)
                setSectionDraft(SECTION_DRAFT_DEFAULT)
                setSectionFilterDraft({ col: '', op: '==', val: '' })
                setMetricDraft(METRIC_DRAFT_DEFAULT)
                setEditingMetricIndex(null)
                setEditingSectionIndex(null)
                setShowSectionForm(false)
                setShowMetricForm(false)
                setSelectedType('binarizar')
                setNumericDraft({ operation: 'multiplicar', value: '1', decimals: '', newCol: '' })
                setTextDraft({ operation: 'upper', newCol: '' })
                setConcatDraft({ col2: '', newCol: '', separator: ' ' })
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
                setColumnOpDraft({ col2: '', operation: 'sumar', newCol: '', decimals: '' })
                setDateDraft({ operation: 'year', newCol: '' })
                setConditionalDraft({
                  newCol: '',
                  logic: 'all',
                  trueValue: '1',
                  falseValue: '0',
                  conditions: [{ col: '', op: '==', val: '' }],
                })
                setSelectedOutlierMethod('clip')
                setNewColName('')
                setPresetName('')
                setSuccessMsg('')
                setErrorMsg('')
              }}
            >
              Nuevo análisis
            </button>
          </div>
        </div>
      
    </React.Fragment>
  )
}
