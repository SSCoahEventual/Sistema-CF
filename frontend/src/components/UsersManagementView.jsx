import React, { useState, useEffect } from 'react';
import { Users, UserPlus, Edit, Trash2, Shield, Search, CheckCircle, XCircle, Key, Save, AlertCircle, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function UsersManagementView() {
  const { fetchWithAuth, token, user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [catalogoPermisos, setCatalogoPermisos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Estado para Formulario Crear/Editar
  const [showForm, setShowForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  
  const [formData, setFormData] = useState({
    nombre: '',
    correo: '',
    password: '',
    rol: 'CALCULADOR',
    permisos: ['finiquitos:calcular', 'finiquitos:editar', 'finiquitos:historial:ver', 'fiscal:ver'],
    activo: 1
  });

  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    if (!token) return;
    try {
      setLoading(true);
      const res = await fetchWithAuth(`/api/usuarios`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (err) {
      console.error("Error al cargar usuarios:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCatalogoPermisos = async () => {
    if (!token) return;
    try {
      const res = await fetchWithAuth(`/api/permisos/catalogo`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCatalogoPermisos(data);
      }
    } catch (err) {
      console.error("Error al cargar catálogo de permisos:", err);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchCatalogoPermisos();
  }, [token]);

  const resetForm = () => {
    setShowForm(false);
    setEditingUserId(null);
    setFormData({
      nombre: '',
      correo: '',
      password: '',
      rol: 'CALCULADOR',
      permisos: ['finiquitos:calcular', 'finiquitos:editar', 'finiquitos:historial:ver', 'fiscal:ver'],
      activo: 1
    });
    setFormError(null);
    setFormSuccess(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const handleOpenEdit = (u) => {
    setEditingUserId(u.id);
    const defaultPerms = u.rol === 'ADMIN'
      ? catalogoPermisos.map(p => p.clave)
      : ['finiquitos:calcular', 'finiquitos:editar', 'finiquitos:historial:ver', 'fiscal:ver'];
      
    setFormData({
      nombre: u.nombre || '',
      correo: u.correo || '',
      password: '',
      rol: u.rol || 'CALCULADOR',
      permisos: Array.isArray(u.permisos) ? u.permisos : defaultPerms,
      activo: u.activo ?? 1
    });
    setFormError(null);
    setFormSuccess(null);
    setShowForm(true);
  };

  const handleRolChange = (nuevoRol) => {
    const defaultPerms = nuevoRol === 'ADMIN'
      ? catalogoPermisos.map(p => p.clave)
      : ['finiquitos:calcular', 'finiquitos:editar', 'finiquitos:historial:ver', 'fiscal:ver'];

    setFormData(prev => ({
      ...prev,
      rol: nuevoRol,
      permisos: defaultPerms
    }));
  };

  const togglePermiso = (clave) => {
    setFormData(prev => {
      const actual = prev.permisos || [];
      const existe = actual.includes(clave);
      return {
        ...prev,
        permisos: existe ? actual.filter(c => c !== clave) : [...actual, clave]
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);


    try {
      if (editingUserId) {
        const res = await fetchWithAuth(`/api/usuarios/${editingUserId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            nombre: formData.nombre,
            correo: formData.correo,
            password: formData.password || undefined,
            rol: formData.rol,
            permisos: formData.permisos,
            activo: formData.activo
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Error al actualizar usuario');
        
        setFormSuccess('Usuario actualizado correctamente');
        await fetchUsers();
        setTimeout(() => resetForm(), 1000);
      } else {
        if (!formData.password) {
          setFormError('La contraseña es requerida para registrar un nuevo usuario.');
          setSubmitting(false);
          return;
        }

        const res = await fetchWithAuth(`/api/usuarios`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(formData)
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Error al guardar usuario');
        
        setFormSuccess('¡Usuario registrado exitosamente en la Base de Datos!');
        await fetchUsers();
        setTimeout(() => resetForm(), 1000);
      }
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (userToDelete) => {
    if (userToDelete.id === currentUser?.id) {
      alert("No puedes eliminar tu propio usuario en sesión activa.");
      return;
    }

    if (!window.confirm(`¿Estás seguro de eliminar el usuario "${userToDelete.correo}"?`)) {
      return;
    }

    try {
      const res = await fetchWithAuth(`/api/usuarios/${userToDelete.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Error al eliminar usuario');
      
      fetchUsers();
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredUsers = users.filter(u => 
    (u.nombre || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.correo || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Formulario Crear / Editar */}
      {showForm && (
        <div className="card" style={{ animation: 'fadeIn 0.2s ease' }}>
          <div className="card-header">
            <div className="card-title">
              <UserPlus size={22} style={{ color: 'var(--accent-emerald)' }} />
              {editingUserId ? 'Editar Usuario Registrado' : 'Registrar Nuevo Usuario'}
            </div>

            <button onClick={resetForm} className="btn btn-secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>
              <X size={16} /> Cancelar
            </button>
          </div>

          <form onSubmit={handleSave}>
            {formError && (
              <div className="login-error-alert" style={{ marginBottom: '1.25rem' }}>
                <AlertCircle size={18} />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1.25rem', fontSize: '0.9rem', fontWeight: '700' }}>
                {formSuccess}
              </div>
            )}

            <div className="form-grid">
              <div className="form-group">
                <label>Nombre Completo:</label>
                <input
                  type="text"
                  placeholder="Ej. Juan Pérez González"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Correo Electrónico Institucional:</label>
                <input
                  type="email"
                  placeholder="usuario@saludcoahuila.gob.mx"
                  value={formData.correo}
                  onChange={(e) => setFormData({ ...formData, correo: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>
                  Contraseña {editingUserId ? '(Opcional: Dejar en blanco para conservar)' : '*'}:
                </label>
                <input
                  type="password"
                  minLength={12}
                  maxLength={128}
                  placeholder={editingUserId ? "•••••••• (Sin cambios)" : "••••••••"}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required={!editingUserId}
                />
              </div>

              <div className="form-group">
                <label>Rol de Sistema (Perfil Base):</label>
                <select
                  value={formData.rol}
                  onChange={(e) => handleRolChange(e.target.value)}
                >
                  <option value="CALCULADOR">CALCULADOR (Operador)</option>
                  <option value="ADMIN">ADMIN (Administrador Completo)</option>
                </select>
              </div>

              <div className="form-group full-width">
                <label>Estado de Acceso:</label>
                <div style={{ display: 'flex', gap: '2rem', marginTop: '0.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.95rem' }}>
                    <input
                      type="radio"
                      name="activo"
                      value={1}
                      checked={formData.activo === 1}
                      onChange={() => setFormData({ ...formData, activo: 1 })}
                    />
                    <span style={{ color: '#34d399', fontWeight: '700' }}>Activo (Permitir acceso al sistema)</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.95rem' }}>
                    <input
                      type="radio"
                      name="activo"
                      value={0}
                      checked={formData.activo === 0}
                      onChange={() => setFormData({ ...formData, activo: 0 })}
                    />
                    <span style={{ color: '#fb7185', fontWeight: '700' }}>Inactivo (Acceso bloqueado)</span>
                  </label>
                </div>
              </div>

              {/* Matriz Dinámica de Permisos Granulares */}
              <div className="form-group full-width" style={{ marginTop: '1rem', background: 'rgba(255, 255, 255, 0.02)', padding: '1.25rem', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <label style={{ color: 'var(--accent-emerald)', fontWeight: 'bold', fontSize: '1rem' }}>
                    <Shield size={18} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                    Matriz de Permisos Granulares Dinámicos
                  </label>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {formData.rol === 'ADMIN' ? 'El Administrador posee todos los permisos por defecto' : 'Personaliza las casillas concedidas'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '0.85rem' }}>
                  {catalogoPermisos.map(p => {
                    const marcado = (formData.permisos || []).includes(p.clave) || formData.rol === 'ADMIN';
                    return (
                      <label
                        key={p.clave}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          padding: '0.65rem 0.85rem',
                          background: marcado ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-card)',
                          border: marcado ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid var(--border-color)',
                          borderRadius: '8px',
                          cursor: formData.rol === 'ADMIN' ? 'not-allowed' : 'pointer',
                          transition: 'all 0.2s ease'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={marcado}
                          disabled={formData.rol === 'ADMIN'}
                          onChange={() => togglePermiso(p.clave)}
                          style={{ width: '16px', height: '16px', accentColor: 'var(--accent-emerald)' }}
                        />
                        <div>
                          <div style={{ fontWeight: '600', fontSize: '0.85rem', color: marcado ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                            {p.nombre}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                            [{p.modulo}] - {p.clave}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
              <button type="button" onClick={resetForm} className="btn btn-secondary" disabled={submitting}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                <Save size={18} />
                {submitting ? 'Guardando...' : 'Guardar Usuario'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabla Principal de Usuarios */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <Users size={22} style={{ color: 'var(--accent-emerald)' }} />
            Gestión de Usuarios y Cuentas de Acceso
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            <div className="form-group" style={{ width: '280px', marginBottom: 0 }}>
              <input
                type="text"
                placeholder="Buscar por Nombre o Correo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ padding: '0.5rem 0.85rem', fontSize: '0.85rem' }}
              />
            </div>

            <button onClick={fetchUsers} className="btn btn-secondary" style={{ padding: '0.5rem 0.85rem', fontSize: '0.85rem' }} title="Refrescar lista">
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
              Refrescar
            </button>

            {!showForm && (
              <button onClick={handleOpenCreate} className="btn btn-primary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                <UserPlus size={16} />
                Nuevo Usuario
              </button>
            )}
          </div>
        </div>

        {loading && users.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <RefreshCw size={28} className="spin" style={{ marginBottom: '0.5rem' }} />
            <p>Cargando lista de usuarios...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <AlertCircle size={36} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
            <p>No se encontraron usuarios registrados.</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>NOMBRE COMPLETO</th>
                  <th>CORREO ELECTRÓNICO (USUARIO)</th>
                  <th>ROL DE SISTEMA</th>
                  <th>ESTADO</th>
                  <th style={{ textAlign: 'center' }}>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map(u => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 'bold', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                      #{u.id}
                    </td>
                    <td style={{ fontWeight: '700', color: 'var(--text-primary)' }}>
                      {u.nombre || 'Sin nombre'}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.9rem' }}>
                      {u.correo}
                    </td>
                    <td>
                      <span className={`badge ${u.rol === 'ADMIN' ? 'badge-success' : ''}`} style={{
                        background: u.rol === 'ADMIN' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                        color: u.rol === 'ADMIN' ? '#34d399' : '#60a5fa',
                        border: u.rol === 'ADMIN' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(59, 130, 246, 0.3)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}>
                        <Shield size={12} />
                        {u.rol}
                      </span>
                    </td>
                    <td>
                      {u.activo === 1 ? (
                        <span style={{ color: '#34d399', fontWeight: '700', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle size={14} /> Activo
                        </span>
                      ) : (
                        <span style={{ color: '#fb7185', fontWeight: '700', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <XCircle size={14} /> Inactivo
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
                        <button
                          onClick={() => handleOpenEdit(u)}
                          className="btn btn-secondary"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', color: '#60a5fa', borderColor: 'rgba(96, 165, 250, 0.3)' }}
                          title="Editar usuario o restablecer contraseña"
                        >
                          <Edit size={14} />
                          Editar
                        </button>

                        <button
                          onClick={() => handleDelete(u)}
                          className="btn"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', background: 'rgba(244, 63, 94, 0.15)', color: '#f43f5e', border: '1px solid rgba(244, 63, 94, 0.3)' }}
                          title="Eliminar usuario"
                          disabled={u.id === currentUser?.id}
                        >
                          <Trash2 size={14} />
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
