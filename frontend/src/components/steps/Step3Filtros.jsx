import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step3Filtros() {
  const contextValue = useContext(ReportContext)
  const {
    config, filterDraft, setFilterDraft, previewColumns, FILTER_OPERATORS,
    isLoadingFilterCounts, filterDraftCounts, addFilterRule, removeFilterRule
  } = contextValue

  // Safe fallbacks to avoid .map() on undefined during first render
  const safePreviewColumns = Array.isArray(previewColumns) ? previewColumns : []
  const safeFiltros = Array.isArray(config?.filtros) ? config.filtros : []
  const safeFilterDraftCounts = filterDraftCounts ?? null

  
  return (
    <>
<CollapsibleSection title="📋 Filtros de datos" defaultOpen={true} badgeCount={safeFiltros.length}>
              <div className="filter-builder" style={{border: 'none', padding: 0, background: 'transparent'}}>
                <div className="filter-grid">
                  <select
                    value={filterDraft.col}
                    onChange={(e) => setFilterDraft((prev) => ({ ...prev, col: e.target.value }))}
                    title="Elige en qué columna filtrar"
                  >
                    <option value="">Selecciona columna</option>
                    {safePreviewColumns.map((col) => (
                      <option key={col} value={col}>{col}</option>
                    ))}
                  </select>
                  <select
                    value={filterDraft.op}
                    onChange={(e) => setFilterDraft((prev) => ({ ...prev, op: e.target.value }))}
                    title="Tipo de comparación a aplicar al filtro"
                  >
                    {FILTER_OPERATORS.map((op) => (
                      <option key={op.value} value={op.value} title={op.help}>{op.label}</option>
                    ))}
                  </select>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="report-input filter-value-input"
                      value={filterDraft.val}
                      placeholder={filterDraft.op === 'in' ? 'ej: A,B,C' : 'Ingresa o selecciona un valor'}
                      onChange={(e) => setFilterDraft((prev) => ({ ...prev, val: e.target.value }))}
                      onFocus={() => {
                        // This just makes sure we don't hide the dropdown on focus.
                      }}
                      title={filterDraft.op === 'in' ? 'Valores separados por comas' : 'Ingresa el valor a comparar'}
                    />
                    {isLoadingFilterCounts ? (
                      <div className="filter-dropdown">
                        <div className="dropdown-item" style={{ color: 'var(--ink-500)', fontStyle: 'italic' }}>
                          Cargando valores...
                        </div>
                      </div>
                    ) : safeFilterDraftCounts?.items && safeFilterDraftCounts.items.length > 0 && (
                      <div className="filter-dropdown">
                        <div className="dropdown-header">
                          Selecciona un valor ({safeFilterDraftCounts.rows_filtered} filas en total):
                        </div>
                        <div className="dropdown-list">
                          {safeFilterDraftCounts.items.map((it) => (
                            <button
                              key={`sugg-${it.value}`}
                              type="button"
                              className="dropdown-item"
                              onClick={() => setFilterDraft((prev) => ({ 
                                ...prev, 
                                val: filterDraft.op === 'in' 
                                  ? (prev.val ? `${prev.val},${it.value}` : it.value) 
                                  : it.value 
                              }))}
                            >
                              <span className="dropdown-item-label">{String(it.label)}</span>
                              <span className="dropdown-item-count">{it.count} {it.count === 1 ? 'vez' : 'veces'}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <button type="button" className="action-btn" onClick={addFilterRule}>
                    + Agregar
                  </button>
                </div>
                <p className="helper-text" style={{ marginTop: '4px' }}>
                  💡 Los filtros reducen el dataset antes de aplicar transformaciones. Ejemplo: edad &gt;= 18 para datos de adultos.
                </p>
                {safeFiltros.length > 0 && (
                  <div className="filter-list">
                    {safeFiltros.map((filtro, index) => (
                      <button
                        type="button"
                        className="filter-pill"
                        key={`${filtro.col}-${index}`}
                        onClick={() => removeFilterRule(index)}
                        title="Quitar filtro"
                      >
                        {filtro.col} {filtro.op}{' '}
                        {Array.isArray(filtro.val) ? filtro.val.join(', ') : filtro.val} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
              </CollapsibleSection>
    </>
  )
}
