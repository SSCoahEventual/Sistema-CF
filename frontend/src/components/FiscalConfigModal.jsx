import React, { useState, useEffect } from 'react';
import { Settings, Save, Plus, Trash2, X, Check, RefreshCw, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function FiscalConfigModal({ isOpen, onClose, onConfigSaved }) {
  const { fetchWithAuth, user, hasPermission } = useAuth();
  const isAdmin = hasPermission('fiscal:editar');

  const [ejercicioFiscal, setEjercicioFiscal] = useState(2026);
  const [umaDiaria, setUmaDiaria] = useState(117.31);
  const [smgDiario, setSmgDiario] = useState(315.04);
  const [tablaIsr, setTablaIsr] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const cargarConfiguracion = async () => {
    setLoading(true);
    try {
      const res = await fetchWithAuth('/api/configuracion');
      if (res.ok) {
        const data = await res.json();
        setEjercicioFiscal(data.ejercicio_fiscal || 2026);
        setUmaDiaria(data.uma_diaria || 117.31);
        setSmgDiario(data.smg_diario || 315.04);
        setTablaIsr(data.tabla_isr_art96 || []);
      }
    } catch (e) {
      console.error('Error al cargar parámetros:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      cargarConfiguracion();
    }
  }, [isOpen]);

  const handleTablaIsrChange = (index, field, value) => {
    if (!isAdmin) return;
    const nuevaTabla = [...tablaIsr];
    nuevaTabla[index] = {
      ...nuevaTabla[index],
      [field]: value
    };
    setTablaIsr(nuevaTabla);
  };

  const agregarTramo = () => {
    if (!isAdmin) return;
    setTablaIsr([
      ...tablaIsr,
      { limite_inferior: '0.00', limite_superior: '0.00', cuota_fija: '0.00', porcentaje: '0.00' }
    ]);
  };

  const eliminarTramo = (index) => {
    if (!isAdmin) return;
    setTablaIsr(tablaIsr.filter((_, idx) => idx !== index));
  };

  const guardarCambios = async () => {
    if (!isAdmin) return;
    setSaving(true);
    setMsg('');

    try {
      const payload = {
        ejercicio_fiscal: parseInt(ejercicioFiscal),
        uma_diaria: parseFloat(umaDiaria),
        smg_diario: parseFloat(smgDiario),
        tabla_isr_art96: tablaIsr
      };

      const res = await fetchWithAuth('/api/configuracion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setMsg('¡Parámetros y Tarifa ISR Art. 96 guardados exitosamente!');
        if (onConfigSaved) onConfigSaved();
        setTimeout(() => {
          setMsg('');
          onClose();
        }, 1200);
      } else {
        const errData = await res.json();
        setMsg(`Error: ${errData.detail || 'No se pudieron guardar los cambios'}`);
      }
    } catch (e) {
      setMsg(`Error: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.8)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1000,
      padding: '1.5rem'
    }}>
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '16px',
        maxWidth: '900px',
        width: '100%',
        maxHeight: '92vh',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: 'var(--shadow-lg)'
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Settings size={22} style={{ color: 'var(--accent-emerald)' }} />
            Parámetros Fiscales y Tarifa Art. 96 LISR {!isAdmin && '(Modo Solo Consulta)'}
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <X size={22} />
          </button>
        </div>

        {/* Modal Content */}
        <div style={{ padding: '1.5rem 1.75rem', overflowY: 'auto', flex: 1 }}>
          {!isAdmin && (
            <div style={{
              background: 'rgba(59, 130, 246, 0.15)',
              color: '#60a5fa',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              marginBottom: '1rem',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <Lock size={16} />
              <span>Está consultando la configuración fiscal como <strong>CALCULADOR</strong> (solo lectura). Solo un <strong>ADMINISTRADOR</strong> puede guardar modificaciones.</span>
            </div>
          )}

          {msg && (
            <div style={{
              background: msg.startsWith('Error') ? 'rgba(244,63,94,0.15)' : 'rgba(16,185,129,0.15)',
              color: msg.startsWith('Error') ? '#f43f5e' : 'var(--accent-emerald)',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              marginBottom: '1rem',
              fontWeight: '600'
            }}>
              {msg}
            </div>
          )}

          {/* Formulario de Variables Generales */}
          <div className="form-grid" style={{ marginBottom: '1.5rem' }}>
            <div className="form-group">
              <label>Ejercicio Fiscal (Año)</label>
              <input
                type="number"
                value={ejercicioFiscal}
                disabled={!isAdmin}
                onChange={(e) => setEjercicioFiscal(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>UMA Diaria ($)</label>
              <input
                type="number"
                step="0.01"
                value={umaDiaria}
                disabled={!isAdmin}
                onChange={(e) => setUmaDiaria(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Salario Mínimo General ($)</label>
              <input
                type="number"
                step="0.01"
                value={smgDiario}
                disabled={!isAdmin}
                onChange={(e) => setSmgDiario(e.target.value)}
              />
            </div>
          </div>

          {/* Tabla Editable de ISR Art 96 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <label style={{ color: 'var(--text-primary)', fontSize: '0.95rem' }}>
              Tarifa Mensual del Art. 96 de LISR
            </label>
            {isAdmin && (
              <button onClick={agregarTramo} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
                <Plus size={16} />
                Añadir Tramo
              </button>
            )}
          </div>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Cargando tarifa...</div>
          ) : (
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th style={{ width: '25%' }}>LÍMITE INFERIOR ($)</th>
                    <th style={{ width: '25%' }}>LÍMITE SUPERIOR ($)</th>
                    <th style={{ width: '20%' }}>CUOTA FIJA ($)</th>
                    <th style={{ width: '20%' }}>% S/EXCEDENTE</th>
                    {isAdmin && <th style={{ width: '10%', textAlign: 'center' }}>ACCIONES</th>}
                  </tr>
                </thead>
                <tbody>
                  {tablaIsr.map((row, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={row.limite_inferior}
                          disabled={!isAdmin}
                          onChange={(e) => handleTablaIsrChange(idx, 'limite_inferior', e.target.value)}
                          style={{ width: '100%', padding: '0.4rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={row.limite_superior}
                          disabled={!isAdmin}
                          onChange={(e) => handleTablaIsrChange(idx, 'limite_superior', e.target.value)}
                          style={{ width: '100%', padding: '0.4rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.01"
                          value={row.cuota_fija}
                          disabled={!isAdmin}
                          onChange={(e) => handleTablaIsrChange(idx, 'cuota_fija', e.target.value)}
                          style={{ width: '100%', padding: '0.4rem' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          step="0.0001"
                          value={row.porcentaje}
                          disabled={!isAdmin}
                          onChange={(e) => handleTablaIsrChange(idx, 'porcentaje', e.target.value)}
                          style={{ width: '100%', padding: '0.4rem' }}
                        />
                      </td>
                      {isAdmin && (
                        <td style={{ textAlign: 'center' }}>
                          <button
                            onClick={() => eliminarTramo(idx)}
                            style={{ background: 'none', border: 'none', color: '#f43f5e', cursor: 'pointer' }}
                            title="Eliminar tramo"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div style={{
          padding: '1.25rem 1.75rem',
          borderTop: '1px solid var(--border-color)',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '1rem'
        }}>
          <button onClick={onClose} className="btn btn-secondary">
            {isAdmin ? 'Cancelar' : 'Cerrar'}
          </button>
          {isAdmin && (
            <button onClick={guardarCambios} className="btn btn-primary" disabled={saving}>
              <Save size={18} />
              {saving ? 'Guardando...' : 'Guardar Cambios en BD'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
