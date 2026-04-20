import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step4Process() {
  const contextValue = useContext(ReportContext)
  const {
    config,
    clearRules,
    processData,
    isProcessing,
    processResult,
    API_BASE,
    downloadDatasetWithRules,
    previewData,
    displayColumns,
    runHistory,
    setStep,
    reportDraft,
    setReportDraft
  } = contextValue

  return (
    <React.Fragment>
      {/* ════ Step 4: Procesar + Vista previa ══════════ */}
      
        <div className="step-body">
          <div className="process-layout">
            <section className="card reveal">
              <div className="panel-header">
                <h2>Configuración activa</h2>
                <span className="pill">
                  {config.transformaciones.length} reglas · {config.filtros.length} filtros
                </span>
              </div>
              <div className="config-summary-card">
                <div className="summary-section">
                  <h3>📋 Filtros activos <span className="pill">{config.filtros.length}</span></h3>
                  {config.filtros.length > 0 ? (
                    <ul className="summary-list">
                      {config.filtros.map((f, i) => <li key={i}>{f.col} {f.op} {Array.isArray(f.val) ? f.val.join(', ') : f.val}</li>)}
                    </ul>
                  ) : <p className="helper-text">No hay filtros configurados.</p>}
                </div>
                <div className="summary-section">
                  <h3>🔧 Transformaciones <span className="pill">{config.transformaciones.length}</span></h3>
                  {config.transformaciones.length > 0 ? (
                    <ul className="summary-list">
                      {config.transformaciones.map((t, i) => (
                        <li key={i} className={t.enabled === false ? 'rule-item--off' : ''}>
                          {t.enabled === false ? '❌ ' : '✅ '}
                          <strong>{t.tipo}</strong>: {t.nueva_col || t.col}
                        </li>
                      ))}
                    </ul>
                  ) : <p className="helper-text">No hay transformaciones configuradas.</p>}
                </div>
                <div className="summary-section">
                  <h3>✅ Calidad</h3>
                  <ul className="summary-list">
                    <li>Rechazar duplicados: {config.quality_rules?.reject_duplicates ? 'Sí' : 'No'}</li>
                    {config.quality_rules?.max_dataset_null_pct && (
                      <li>Máx nulos global: {config.quality_rules.max_dataset_null_pct}%</li>
                    )}
                    {config.quality_rules?.required_columns?.length > 0 && (
                      <li>Cols requeridas: {config.quality_rules.required_columns.join(', ')}</li>
                    )}
                  </ul>
                </div>
              </div>
              <div className="btn-row">
                <button onClick={clearRules} className="step-nav__back" type="button">
                  Limpiar
                </button>
                <button
                  onClick={processData}
                  className="process-btn"
                  type="button"
                  disabled={isProcessing}
                >
                  <Play size={18} />
                  {isProcessing ? 'Procesando...' : 'Procesar dataset'}
                </button>
              </div>
              {processResult?.summary && (
                <div className="result-summary">
                  <p>
                    Filas: <strong>{processResult.summary.rows_before}</strong> →{' '}
                    <strong>{processResult.summary.rows_after}</strong>
                  </p>
                  <p>
                    Transforms: {processResult.summary.applied_transforms} · Filtros:{' '}
                    {processResult.summary.applied_filters} · Columnas:{' '}
                    {processResult.summary.selected_columns}
                  </p>
                  {processResult.download_path && (
                    <div className="btn-row" style={{ marginTop: '8px' }}>
                      <a
                        className="download-link"
                        href={`${API_BASE}${processResult.download_path}`}
                        download
                      >
                        <Download size={15} /> Descargar CSV
                      </a>
                      <button
                        type="button"
                        className="action-btn"
                        onClick={downloadDatasetWithRules}
                      >
                        <Download size={15} /> Descargar dataset + reglas
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="card reveal">
              <div className="panel-header">
                <h2>Vista previa</h2>
                <span className="pill">5 filas</span>
              </div>
              {previewData.length > 0 ? (
                <div className="preview-scroll">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        {displayColumns.map((col) => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.map((row, index) => (
                        <tr key={`${index}-${row[displayColumns[0]] ?? 'row'}`}>
                          {displayColumns.map((col) => (
                            <td key={`${index}-${col}`}>{String(row[col] ?? '')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="placeholder">
                  Presiona "Procesar dataset" para ver el resultado.
                </p>
              )}

              {runHistory.length > 0 && (
                <div className="history-box">
                  <h3>Historial de ejecuciones</h3>
                  {runHistory.slice(0, 5).map((run, idx) => (
                    <p key={`run-${idx}`}>
                      [{new Date(run.at).toLocaleString()}] {run.type} · {run.file} · filtros: {run.filters} · transforms: {run.transforms}
                      {run.rows_before != null && run.rows_after != null ? ` · filas: ${run.rows_before} -> ${run.rows_after}` : ''}
                    </p>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="step-nav">
            <button type="button" className="step-nav__back" onClick={() => setStep(3)}>
              ← Configurar
            </button>
            <button
              type="button"
              className="process-btn"
              onClick={() => {
                if (reportDraft.report_columns.length === 0) {
                  setReportDraft((prev) => ({ ...prev, report_columns: [...displayColumns] }))
                }
                setStep(5)
              }}
            >
              Exportar PDF →
            </button>
          </div>
        </div>
      
    </React.Fragment>
  )
}
