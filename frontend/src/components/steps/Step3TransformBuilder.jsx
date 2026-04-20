import React, { useContext } from 'react'
import { ReportContext } from '../../context/ReportContext'
import { Upload, Play, Download, CircleCheck, AlertTriangle } from 'lucide-react'
import CollapsibleSection from '../../CollapsibleSection'

export default function Step3TransformBuilder() {
  const contextValue = useContext(ReportContext)
  const {
    config, toggleTransformEnabled, summarizeRule, guidedFocusMode,
    updateTransformRule, acceptedValuesToText, binaryAcceptedValues,
    parseAcceptedValues, updateRecodingValue, mappingToText, parseMappingText,
    OUTLIER_METHODS, MATH_OPERATIONS, TEXT_OPERATIONS, previewColumns,
    COMPOUND_MATCH_MODES, toggleTransformSourceColumn, IMPUTE_STRATEGIES,
    SCALING_OPERATIONS, numericColumns, CONDITIONAL_LOGIC,
    updateTransformCondition, FILTER_OPERATORS, removeTransformCondition,
    normalizeFilterValue, addTransformCondition, moveTransform,
    removeTransformRule
  } = contextValue

  
  return (
    <>
<CollapsibleSection title="🔧 Transformaciones activas" defaultOpen={true} badgeCount={config.transformaciones.length}>
              <div className="filter-builder" style={{border: 'none', padding: 0, background: 'transparent'}}>
                {config.transformaciones.length === 0 ? (
                  <p className="placeholder" style={{ margin: 0 }}>
                    Sin transformaciones configuradas.
                  </p>
                ) : (
                  <div className="rules-list">
                    {config.transformaciones.map((t, i) => (
                      <div key={`${t.col}-${t.tipo}-${i}`} className={`rule-item ${t.enabled === false ? 'rule-item--off' : ''}`}>
                        <label className="column-flag">
                          <input
                            type="checkbox"
                            checked={t.enabled !== false}
                            onChange={() => toggleTransformEnabled(i)}
                          />
                          Activa
                        </label>
                        <span className="rule-title">
                          {t.tipo === 'binarizar_nueva'
                            ? `${t.tipo}: ${t.col} -> ${t.nueva_col || `${t.col}_bin`}`
                            : t.tipo === 'calcular_nueva'
                              ? `${t.col} -> ${t.nueva_col || `${t.col}_${t.operacion || 'calc'}`}`
                              : t.tipo === 'texto_derivado'
                                ? `${t.col} -> ${t.nueva_col || `${t.col}_${t.operacion || 'texto'}`}`
                                : t.tipo === 'concatenar_columnas'
                                  ? `${t.col} + ${t.col2 || '?'} -> ${t.nueva_col || `${t.col}_${t.col2 || 'concat'}`}`
                                  : t.tipo === 'indicador_compuesto'
                                    ? `${(t.source_columns || []).join(', ') || t.col} -> ${t.nueva_col || `${t.col}_indicador`}`
                                    : t.tipo === 'imputar_nulos'
                                      ? `${t.col} -> ${t.nueva_col || t.col} (imputar ${t.estrategia || 'media'})`
                                      : t.tipo === 'escalar_columna'
                                        ? `${t.col} -> ${t.nueva_col || `${t.col}_${t.operacion || 'minmax'}`}`
                                        : t.tipo === 'operar_columnas'
                                          ? `${t.col} ${t.operacion || 'sumar'} ${t.col2 || '?'} -> ${t.nueva_col || 'resultado'}`
                                          : t.tipo === 'fecha_derivada'
                                            ? `${t.col} -> ${t.nueva_col || `${t.col}_${t.operacion || 'year'}`}`
                                            : t.tipo === 'columna_condicional'
                                              ? `${t.nueva_col || `${t.col}_condicional`} (${t.logic || 'all'})`
                            : t.tipo === 'corregir_outliers'
                              ? `outliers (${t.metodo}): ${t.col}`
                              : `${t.tipo} -> ${t.col}`}
                        </span>
                        <span className="rule-meta">{summarizeRule(t)}</span>
                        {guidedFocusMode && (
                          <span className="rule-meta">Desactiva "Modo guiado" para editar parámetros avanzados.</span>
                        )}
                        {!guidedFocusMode && (
                          <>
                        {t.tipo === 'binarizar_nueva' && (
                          <input
                            type="text"
                            className="report-input rule-inline-input"
                            value={t.nueva_col || ''}
                            onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                          />
                        )}
                        {(t.tipo === 'binarizar' || t.tipo === 'binarizar_nueva') && (
                          <div className="rule-form-grid">
                            <input
                              type="text"
                              className="report-input rule-inline-input rule-inline-input--wide"
                              value={acceptedValuesToText(binaryAcceptedValues(t, '1'))}
                              placeholder="Valores aceptados como Si (ej: si, yes, true, 1)"
                              onChange={(e) => updateTransformRule(i, { valores_si: parseAcceptedValues(e.target.value), mapeo: {} })}
                            />
                            <input
                              type="text"
                              className="report-input rule-inline-input rule-inline-input--wide"
                              value={acceptedValuesToText(binaryAcceptedValues(t, '0'))}
                              placeholder="Valores aceptados como No (ej: no, false, 0)"
                              onChange={(e) => updateTransformRule(i, { valores_no: parseAcceptedValues(e.target.value), mapeo: {} })}
                            />
                          </div>
                        )}
                        {t.tipo === 'recodificar' && (
                          <div className="recode-editor">
                            {Array.isArray(t.source_values) && t.source_values.length > 0 ? (
                              <div className="recode-grid">
                                {t.source_values.map((sourceValue) => (
                                  <div key={`${t.col}-${sourceValue}`} className="recode-row">
                                    <span className="recode-source">{sourceValue}</span>
                                    <span className="recode-arrow">→</span>
                                    <input
                                      type="text"
                                      className="report-input rule-inline-input rule-inline-input--wide"
                                      value={t.cambios?.[sourceValue] ?? sourceValue}
                                      placeholder={`Nuevo valor para ${sourceValue}`}
                                      onChange={(e) => updateRecodingValue(i, sourceValue, e.target.value)}
                                    />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <input
                                type="text"
                                className="report-input rule-inline-input rule-inline-input--wide"
                                value={mappingToText(t.cambios)}
                                placeholder="Ej: valor_actual=valor_nuevo"
                                onChange={(e) => updateTransformRule(i, { cambios: parseMappingText(e.target.value) })}
                                title="Formato: valor_original=valor_nuevo, valor_original=valor_nuevo"
                              />
                            )}
                            <p className="helper-text helper-text--compact">
                              Edita los valores detectados en la columna. Si el dataset tiene más categorías fuera de la vista previa, puedes completar mapeos manuales al final del campo.
                            </p>
                          </div>
                        )}
                        {t.tipo === 'corregir_outliers' && (
                          <select
                            className="rule-inline-select"
                            value={t.metodo || 'clip'}
                            onChange={(e) => updateTransformRule(i, { metodo: e.target.value })}
                            title="Elige cómo manejar outliers: clip (limita), mediana (reemplaza), media (promedio), o eliminar"
                          >
                            {OUTLIER_METHODS.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                          </select>
                        )}
                        {t.tipo === 'calcular_nueva' && (
                          <div className="rule-form-grid">
                            <input
                              type="text"
                              className="report-input rule-inline-input"
                              value={t.nueva_col || ''}
                              placeholder="Nueva columna"
                              onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                            />
                            <select
                              className="rule-inline-select"
                              value={t.operacion || 'multiplicar'}
                              onChange={(e) => updateTransformRule(i, { operacion: e.target.value })}
                              title="Operación matemática a aplicar a toda la columna"
                            >
                              {MATH_OPERATIONS.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                            </select>
                            <input
                              type="number"
                              className="report-input rule-inline-input"
                              value={t.valor ?? ''}
                              placeholder="Valor"
                              onChange={(e) => updateTransformRule(i, { valor: e.target.value })}
                            />
                            <input
                              type="number"
                              className="report-input rule-inline-input"
                              value={t.decimales ?? ''}
                              placeholder="Decimales"
                              onChange={(e) => updateTransformRule(i, { decimales: e.target.value })}
                            />
                          </div>
                        )}
                        {t.tipo === 'texto_derivado' && (
                          <div className="rule-form-grid">
                            <input
                              type="text"
                              className="report-input rule-inline-input"
                              value={t.nueva_col || ''}
                              placeholder="Nueva columna"
                              onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                            />
                            <select
                              className="rule-inline-select"
                              value={t.operacion || 'upper'}
                              onChange={(e) => updateTransformRule(i, { operacion: e.target.value })}
                              title="Transformación de texto a aplicar"
                            >
                              {TEXT_OPERATIONS.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                            </select>
                          </div>
                        )}
                        {t.tipo === 'concatenar_columnas' && (
                          <div className="rule-form-grid">
                            <select
                              className="rule-inline-select"
                              value={t.col2 || ''}
                              onChange={(e) => updateTransformRule(i, { col2: e.target.value })}
                            >
                              <option value="">Segunda columna</option>
                              {previewColumns.map((col) => (
                                <option key={`concat-${i}-${col}`} value={col}>{col}</option>
                              ))}
                            </select>
                            <input
                              type="text"
                              className="report-input rule-inline-input"
                              value={t.nueva_col || ''}
                              placeholder="Nueva columna"
                              onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                            />
                            <input
                              type="text"
                              className="report-input rule-inline-input"
                              value={t.separador ?? ' '}
                              placeholder="Separador"
                              onChange={(e) => updateTransformRule(i, { separador: e.target.value })}
                            />
                          </div>
                        )}
                        {t.tipo === 'indicador_compuesto' && (
                          <div className="rule-stack">
                            {/* PASO 1: Configurar la lógica */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">1️⃣ Paso 1: Configurar la lógica</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Tipo de condición:</label>
                                  <select
                                    className="rule-inline-select"
                                    value={t.match_mode || 'all_equal'}
                                    onChange={(e) => updateTransformRule(i, { match_mode: e.target.value })}
                                    title="Lógica para determinar cuándo se activa el indicador"
                                  >
                                    {COMPOUND_MATCH_MODES.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                                  </select>
                                  <small className="form-help">{COMPOUND_MATCH_MODES.find(m => m.value === (t.match_mode || 'all_equal'))?.help}</small>
                                </div>
                              </div>
                            </div>

                            {/* PASO 2: Seleccionar columnas origen */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">2️⃣ Paso 2: Selecciona columnas a comparar</h4>
                              <p className="form-help">Haz clic en las columnas que quieres evaluar:</p>
                              <div className="filter-list filter-list--dense">
                                {previewColumns.map((columnName) => (
                                  <button
                                    key={`source-${i}-${columnName}`}
                                    type="button"
                                    className={`filter-pill ${(t.source_columns || []).includes(columnName) ? '' : 'filter-pill--muted'}`}
                                    onClick={() => toggleTransformSourceColumn(i, columnName)}
                                  >
                                    {(t.source_columns || []).includes(columnName) ? '✓ Origen: ' : '+ Añadir: '}
                                    {columnName}
                                  </button>
                                ))}
                              </div>
                              <p className="form-help">Seleccionadas: <strong>{(t.source_columns || []).length}</strong></p>
                            </div>

                            {/* PASO 3: Definir el valor a buscar */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">3️⃣ Paso 3: ¿Qué valor buscar?</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Valor a comparar en las columnas:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.compare_value ?? '1'}
                                    placeholder="ej: 1, Si, Activo"
                                    onChange={(e) => updateTransformRule(i, { compare_value: e.target.value })}
                                  />
                                  <small className="form-help">¿Qué valor buscas? (ej: 1, Si, Activo, etc)</small>
                                </div>
                              </div>
                              {t.match_mode === 'at_least_n' && (
                                <div className="rule-form-grid" style={{ marginTop: '8px' }}>
                                  <div className="form-group">
                                    <label className="form-label">¿Cuántas columnas como mínimo?</label>
                                    <input
                                      type="number"
                                      min="1"
                                      className="report-input rule-inline-input"
                                      value={t.min_matches ?? ''}
                                      placeholder="Ej: 2"
                                      onChange={(e) => updateTransformRule(i, { min_matches: e.target.value })}
                                    />
                                    <small className="form-help">Número mínimo de columnas que deben tener este valor</small>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* PASO 4: Resultados */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">4️⃣ Paso 4: Resultados - ¿Qué poner en la nueva columna?</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Nombre de la nueva columna:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.nueva_col || ''}
                                    placeholder="ej: riesgo_alto, cumple_criterio"
                                    onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                                  />
                                  <small className="form-help">Nombre descriptivo para la columna resultado</small>
                                </div>
                              </div>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">✅ Valor si SE CUMPLE la condición:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.true_value ?? '1'}
                                    placeholder="ej: 1, Si, Riesgo Alto"
                                    onChange={(e) => updateTransformRule(i, { true_value: e.target.value })}
                                  />
                                  <small className="form-help">Qué poner si la condición es verdadera</small>
                                </div>
                              </div>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">❌ Valor si NO se cumple la condición:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.false_value ?? '0'}
                                    placeholder="ej: 0, No, Sin Riesgo"
                                    onChange={(e) => updateTransformRule(i, { false_value: e.target.value })}
                                  />
                                  <small className="form-help">Qué poner si la condición es falsa</small>
                                </div>
                              </div>
                            </div>

                            {/* EJEMPLO */}
                            <div className="rule-section rule-section--example">
                              <h4 className="rule-section-title">💡 Ejemplo Práctico</h4>
                              <p className="form-help">
                                <strong>Escenario:</strong> Quieres crear columna "riesgo_alto" que sea 1 si col1, col2 y col3 son todas igual a 1
                              </p>
                              <ul style={{ margin: '6px 0', paddingLeft: '20px', fontSize: '0.82rem', color: 'var(--ink-700)' }}>
                                <li>Tipo de condición: <strong>"Todas iguales a"</strong></li>
                                <li>Columnas origen: <strong>col1, col2, col3</strong></li>
                                <li>Valor a buscar: <strong>1</strong></li>
                                <li>Nombre columna: <strong>riesgo_alto</strong></li>
                                <li>Si cumple: <strong>1</strong></li>
                                <li>Si no cumple: <strong>0</strong></li>
                              </ul>
                            </div>
                          </div>
                        )}
                        {t.tipo === 'imputar_nulos' && (
                          <div className="rule-stack">
                            <div className="rule-section">
                              <h4 className="rule-section-title">Rellenar valores faltantes (Imputing)</h4>
                              <p className="form-help">Rellena los valores vacíos/nulos con una estrategia automática.</p>
                            </div>

                            <div className="rule-section">
                              <h4 className="rule-section-title">1️⃣ Estrategia de relleno:</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <select
                                    className="rule-inline-select"
                                    value={t.estrategia || 'media'}
                                    onChange={(e) => updateTransformRule(i, { estrategia: e.target.value })}
                                    title="Estrategia para rellenar valores faltantes"
                                  >
                                    {IMPUTE_STRATEGIES.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                                  </select>
                                  <small className="form-help">{IMPUTE_STRATEGIES.find(m => m.value === (t.estrategia || 'media'))?.help}</small>
                                </div>
                              </div>
                            </div>

                            {t.estrategia === 'constante' && (
                              <div className="rule-section">
                                <h4 className="rule-section-title">2️⃣ Valor constante a usar:</h4>
                                <div className="rule-form-grid">
                                  <div className="form-group">
                                    <input
                                      type="text"
                                      className="report-input rule-inline-input"
                                      value={t.valor_relleno ?? ''}
                                      placeholder="ej: Sin dato, 0, Desconocido"
                                      onChange={(e) => updateTransformRule(i, { valor_relleno: e.target.value })}
                                    />
                                    <small className="form-help">Qué valor usar para rellenar todos los nulos</small>
                                  </div>
                                </div>
                              </div>
                            )}

                            <div className="rule-section">
                              <h4 className="rule-section-title">3️⃣ (Opcional) Guardar en nueva columna:</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.nueva_col || ''}
                                    placeholder="Dejar vacío para sobreescribir la original"
                                    onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                                  />
                                  <small className="form-help">Si pones nombre, crea columna nueva. Si dejas vacío, modifica la original.</small>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                        {t.tipo === 'escalar_columna' && (
                          <div className="rule-stack">
                            <div className="rule-section">
                              <h4 className="rule-section-title">Escalar / Normalizar Columna</h4>
                              <p className="form-help">Transforma los valores a una escala estándar. Útil para modelos de ML.</p>
                            </div>

                            <div className="rule-section">
                              <h4 className="rule-section-title">1️⃣ Nombre de la nueva columna:</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.nueva_col || ''}
                                    placeholder="ej: ingreso_normalizado, edad_zscore"
                                    onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                                  />
                                  <small className="form-help">Nombre de la columna escalada</small>
                                </div>
                              </div>
                            </div>

                            <div className="rule-section">
                              <h4 className="rule-section-title">2️⃣ Método de escalado:</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <select
                                    className="rule-inline-select"
                                    value={t.operacion || 'minmax'}
                                    onChange={(e) => updateTransformRule(i, { operacion: e.target.value })}
                                    title="Método de escalado para normalizar la columna"
                                  >
                                    {SCALING_OPERATIONS.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                                  </select>
                                  <small className="form-help">{SCALING_OPERATIONS.find(m => m.value === (t.operacion || 'minmax'))?.help}</small>
                                </div>
                              </div>
                            </div>

                            <div className="rule-section">
                              <h4 className="rule-section-title">3️⃣ Decimales:</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <input
                                    type="number"
                                    className="report-input rule-inline-input"
                                    value={t.decimales ?? ''}
                                    placeholder="ej: 2, 4"
                                    onChange={(e) => updateTransformRule(i, { decimales: e.target.value })}
                                  />
                                  <small className="form-help">¿Cuántos decimales en el resultado?</small>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                        {t.tipo === 'operar_columnas' && (
                          <div className="rule-stack">
                            <div className="rule-section">
                              <h4 className="rule-section-title">1️⃣ Paso 1: Columnas a operar</h4>
                              <p className="form-help">Elige dos columnas numéricas para hacer una operación matemática:</p>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Primera columna (origen):</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.col || ''}
                                    placeholder="Se rellena automáticamente"
                                    disabled
                                  />
                                  <small className="form-help">Esta es la columna que seleccionaste arriba</small>
                                </div>
                              </div>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Segunda columna:</label>
                                  <select
                                    className="rule-inline-select"
                                    value={t.col2 || ''}
                                    onChange={(e) => updateTransformRule(i, { col2: e.target.value })}
                                    title="Otra columna numérica para operar"
                                  >
                                    <option value="">Selecciona segunda columna</option>
                                    {numericColumns.map((col) => (
                                      <option key={`op-${i}-${col}`} value={col}>{col}</option>
                                    ))}
                                  </select>
                                  <small className="form-help">Cualquier otra columna numérica del dataset</small>
                                </div>
                              </div>
                            </div>

                            <div className="rule-section">
                              <h4 className="rule-section-title">2️⃣ Paso 2: Operación matemática</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">¿Qué operación quieres hacer?</label>
                                  <select
                                    className="rule-inline-select"
                                    value={t.operacion || 'sumar'}
                                    onChange={(e) => updateTransformRule(i, { operacion: e.target.value })}
                                    title="Operación matemática entre dos columnas"
                                  >
                                    {MATH_OPERATIONS.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                                  </select>
                                  <small className="form-help">{MATH_OPERATIONS.find(m => m.value === (t.operacion || 'sumar'))?.help}</small>
                                </div>
                              </div>
                            </div>

                            <div className="rule-section">
                              <h4 className="rule-section-title">3️⃣ Paso 3: Resultado</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Nombre de la nueva columna:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.nueva_col || ''}
                                    placeholder="ej: margen, diferencia, total"
                                    onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                                  />
                                  <small className="form-help">Nombre descriptivo para la columna resultado</small>
                                </div>
                              </div>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Decimales a mostrar:</label>
                                  <input
                                    type="number"
                                    className="report-input rule-inline-input"
                                    value={t.decimales ?? ''}
                                    placeholder="ej: 2"
                                    onChange={(e) => updateTransformRule(i, { decimales: e.target.value })}
                                  />
                                  <small className="form-help">¿Cuántos decimales? (ej: 2 para mostrar 123.45)</small>
                                </div>
                              </div>
                            </div>

                            <div className="rule-section rule-section--example">
                              <h4 className="rule-section-title">💡 Ejemplo</h4>
                              <p className="form-help"><strong>Calcular ganancia:</strong> ganancia = ingreso − costo</p>
                              <ul style={{ margin: '6px 0', paddingLeft: '20px', fontSize: '0.82rem', color: 'var(--ink-700)' }}>
                                <li>Primera columna: <strong>ingreso</strong></li>
                                <li>Segunda columna: <strong>costo</strong></li>
                                <li>Operación: <strong>Restar −</strong></li>
                                <li>Nueva columna: <strong>ganancia</strong></li>
                                <li>Decimales: <strong>2</strong></li>
                              </ul>
                            </div>
                          </div>
                        )}
                        {t.tipo === 'fecha_derivada' && (
                          <div className="rule-form-grid">
                            <input
                              type="text"
                              className="report-input rule-inline-input"
                              value={t.nueva_col || ''}
                              placeholder="Nueva columna"
                              onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                            />
                            <select
                              className="rule-inline-select"
                              value={t.operacion || 'year'}
                              onChange={(e) => updateTransformRule(i, { operacion: e.target.value })}
                              title="Componente de fecha a extraer de la columna"
                            >
                              {DATE_OPERATIONS.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                            </select>
                          </div>
                        )}
                        {t.tipo === 'columna_condicional' && (
                          <div className="rule-stack">
                            {/* PASO 1: Configuración básica */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">1️⃣ Paso 1: Información básica</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Nombre de la nueva columna:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.nueva_col || ''}
                                    placeholder="ej: categoria, riesgo, estado"
                                    onChange={(e) => updateTransformRule(i, { nueva_col: e.target.value })}
                                  />
                                  <small className="form-help">Nombre descriptivo para la columna que crearás</small>
                                </div>
                              </div>
                            </div>

                            {/* PASO 2: Lógica */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">2️⃣ Paso 2: ¿Cómo combinar las condiciones?</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">Lógica de combinación:</label>
                                  <select
                                    className="rule-inline-select"
                                    value={t.logic || 'all'}
                                    onChange={(e) => updateTransformRule(i, { logic: e.target.value })}
                                    title="Cómo se combinan las condiciones"
                                  >
                                    {CONDITIONAL_LOGIC.map(m => <option key={m.value} value={m.value} title={m.help}>{m.label}</option>)}
                                  </select>
                                  <small className="form-help">{CONDITIONAL_LOGIC.find(m => m.value === (t.logic || 'all'))?.help}</small>
                                </div>
                              </div>
                            </div>

                            {/* PASO 3: Condiciones */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">3️⃣ Paso 3: Define las condiciones</h4>
                              <p className="form-help">Establece las reglas que determinan cuándo se activa:</p>
                              <div className="rule-stack">
                                {(t.conditions || []).map((condition, conditionIndex) => (
                                  <div key={`cond-${i}-${conditionIndex}`} className="condition-row">
                                    <div className="condition-index">Condición {conditionIndex + 1}</div>
                                    <div className="condition-group">
                                      <div className="condition-input">
                                        <select
                                          className="rule-inline-select"
                                          value={condition.col || ''}
                                          onChange={(e) => updateTransformCondition(i, conditionIndex, { col: e.target.value })}
                                          title="Columna a evaluar"
                                        >
                                          <option value="">Columna</option>
                                          {previewColumns.map((col) => (
                                            <option key={`cond-col-${i}-${conditionIndex}-${col}`} value={col}>{col}</option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="condition-input">
                                        <select
                                          className="rule-inline-select"
                                          value={condition.op || '=='}
                                          onChange={(e) => updateTransformCondition(i, conditionIndex, { op: e.target.value })}
                                          title="Operador de comparación"
                                        >
                                          {FILTER_OPERATORS.map((op) => (
                                            <option key={`cond-op-${op.value}`} value={op.value} title={op.help}>{op.label}</option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="condition-input">
                                        <input
                                          type="text"
                                          className="report-input rule-inline-input"
                                          value={Array.isArray(condition.val) ? condition.val.join(',') : condition.val || ''}
                                          placeholder="Valor"
                                          onChange={(e) => updateTransformCondition(i, conditionIndex, { val: normalizeFilterValue(e.target.value, condition.op || '==') })}
                                          title="Valor a comparar"
                                        />
                                      </div>
                                      <button type="button" className="step-nav__back rule-btn rule-btn--danger" onClick={() => removeTransformCondition(i, conditionIndex)}>×</button>
                                    </div>
                                  </div>
                                ))}
                                <button type="button" className="action-btn" onClick={() => addTransformCondition(i)}>+ Añadir otra condición</button>
                              </div>
                            </div>

                            {/* PASO 4: Resultados */}
                            <div className="rule-section">
                              <h4 className="rule-section-title">4️⃣ Paso 4: Resultados</h4>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">✅ Valor si LA CONDICIÓN ES VERDADERA:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.true_value ?? '1'}
                                    placeholder="ej: 1, Si, Aprobado"
                                    onChange={(e) => updateTransformRule(i, { true_value: e.target.value })}
                                  />
                                  <small className="form-help">Qué poner si todas/alguna condición se cumple</small>
                                </div>
                              </div>
                              <div className="rule-form-grid">
                                <div className="form-group">
                                  <label className="form-label">❌ Valor si NO se cumple la condición:</label>
                                  <input
                                    type="text"
                                    className="report-input rule-inline-input"
                                    value={t.false_value ?? '0'}
                                    placeholder="ej: 0, No, Rechazado"
                                    onChange={(e) => updateTransformRule(i, { false_value: e.target.value })}
                                  />
                                  <small className="form-help">Qué poner si la condición no se cumple</small>
                                </div>
                              </div>
                            </div>

                            {/* EJEMPLO */}
                            <div className="rule-section rule-section--example">
                              <h4 className="rule-section-title">💡 Ejemplo</h4>
                              <p className="form-help"><strong>Crear columna "Segmento":</strong> que sea "Premium" si edad {'>='} 30 Y ingreso {'>'}  5000, sino "Regular"</p>
                              <ul style={{ margin: '6px 0', paddingLeft: '20px', fontSize: '0.82rem', color: 'var(--ink-700)' }}>
                                <li>Nombre columna: <strong>Segmento</strong></li>
                                <li>Lógica: <strong>"Todas las condiciones" (AND)</strong></li>
                                <li>Condición 1: <strong>edad {'>='} 30</strong></li>
                                <li>Condición 2: <strong>ingreso {'>'} 5000</strong></li>
                                <li>Si cumple: <strong>Premium</strong></li>
                                <li>Si no cumple: <strong>Regular</strong></li>
                              </ul>
                            </div>
                          </div>
                        )}
                          </>
                        )}
                        <div className="rule-actions">
                          <button type="button" className="step-nav__back rule-btn" onClick={() => moveTransform(i, -1)}>↑</button>
                          <button type="button" className="step-nav__back rule-btn" onClick={() => moveTransform(i, 1)}>↓</button>
                          <button type="button" className="step-nav__back rule-btn rule-btn--danger" onClick={() => removeTransformRule(i)}>×</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              </CollapsibleSection>
            
    </>
  )
}
