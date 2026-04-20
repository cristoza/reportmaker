import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step1Upload() {
  const contextValue = useContext(ReportContext)
  const {
    file,
    uploadKey,
    handleUpload,
    isUploading,
    downloadSampleCsv
  } = contextValue

  return (
    <React.Fragment>
      {/* ════ Step 1: Cargar ════════════════════════════ */}
      
        <div className="step-body">
          <section className="card reveal upload-panel">
            <div className="panel-header">
              <h2>Cargar archivo</h2>
            </div>
            <label className="upload-label" htmlFor="csv-input">
              <span className="upload-icon-wrap" aria-hidden="true">
                <Upload size={22} />
              </span>
              <span>
                <strong>Seleccionar archivo CSV o Excel</strong>
                <small>
                  {file ? `Archivo activo: ${file}` : 'Haz clic o arrastra — .csv, .xlsx, .xls'}
                </small>
              </span>
            </label>
            <input
              key={uploadKey}
              id="csv-input"
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleUpload}
            />
            {isUploading && <p className="uploading">Subiendo y analizando archivo...</p>}
          </section>

          {!file && (
            <section className="empty-state card reveal">
              <h2>Bienvenido</h2>
              <p>Sube un archivo para comenzar el pipeline de transformación y análisis.</p>
              <div className="quick-guide">
                <p><strong>Inicio rápido:</strong> 1) carga datos, 2) revisa alertas, 3) activa reglas, 4) procesa, 5) exporta PDF.</p>
                <button type="button" className="step-nav__back" onClick={downloadSampleCsv}>
                  Descargar dataset de ejemplo
                </button>
              </div>
              <div className="flow-hint">
                <span>Cargar</span>
                <span className="flow-arrow">→</span>
                <span>Perfil</span>
                <span className="flow-arrow">→</span>
                <span>Configurar</span>
                <span className="flow-arrow">→</span>
                <span>Procesar</span>
                <span className="flow-arrow">→</span>
                <span>Exportar PDF</span>
              </div>
            </section>
          )}
        </div>
      
    </React.Fragment>
  )
}
