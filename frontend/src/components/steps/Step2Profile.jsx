import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step2Profile() {
  const contextValue = useContext(ReportContext)
  const { profile, totalRows, getColumnAlerts, setStep } = contextValue

  // Variables derivadas del perfil
  const datasetProfile = profile?.dataset || null
  const profileColumns = profile?.columns || []
  const alertCount = profileColumns.filter((col) => getColumnAlerts(col, totalRows).length > 0).length

  return (
    <React.Fragment>
      {/* ════ Step 2: Perfil ════════════════════════════ */}
      
        <div className="step-body">
          <section className="card reveal">
            <div className="panel-header">
              <h2>Perfil de calidad</h2>
              <span className="pill">Análisis automático</span>
            </div>

            {datasetProfile && (
              <div className="quality-grid">
                <article className="quality-stat">
                  <strong>{datasetProfile.rows}</strong>
                  <span>Filas</span>
                </article>
                <article className="quality-stat">
                  <strong>{datasetProfile.columns}</strong>
                  <span>Columnas</span>
                </article>
                <article className="quality-stat">
                  <strong>{datasetProfile.duplicate_rows}</strong>
                  <span>Duplicadas</span>
                </article>
                <article className="quality-stat">
                  <strong>{datasetProfile.null_pct}%</strong>
                  <span>Celdas nulas</span>
                </article>
                <article className={`quality-stat ${alertCount > 0 ? 'quality-stat--warn' : ''}`}>
                  <strong>{alertCount}</strong>
                  <span>Cols con alertas</span>
                </article>
              </div>
            )}

            {profileColumns.length > 0 && (
              <div className="profile-scroll">
                <table className="profile-table">
                  <thead>
                    <tr>
                      <th>Columna</th>
                      <th>Tipo</th>
                      <th>% nulos</th>
                      <th>Únicos</th>
                      <th>Muestra</th>
                      <th>Alertas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profileColumns.map((column) => {
                      const alerts = getColumnAlerts(column, totalRows)
                      return (
                        <tr key={column.name} className={alerts.length > 0 ? 'has-alert' : ''}>
                          <td>{column.name}</td>
                          <td>{column.type}</td>
                          <td>{column.null_pct}%</td>
                          <td>{column.unique_count}</td>
                          <td>{(column.sample_values || []).join(' | ') || 'Sin datos'}</td>
                          <td>
                            {alerts.map((alert, i) => (
                              <span key={i} className={`alert-badge alert-badge--${alert.type}`}>
                                {alert.label}
                              </span>
                            ))}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="step-nav">
            <button type="button" className="step-nav__back" onClick={() => setStep(1)}>
              ← Volver
            </button>
            <button type="button" className="process-btn" onClick={() => setStep(3)}>
              Configurar reglas →
            </button>
          </div>
        </div>
      
    </React.Fragment>
  )
}
