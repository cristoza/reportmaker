import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'

export default function ColumnPreviewModal() {
  const contextValue = useContext(ReportContext)
  const {
    setSelectedColumnPreview,
    setColumnCountsData,
    columnPreviewData,
    columnCountsControls,
    setColumnCountsControls,
    fetchColumnCounts,
    selectedColumnPreview,
    isLoadingColumnCounts,
    columnCountsData
  } = contextValue

  return (
    <React.Fragment>
      {/* ════ Modal:Vista previa de columna ════════════ */}
      
        <div
          className="modal-overlay"
          onClick={() => {
            setSelectedColumnPreview(null)
            setColumnCountsData(null)
          }}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Vista previa: {columnPreviewData.name}</h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => {
                  setSelectedColumnPreview(null)
                  setColumnCountsData(null)
                }}
                title="Cerrar"
              >
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="preview-grid">
                <div className="preview-item">
                  <strong>Tipo:</strong>
                  <span>{columnPreviewData.type}</span>
                </div>
                <div className="preview-item">
                  <strong>Valores únicos:</strong>
                  <span>{columnPreviewData.unique_count}</span>
                </div>
                <div className="preview-item">
                  <strong>% Nulos:</strong>
                  <span>{columnPreviewData.null_pct}%</span>
                </div>
                <div className="preview-item">
                  <strong>Outliers:</strong>
                  <span>{columnPreviewData.outlier_count > 0 ? columnPreviewData.outlier_count : 'Ninguno'}</span>
                </div>
              </div>

              <h4 style={{ marginTop: '16px' }}>Muestra de valores (vista previa)</h4>
              <div className="preview-list">
                {columnPreviewData.values.length > 0 ? (
                  <ul>
                    {columnPreviewData.values.map((val, idx) => (
                      <li key={idx}>{String(val)}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="placeholder">Sin datos en la vista previa</p>
                )}
              </div>

              <h4 style={{ marginTop: '16px' }}>Frecuencia de valores</h4>
              <div className="value-counts-toolbar">
                <input
                  type="text"
                  className="report-input value-counts-search"
                  placeholder="Buscar valor (ej: Carlos)"
                  value={columnCountsControls.search}
                  onChange={(e) => setColumnCountsControls((prev) => ({ ...prev, search: e.target.value }))}
                />
                <label className="column-flag">
                  <input
                    type="checkbox"
                    checked={columnCountsControls.onlyUniqueOnce}
                    onChange={(e) => setColumnCountsControls((prev) => ({ ...prev, onlyUniqueOnce: e.target.checked }))}
                  />
                  Solo unitarios (count=1)
                </label>
                <label className="column-flag">
                  <input
                    type="checkbox"
                    checked={columnCountsControls.includeNulls}
                    onChange={(e) => setColumnCountsControls((prev) => ({ ...prev, includeNulls: e.target.checked }))}
                  />
                  Incluir nulos
                </label>
                <label className="column-flag">
                  Top
                  <select
                    value={columnCountsControls.topN}
                    onChange={(e) => setColumnCountsControls((prev) => ({ ...prev, topN: Number(e.target.value) }))}
                  >
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                  </select>
                </label>
                <button
                  type="button"
                  className="action-btn"
                  onClick={() => fetchColumnCounts(selectedColumnPreview, columnCountsControls)}
                  disabled={isLoadingColumnCounts}
                >
                  {isLoadingColumnCounts ? 'Consultando...' : 'Actualizar conteo'}
                </button>
              </div>

              <div className="preview-list value-counts-list">
                {columnCountsData?.items?.length > 0 ? (
                  <>
                    <p className="value-counts-meta">
                      Mostrando {columnCountsData.returned} de {columnCountsData.total_distinct} valores distintos.
                    </p>
                    <ul>
                      {columnCountsData.items.map((item, idx) => (
                        <li key={`${item.label}-${idx}`}>
                          <strong>{item.label}</strong>: {item.count} ({item.pct}%)
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="placeholder">
                    {isLoadingColumnCounts
                      ? 'Consultando frecuencias...'
                      : 'Sin resultados para los filtros/búsqueda seleccionados'}
                  </p>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="step-nav__back"
                onClick={() => {
                  setSelectedColumnPreview(null)
                  setColumnCountsData(null)
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      
    </React.Fragment>
  )
}
