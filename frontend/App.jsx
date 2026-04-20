import React, { useState } from 'react';
import axios from 'axios';
import { Upload, Play, FileText, Plus } from 'lucide-react';

function App() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState({ columns: [], data: [] });
  const [config, setConfig] = useState({ transformaciones: [], filtros: [] });

  // 1. Subir archivo y obtener columnas
  const handleUpload = async (e) => {
    const selectedFile = e.target.files[0];
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await axios.post('http://localhost:5000/api/upload', formData);
      setFile(selectedFile.name);
      setPreview({ columns: res.data.columns, data: res.data.preview });
    } catch (err) {
      console.error("Error subiendo archivo", err);
    }
  };

  // 2. Agregar una regla de binarización
  const addTransform = (col, tipo) => {
    const nuevaRegla = { col, tipo, mapeo: { "Si": 1, "No": 0 } }; // Ejemplo estático
    setConfig({ ...config, transformaciones: [...config.transformaciones, nuevaRegla] });
  };

  // 3. Enviar todo al backend para procesar
  const processData = async () => {
    const payload = { ...config, filename: file };
    const res = await axios.post('http://localhost:5000/api/process', payload);
    alert(res.data.message);
  };

  return (
    <div className="p-8 bg-gray-50 min-h-screen font-sans">
      <h1 className="text-3xl font-bold mb-6 text-blue-900">Generador de Reportes Robusto</h1>
      
      {/* Sección de Carga */}
      <div className="bg-white p-6 rounded-lg shadow-md mb-6">
        <label className="flex items-center gap-4 cursor-pointer">
          <Upload className="text-blue-600" />
          <span className="text-gray-700">Seleccionar CSV</span>
          <input type="file" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {file && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Tabla de Mapeo Dinámico */}
          <div className="bg-white p-6 rounded-lg shadow-md">
            <h2 className="text-xl font-semibold mb-4 text-gray-800">Columnas Detectadas</h2>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b">
                  <th className="py-2">Columna</th>
                  <th className="py-2">Acción</th>
                </tr>
              </thead>
              <tbody>
                {preview.columns.map(col => (
                  <tr key={col} className="border-b">
                    <td className="py-3 font-medium text-gray-600">{col}</td>
                    <td>
                      <button 
                        onClick={() => addTransform(col, 'binarizar')}
                        className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200"
                      >
                        + Binarizar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Configuración Activa (El Diccionario) */}
          <div className="bg-gray-800 text-green-400 p-6 rounded-lg shadow-inner overflow-auto">
            <h2 className="text-xl font-semibold mb-4 text-white">Configuración (JSON)</h2>
            <pre className="text-sm">
              {JSON.stringify(config, null, 2)}
            </pre>
            <button 
              onClick={processData}
              className="mt-6 w-full bg-green-600 text-white py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-green-700"
            >
              <Play size={18} /> Procesar Dataset Completo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;