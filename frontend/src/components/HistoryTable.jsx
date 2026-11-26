import React, { useState, useEffect, useRef } from 'react';
import { Search, Eye, Trash2, FileText, Printer, AlertCircle, Edit } from 'lucide-react';
import ReceiptPrintView from './ReceiptPrintView';
import { useAuth } from '../context/AuthContext';

export default function HistoryTable({ onEditFiniquito }) {
  const { fetchWithAuth, user, hasPermission } = useAuth();
  const [finiquitos, setFiniquitos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 50;
  const requestSequence = useRef(0);
  const [filterText, setFilterText] = useState('');
  const [selectedFiniquito, setSelectedFiniquito] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const cargarHistorial = async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError('');
    try {
      const res = await fetchWithAuth(`/api/finiquitos?limit=${pageSize}&offset=${page * pageSize}&q=${encodeURIComponent(filterText)}`);
      if (!res.ok) throw new Error("No se pudo completar la operación");
      if (res.ok) {
        const data = await res.json();
        if (sequence === requestSequence.current) setFiniquitos(data);
      }
    } catch (e) {
      if (sequence === requestSequence.current) setError(e.message || "Error de conexión");
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(cargarHistorial, 250);
    return () => { clearTimeout(timer); requestSequence.current++; };
  }, [page, filterText]);

  const verDetalle = async (id) => {
    try {
      const res = await fetchWithAuth(`/api/finiquitos/${id}`);
      if (!res.ok) throw new Error("No se pudo completar la operación");
      if (res.ok) {
        const data = await res.json();
        const p = data.parametros_calculo;

        let calculoDataPayload;
        if (data.calculo) {
          calculoDataPayload = { folio: data.folio, calculo: data.calculo };
        } else {
          // Legacy documents retain stored monetary values; never apply current taxes.
          const inicio = new Date(`${data.fecha_ingreso}T12:00:00`);
          const baja = new Date(`${data.fecha_baja}T12:00:00`);
          let meses = (baja.getFullYear() - inicio.getFullYear()) * 12 + baja.getMonth() - inicio.getMonth();
          if (baja.getDate() < inicio.getDate()) meses--;
          calculoDataPayload = {
            folio: data.folio,
            legacy: true,
            calculo: {
              totales: Object.fromEntries(['subtotal_percepciones', 'subtotal_exento', 'subtotal_gravado',
                'total_isr_retencion', 'total_descuentos', 'neto_pagar', 'neto_letras'].map(k => [k, data[k]])),
              sueldos: { sueldo_diario: data.sueldo_diario, ingreso_bruto_mensual: data.ingreso_bruto_mensual,
                salario_diario_integrado: data.salario_diario_integrado },
              antiguedad: { anios: Math.floor(meses / 12), meses: meses % 12 },
              detalles: data.detalles.map(d => ({ concepto: d.concepto, bruto: d.importe_bruto,
                exento: d.importe_exento, gravado: d.importe_gravado, tipo: d.tipo }))
            }
          };
        }

        const formDataPayload = {
          nombre_completo: p?.nombre_completo || data.empleado?.nombre_completo || 'N/A',
          rfc: p?.rfc || data.empleado?.rfc || 'N/A',
          curp: p?.curp || data.empleado?.curp || 'N/A',
          organismo: p?.organismo || data.empleado?.organismo || 'SERVICIOS DE SALUD DE COAHUILA',
          centro_trabajo: p?.centro_trabajo || data.empleado?.centro_trabajo || 'OFICINA CENTRAL',
          clave_plaza: p?.clave_plaza || data.empleado?.clave_plaza || '',
          puesto: p?.puesto || data.empleado?.puesto || '',
          tipo_trabajador: p?.tipo_trabajador || data.empleado?.tipo_trabajador || 'EVENTUAL',
          fecha_ingreso: p?.fecha_ingreso || data.fecha_ingreso,
          fecha_baja: p?.fecha_baja || data.fecha_baja,
          aplica_indemnizacion: p?.aplica_indemnizacion !== undefined ? p.aplica_indemnizacion : Boolean(data.aplica_indemnizacion),
          dias_indemnizacion: p?.dias_indemnizacion !== undefined ? p.dias_indemnizacion : (data.dias_indemnizacion ?? 30),
          dias_vacaciones_disfrutados: p?.dias_vacaciones_disfrutados || 0,
          dias_vacaciones_periodo_anterior: p?.dias_vacaciones_periodo_anterior || 0
        };

        setSelectedFiniquito({ calculoData: calculoDataPayload, formData: formDataPayload });
        setModalOpen(true);
      }
    } catch (e) {
      setError(e.message || "Error de conexión");
    }
  };

  const eliminarRegistro = async (id) => {
    if (!window.confirm('¿Estás seguro de eliminar este registro del historial?')) return;

    try {
      const res = await fetchWithAuth(`/api/finiquitos/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error("No se pudo completar la operación");
      if (res.ok) {
        cargarHistorial();
      }
    } catch (e) {
      setError(e.message || "Error de conexión");
    }
  };

  const filtrados = finiquitos;

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">
          <FileText size={22} style={{ color: 'var(--accent-emerald)' }} />
          Historial de Finiquitos Generados
        </div>

        <div style={{ display: 'flex', gap: '1rem', width: '350px' }}>
          <div className="form-group" style={{ width: '100%', marginBottom: 0 }}>
            <input
              type="text"
              placeholder="Buscar por Nombre, RFC o Folio..."
              value={filterText}
              onChange={(e) => { setFilterText(e.target.value); setPage(0); }}
            />
          </div>
        </div>
      </div>

      {error && <p role="alert" style={{ color: "#f43f5e" }}>{error}</p>}
      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Cargando registro histórico...
        </div>
      ) : filtrados.length === 0 ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          <AlertCircle size={36} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
          <p>No se encontraron finiquitos registrados.</p>
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>FOLIO</th>
                <th>FECHA BAJA</th>
                <th>EMPLEADO</th>
                <th>R.F.C.</th>
                <th>NETO A PAGAR</th>
                <th>ESTADO</th>
                <th>ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(f => (
                <tr key={f.id}>
                  <td style={{ fontWeight: 'bold', color: 'var(--accent-emerald)', fontFamily: 'monospace' }}>
                    {f.folio}
                  </td>
                  <td>{f.fecha_baja}</td>
                  <td style={{ fontWeight: '600' }}>{f.empleado_nombre}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>{f.rfc}</td>
                  <td style={{ fontWeight: '800', color: 'var(--text-primary)' }}>
                    ${f.neto_pagar.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
                  </td>
                  <td>
                    <span className="badge badge-success">{f.estado}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        onClick={() => verDetalle(f.id)}
                        className="btn btn-secondary"
                        style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem' }}
                        title="Ver Recibo Oficial"
                      >
                        <Eye size={14} />
                        Ver / Imprimir
                      </button>

                      {hasPermission('finiquitos:editar') && (
                        <button
                          onClick={() => onEditFiniquito && onEditFiniquito(f.id)}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', borderColor: 'rgba(59, 130, 246, 0.3)' }}
                          title="Re-editar Finiquito"
                        >
                          <Edit size={14} />
                          Editar
                        </button>
                      )}

                      {hasPermission('finiquitos:historial:eliminar') && (
                        <button
                          onClick={() => eliminarRegistro(f.id)}
                          className="btn"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: 'rgba(244, 63, 94, 0.15)', color: '#f43f5e' }}
                          title="Eliminar Finiquito"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="no-print" style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
        <button className="btn btn-secondary" disabled={page === 0 || loading} onClick={() => setPage(p => p - 1)}>Anterior</button>
        <span>Página {page + 1}</span>
        <button className="btn btn-secondary" disabled={finiquitos.length < pageSize || loading} onClick={() => setPage(p => p + 1)}>Siguiente</button>
      </div>
      {/* Modal para ver Recibo Imprimible */}
      {modalOpen && selectedFiniquito && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.75)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justify: 'center',
          zIndex: 1000,
          padding: '2rem'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            maxWidth: '900px',
            width: '100%',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '1.5rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }} className="no-print">
              <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>Detalle de Recibo de Finiquito</h3>
              <button onClick={() => setModalOpen(false)} className="btn btn-secondary">Cerrar</button>
            </div>

            <ReceiptPrintView
              calculoData={selectedFiniquito.calculoData}
              formData={selectedFiniquito.formData}
            />
          </div>
        </div>
      )}
    </div>
  );
}
