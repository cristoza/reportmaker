import React, { useContext, useState } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'

import Step3Filtros from './Step3Filtros'
import Step3TransformBuilder from './Step3TransformBuilder'
import Step3ColumnExplorer from './Step3ColumnExplorer'
import Step3Quality from './Step3Quality'

export default function Step3Configure() {
  const contextValue = useContext(ReportContext)
  const [activeTab, setActiveTab] = useState('transformaciones')
  const {
    showTutorials, setShowTutorials, guidedFocusMode, setGuidedFocusMode,
    renderTutorialGuide, guideProgressPct, guidedNextAction, GUIDED_OBJECTIVES,
    selectedObjective, setSelectedObjective, applyGuidedSuggestion,
    activeObjective, setSelectedType, guideChecklist, validationWarnings,
    recommendations, setStep
  } = contextValue

  


  return (
    <React.Fragment>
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
            <label className="column-flag" style={{ marginTop: '8px' }}>
              <input
                type="checkbox"
                checked={guidedFocusMode}
                onChange={(e) => setGuidedFocusMode(e.target.checked)}
              />
              Modo guiado (oculta opciones avanzadas para no perderse)
            </label>
          </section>

          {renderTutorialGuide('configurar')}

          <section className="card reveal guide-panel">
            <div className="panel-header">
              <h2>Asistente guiado de transformacion</h2>
              <span className="pill">{guideProgressPct}% completado</span>
            </div>

            <div className="guide-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={guideProgressPct}>
              <div className="guide-progress-fill" style={{ width: `${guideProgressPct}%` }} />
            </div>

            <p className="helper-text" style={{ marginTop: '10px' }}>
              {guidedNextAction}
            </p>

            <div className="guide-objective-grid">
              {GUIDED_OBJECTIVES.map((objective) => (
                <button
                  key={objective.id}
                  type="button"
                  className={`guide-objective ${selectedObjective === objective.id ? 'guide-objective--active' : ''}`}
                  onClick={() => setSelectedObjective(objective.id)}
                >
                  <strong>{objective.label}</strong>
                  <span>{objective.hint}</span>
                </button>
              ))}
            </div>

            <div className="guide-action-row">
              <button
                type="button"
                className="action-btn"
                onClick={() => applyGuidedSuggestion(activeObjective.suggestedTransform)}
              >
                Usar ruta recomendada: {activeObjective.suggestedTransform}
              </button>
              <button
                type="button"
                className="step-nav__back"
                onClick={() => setSelectedType('columna_condicional')}
              >
                Quiero una regla avanzada
              </button>
            </div>

            <div className="guide-checklist">
              {guideChecklist.map((item) => (
                <div key={item.label} className={`guide-check-item ${item.done ? 'guide-check-item--done' : ''}`}>
                  <span className="guide-check-dot" aria-hidden="true">{item.done ? '✓' : '•'}</span>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </section>


          <div className="config-tabs" style={{ display: 'flex', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--ink-200)', paddingBottom: '8px', overflowX: 'auto', marginTop: '16px' }}>
            <button type="button" className={`report-btn ${activeTab === 'filtros' ? 'report-btn--primary' : 'report-btn--secondary'}`} onClick={() => setActiveTab('filtros')}>🔍 Filtros</button>
            <button type="button" className={`report-btn ${activeTab === 'transformaciones' ? 'report-btn--primary' : 'report-btn--secondary'}`} onClick={() => setActiveTab('transformaciones')}>🎛️ Transformaciones</button>
            <button type="button" className={`report-btn ${activeTab === 'columnas' ? 'report-btn--primary' : 'report-btn--secondary'}`} onClick={() => setActiveTab('columnas')}>📊 Columnas</button>
            <button type="button" className={`report-btn ${activeTab === 'opciones' ? 'report-btn--primary' : 'report-btn--secondary'}`} onClick={() => setActiveTab('opciones')}>⚙️ Calidad y Presets</button>
          </div>


      <div className="tab-content" style={{ marginTop: '16px' }}>
        <section className="card reveal">
          {activeTab === 'filtros' && <Step3Filtros />}
          {activeTab === 'transformaciones' && <Step3TransformBuilder />}
          {activeTab === 'columnas' && <Step3ColumnExplorer />}
          {activeTab === 'opciones' && (
              <>
                {validationWarnings.length > 0 && (
              <div className="advice-box advice-box--warn">
                <h3>Validaciones previas</h3>
                {validationWarnings.map((msg, idx) => (
                  <p key={`warn-${idx}`}>• {msg}</p>
                ))}
              </div>
            )}

            {recommendations.length > 0 && (
              <div className="advice-box">
                <h3>Recomendaciones automáticas</h3>
                {recommendations.slice(0, 6).map((msg, idx) => (
                  <p key={`rec-${idx}`}>• {msg}</p>
                ))}
              </div>
            )}

            
                <Step3Quality />
              </>
          )}
        </section>
      </div>

      
          

          <div className="step-nav">
            <button type="button" className="step-nav__back" onClick={() => setStep(2)}>
              ← Perfil
            </button>
            <button type="button" className="process-btn" onClick={() => setStep(4)}>
              Procesar →
            </button>
          </div>
        </div>
      
    
    </React.Fragment>
  )
}
