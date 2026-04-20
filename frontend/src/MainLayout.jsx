import React, { useContext } from 'react'
import { ReportContext } from './context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import Step1Upload from './components/steps/Step1Upload'
import Step2Profile from './components/steps/Step2Profile'
import Step3Configure from './components/steps/Step3Configure'
import Step4Process from './components/steps/Step4Process'
import Step5Export from './components/steps/Step5Export'
import ColumnPreviewModal from './components/steps/ColumnPreviewModal'

export default function MainLayout() {
  const contextValue = useContext(ReportContext)
  const {
    errorMsg, successMsg, file, STEPS, step, setStep, reportDraft, setReportDraft, displayColumns,
    guideChecklist, activeObjective, backendOk, selectedColumnPreview, columnPreviewData
  } = contextValue

  return (
    <div className="report-app">

      {/* Header */}
      <header className="hero">
        <p className="hero__eyebrow">Laboratorio de Transformacion</p>
        <h1>Generador de Reportes</h1>
        <div className="hero__meta">
          <div className={`backend-badge ${backendOk === false ? 'backend-badge--off' : ''}`}>
            {backendOk === false ? 'Backend desconectado' : 'Backend disponible'}
          </div>
          {file && (
            <span className="file-badge">
              <Upload size={12} /> {file}
            </span>
          )}
        </div>
      </header>

      {/* Flash messages */}
      {errorMsg && (
        <div className="flash flash--error reveal">
          <AlertTriangle size={18} /> {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="flash flash--ok reveal">
          <CircleCheck size={18} /> {successMsg}
        </div>
      )}

      {/* Wizard progress bar */}
      {file && (
        <nav className="wizard-nav">
          {STEPS.flatMap((s, idx) => {
            const items = []
            if (idx > 0) {
              items.push(
                <div
                  key={`line-${s.id}`}
                  className={`wizard-line ${step >= s.id ? 'wizard-line--done' : ''}`}
                />
              )
            }
            items.push(
              <button
                key={s.id}
                type="button"
                className={`wstep ${step === s.id ? 'wstep--active' : ''} ${step > s.id ? 'wstep--done' : ''}`}
                onClick={() => {
                  if (s.id === 5 && reportDraft.report_columns.length === 0) {
                    setReportDraft((prev) => ({ ...prev, report_columns: [...displayColumns] }))
                  }
                  setStep(s.id)
                }}
              >
                <span className="wstep__dot">{step > s.id ? '✓' : s.id}</span>
                <span className="wstep__label">{s.label}</span>
              </button>
            )
            return items
          })}
        </nav>
      )}
      {step === 1 && <Step1Upload />}
      {step === 2 && file && <Step2Profile />}
      {step === 3 && file && <Step3Configure />}
      {step === 4 && file && <Step4Process />}
      {step === 5 && file && <Step5Export />}

      {selectedColumnPreview && columnPreviewData && <ColumnPreviewModal />}
    </div>
  )
}
