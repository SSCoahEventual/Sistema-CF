import React, { useState, useEffect } from 'react';
import { ShieldAlert, RefreshCw, Filter, Clock, User, Activity, Globe, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuditLogsView() {
  const { fetchWithAuth, token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterModulo, setFilterModulo] = useState('TODOS');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchLogs = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetchWithAuth(`/api/logs/auditoria?limit=150`, {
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
    fetchLogs();
  }, [token]);

  const filteredLogs = logs.filter(log => {
    const matchesModulo = filterModulo === 'TODOS' || log.modulo === filterModulo;
    const matchesSearch = (log.usuario_correo || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (log.accion || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (log.detalles || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchesModulo && matchesSearch;
  });

  const getActionBadgeStyle = (accion) => {
    if (accion.includes('EXITOSO') || accion.includes('REALIZADO') || accion.includes('CREADO')) {
      return { background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)' };
    }
    if (accion.includes('FALLIDO') || accion.includes('ELIMINADO') || accion.includes('BLOQUEADO')) {
      return { background: 'rgba(225, 29, 72, 0.15)', color: '#fb7185', border: '1px solid rgba(225, 29, 72, 0.3)' };
    }
    if (accion.includes('ACTUALIZADA') || accion.includes('ACTUALIZADO')) {
      return { background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', border: '1px solid rgba(245, 158, 11, 0.3)' };
    }
    return { background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', border: '1px solid rgba(59, 130, 246, 0.3)' };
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
    <div className="card">
      
      {/* Header de la Tarjeta */}
      <div className="card-header">
        <div className="card-title">
          <ShieldAlert size={22} style={{ color: 'var(--accent-emerald)' }} />
          Bitácora de Auditoría y Registro de Eventos de Seguridad
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div className="form-group" style={{ width: '280px', marginBottom: 0 }}>
            <input
              type="text"
              placeholder="Buscar en auditoría..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
            />
          </div>

          <button onClick={fetchLogs} className="btn btn-secondary" style={{ padding: '0.5rem 0.85rem', fontSize: '0.85rem' }} title="Actualizar registros">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
            Refrescar Bitácora
          </button>
        </div>
      </div>

      {/* Barra de Filtros por Módulo */}
      <div className="audit-module-filters" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', background: 'var(--bg-main)', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: '700' }}>
          <Filter size={16} />
          <span>Móduos Registrados:</span>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {['TODOS', 'AUTH', 'CALCULADORA', 'USUARIOS', 'CONFIGURACION', 'HISTORIAL'].map(m => (
            <button
              key={m}
              onClick={() => setFilterModulo(m)}
              style={{
                background: filterModulo === m ? 'var(--accent-emerald)' : 'transparent',
                color: filterModulo === m ? '#ffffff' : 'var(--text-secondary)',
                border: 'none',
                padding: '0.35rem 0.75rem',
                borderRadius: '6px',
                fontSize: '0.78rem',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {m}
            </button>
          ))}
        </div>

        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: '600' }}>
          Registros mostrados: <strong style={{ color: 'var(--accent-emerald)' }}>{filteredLogs.length}</strong>
        </span>
      </div>

      {/* Tabla de Datos de Auditoría */}
      {loading && logs.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <RefreshCw size={28} className="spin" style={{ marginBottom: '0.5rem' }} />
          <p>Cargando registros de auditoría...</p>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <p>No se encontraron registros de auditoría para los criterios seleccionados.</p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th><Clock size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> FECHA Y HORA</th>
                <th><User size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> USUARIO EN SESIÓN</th>
                <th><Activity size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> ACCIÓN REGISTRADA</th>
                <th>MÓDULO</th>
                <th>DETALLES DE LA OPERACIÓN</th>
                <th><Globe size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} /> IP ORIGEN</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map(log => (
                <tr key={log.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                    {formatFecha(log.creado_en)}
                  </td>
                  <td style={{ fontWeight: '700', color: 'var(--text-primary)' }}>
                    {log.usuario_correo || 'Sistema'}
                  </td>
                  <td>
                    <span className="badge" style={getActionBadgeStyle(log.accion)}>
                      {log.accion}
                    </span>
                  </td>
                  <td>
                    <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', background: 'var(--bg-main)', padding: '3px 7px', borderRadius: '4px' }}>
                      {log.modulo}
                    </span>
                  </td>
                  <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {log.detalles || '-'}
                  </td>
                  <td>
                    <code style={{ fontSize: '0.8rem', background: 'var(--bg-main)', padding: '2px 6px', borderRadius: '4px', color: 'var(--text-muted)' }}>
                      {log.ip_origen || '127.0.0.1'}
                    </code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

    </div>
  );
}
