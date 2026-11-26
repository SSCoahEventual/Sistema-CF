import React, { useState, useEffect } from 'react';
import { X, ShieldAlert, RefreshCw, Filter, Clock, User, Activity, Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuditLogsModal({ isOpen, onClose }) {
  const { fetchWithAuth, token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterModulo, setFilterModulo] = useState('TODOS');

  const fetchLogs = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetchWithAuth(`/api/logs/auditoria?limit=100`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
      }
    } catch (err) {
      console.error("Error al cargar bitácora de auditoría:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredLogs = logs.filter(log => {
    if (filterModulo === 'TODOS') return true;
    return log.modulo === filterModulo;
  });

  const getActionBadgeClass = (accion) => {
    if (accion.includes('EXITOSO') || accion.includes('REALIZADO')) return 'badge-audit-success';
    if (accion.includes('FALLIDO') || accion.includes('ELIMINADO')) return 'badge-audit-danger';
    if (accion.includes('ACTUALIZADA')) return 'badge-audit-warning';
    return 'badge-audit-info';
  };

  const formatFecha = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-container audit-modal-container">
        
        {/* Header Modal */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', padding: '6px', borderRadius: '8px' }}>
              <ShieldAlert size={20} />
            </div>
            <div>
              <h3 className="modal-title">Bitácora de Auditoría y Seguridad</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Registro cronológico de operaciones e ingresos al sistema</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <button onClick={fetchLogs} className="btn btn-secondary" title="Actualizar" disabled={loading}>
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>

            <button onClick={onClose} className="modal-close-btn">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Filtros Bar */}
        <div className="audit-filters-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: '600' }}>
            <Filter size={16} />
            <span>Filtrar por Módulo:</span>
          </div>

          <div className="audit-tabs-group">
            {['TODOS', 'AUTH', 'CALCULADORA', 'CONFIGURACION', 'HISTORIAL'].map(m => (
              <button
                key={m}
                className={`audit-tab-btn ${filterModulo === m ? 'active' : ''}`}
                onClick={() => setFilterModulo(m)}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Tabla de Registros */}
        <div className="modal-body audit-table-wrapper">
          {loading && logs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              <RefreshCw size={28} className="spin" style={{ marginBottom: '0.5rem' }} />
              <p>Cargando registros de auditoría...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
              <p>No se encontraron registros de auditoría para este módulo.</p>
            </div>
          ) : (
            <table className="audit-table">
              <thead>
                <tr>
                  <th><Clock size={14} /> FECHA / HORA</th>
                  <th><User size={14} /> USUARIO / RFC</th>
                  <th><Activity size={14} /> ACCIÓN</th>
                  <th>MÓDULO</th>
                  <th>DETALLES DE OPERACIÓN</th>
                  <th><Globe size={14} /> IP ORIGEN</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map(log => (
                  <tr key={log.id}>
                    <td className="audit-time">{formatFecha(log.creado_en)}</td>
                    <td className="audit-user">{log.usuario_correo || 'N/A'}</td>
                    <td>
                      <span className={`badge-audit ${getActionBadgeClass(log.accion)}`}>
                        {log.accion}
                      </span>
                    </td>
                    <td><span className="badge-audit-mod">{log.modulo}</span></td>
                    <td className="audit-details">{log.detalles || '-'}</td>
                    <td className="audit-ip"><code>{log.ip_origen || '127.0.0.1'}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Mostrando {filteredLogs.length} registros recientes
          </span>
          <button onClick={onClose} className="btn btn-secondary">
            Cerrar Bitácora
          </button>
        </div>

      </div>
    </div>
  );
}
