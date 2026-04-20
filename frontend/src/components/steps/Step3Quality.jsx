import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step3Quality() {
  const contextValue = useContext(ReportContext)
  const {
    guidedFocusMode, config, updateQualityRules, previewColumns,
    toggleRequiredColumn, presetName, setPresetName, savePreset,
    isLoadingPresets, savedPresets, applyPreset, deletePreset
  } = contextValue

  
  return (
    <>
<CollapsibleSection title="✅ Control de calidad y Presets" defaultOpen={false}>
            {guidedFocusMode ? (
              <div className="preset-box">
                <h3>Control de calidad básico</h3>
                <div className="preset-row" style={{ marginBottom: '10px' }}>
                  <label className="column-flag">
                    <input
                      type="checkbox"
                      checked={config.quality_rules?.reject_duplicates === true}
                      onChange={(e) => updateQualityRules({ reject_duplicates: e.target.checked })}
                    />
                    Bloquear procesamiento si hay filas duplicadas
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="report-input"
                    placeholder="Max % nulos global"
                    value={config.quality_rules?.max_dataset_null_pct ?? ''}
                    onChange={(e) => updateQualityRules({ max_dataset_null_pct: e.target.value })}
                  />
                </div>
                <p className="helper-text">Activa el modo avanzado si necesitas columnas obligatorias, presets y reglas más detalladas.</p>
              </div>
            ) : (
              <div className="preset-box">
              <h3>Control de calidad</h3>
              <div className="preset-row" style={{ marginBottom: '10px' }}>
                <label className="column-flag">
                  <input
                    type="checkbox"
                    checked={config.quality_rules?.reject_duplicates === true}
                    onChange={(e) => updateQualityRules({ reject_duplicates: e.target.checked })}
                  />
                  Bloquear procesamiento si hay filas duplicadas
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  className="report-input"
                  placeholder="Max % nulos global"
                  value={config.quality_rules?.max_dataset_null_pct ?? ''}
                  onChange={(e) => updateQualityRules({ max_dataset_null_pct: e.target.value })}
                />
              </div>
              {previewColumns.length > 0 && (
                <div className="filter-list" style={{ marginBottom: '14px' }}>
                  {previewColumns.map((col) => (
                    <button
                      key={`required-${col}`}
                      type="button"
                      className={`filter-pill ${config.quality_rules?.required_columns?.includes(col) ? '' : 'filter-pill--muted'}`}
                      onClick={() => toggleRequiredColumn(col)}
                      title="Marcar columna requerida"
                    >
                      {config.quality_rules?.required_columns?.includes(col) ? 'Obligatoria: ' : 'Opcional: '}
                      {col}
                    </button>
                  ))}
                </div>
              )}

              <h3>Presets de configuración</h3>
              <div className="preset-row">
                <input
                  type="text"
                  className="report-input"
                  placeholder="Nombre del preset"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                />
                <button type="button" className="action-btn" onClick={savePreset}>Guardar preset</button>
              </div>
              {isLoadingPresets && <p className="helper-text">Cargando presets guardados en Mongo...</p>}
              {savedPresets.length > 0 && (
                <div className="rules-list" style={{ marginTop: '10px' }}>
                  {savedPresets.map((preset) => (
                    <div key={preset.id} className="rule-item">
                      <span className="rule-title">
                        {preset.name} · {new Date(preset.createdAt).toLocaleDateString()} · {preset.storage === 'mongo' ? 'Mongo' : 'Local'}
                      </span>
                      <div className="rule-actions">
                        <button type="button" className="step-nav__back rule-btn" onClick={() => applyPreset(preset)}>Aplicar</button>
                        <button type="button" className="step-nav__back rule-btn rule-btn--danger" onClick={() => deletePreset(preset.id)}>Eliminar</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            )}
            </CollapsibleSection>
    </>
  )
}
