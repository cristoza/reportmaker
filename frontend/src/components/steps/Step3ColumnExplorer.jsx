import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step3ColumnExplorer() {
  const contextValue = useContext(ReportContext)
  const {
    hasColumns, previewColumns, isCurrentTransformNumericOnly, numericColumns,
    isCurrentTransformDateOnly, dateColumns, profileColumns, addTransform,
    selectedType, visibleColumns, toggleVisibleColumn, openColumnPreview
  } = contextValue

  
  return (
    <>
{hasColumns ? (
              <div className="profile-scroll">
                <table className="columns-table">
                  <thead>
                    <tr>
                      <th>Columna</th>
                      <th>Transformación</th>
                      <th>Visibilidad</th>
                      <th>Vista previa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewColumns.map((col) => {
                      const isCompatible = (
                        (!isCurrentTransformNumericOnly || numericColumns.includes(col))
                        && (!isCurrentTransformDateOnly || dateColumns.includes(col))
                      )
                      return (
                      <tr key={col}>
                        <td>
                          <strong>{col}</strong>
                          {profileColumns.find(c => c.name === col)?.sample_values?.length > 0 && (
                            <div className="table-inline-preview" style={{ fontSize: '0.82rem', color: 'var(--ink-500)', marginTop: '4px', letterSpacing: '-0.01em' }}>
                              Ej: {profileColumns.find(c => c.name === col).sample_values.join(', ')}...
                            </div>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => addTransform(col, selectedType)}
                            disabled={!isCompatible}
                            title={!isCompatible ? 'Esta transformación requiere una columna numérica' : ''}
                          >
                            + {selectedType}
                          </button>
                        </td>
                        <td>
                          <label className="column-flag">
                            <input
                              type="checkbox"
                              checked={visibleColumns.includes(col)}
                              onChange={() => toggleVisibleColumn(col)}
                            />
                            Mostrar
                          </label>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="action-btn"
                            onClick={() => openColumnPreview(col)}
                            title="Ver información y muestra de esta columna"
                          >
                            👁️ Ver
                          </button>
                        </td>
                      </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="placeholder">No se pudieron leer columnas del archivo.</p>
            )}
            <p className="helper-text">
              Si no marcas ninguna columna, se incluyen todas en el resultado.
            </p>
    </>
  )
}
