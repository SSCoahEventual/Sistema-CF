import React, { useState, useEffect } from 'react';
import { X, Users, UserPlus, Edit, Trash2, Shield, Search, CheckCircle, XCircle, Key, Save, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function UsersManagementModal({ isOpen, onClose }) {
  const { fetchWithAuth, token, user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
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
    activo: 1
  });

  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);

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

  useEffect(() => {
    if (isOpen) {
      fetchUsers();
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setShowForm(false);
    setEditingUserId(null);
    setFormData({
      nombre: '',
      correo: '',
      password: '',
      rol: 'CALCULADOR',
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
    setFormData({
      nombre: u.nombre || '',
      correo: u.correo || '',
      password: '', // Dejar en blanco si no se va a cambiar
      rol: u.rol || 'CALCULADOR',
      activo: u.activo ?? 1
    });
    setFormError(null);
    setFormSuccess(null);
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);


    try {
      if (editingUserId) {
        // Editar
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
            activo: formData.activo
          })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Error al actualizar usuario');
        
        setFormSuccess('Usuario actualizado correctamente');
        fetchUsers();
        setTimeout(() => resetForm(), 1200);
      } else {
        // Crear
        if (!formData.password) {
          setFormError('La contraseña es requerida para un nuevo usuario');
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
        if (!res.ok) throw new Error(data.detail || 'Error al crear usuario');
        
        setFormSuccess('Usuario creado exitosamente');
        fetchUsers();
        setTimeout(() => resetForm(), 1200);
      }
    } catch (err) {
      setFormError(err.message);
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

  if (!isOpen) return null;

  const filteredUsers = users.filter(u => 
    (u.nombre || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.correo || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="modal-backdrop">
      <div className="modal-container users-modal-container">
        
        {/* Header Modal */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '6px', borderRadius: '8px' }}>
              <Users size={20} />
            </div>
            <div>
              <h3 className="modal-title">Gestión de Usuarios y Permisos</h3>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Administración de cuentas con acceso al sistema</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            {!showForm && (
              <button onClick={handleOpenCreate} className="btn btn-primary btn-sm">
                <UserPlus size={16} />
                Nuevo Usuario
              </button>
            )}

            <button onClick={onClose} className="modal-close-btn">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Formulario Crear / Editar */}
        {showForm ? (
          <div className="modal-body">
            <form onSubmit={handleSave} className="users-form-card">
              <h4 style={{ color: 'var(--text-primary)', margin: '0 0 1rem 0', fontWeight: '800' }}>
                {editingUserId ? 'Editar Usuario' : 'Crear Nuevo Usuario'}
              </h4>

              {formError && (
                <div className="login-error-alert" style={{ marginBottom: '1rem' }}>
                  <AlertCircle size={18} />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.3)', padding: '10px', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem', fontWeight: '700' }}>
                  {formSuccess}
                </div>
              )}

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Nombre Completo:</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. Juan Pérez González"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Correo Electrónico Institucional:</label>
                  <input
                    type="email"
                    className="form-control"
                    placeholder="ejemplo@saludcoahuila.gob.mx"
                    value={formData.correo}
                    onChange={(e) => setFormData({ ...formData, correo: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Contraseña {editingUserId ? '(Dejar en blanco para conservar actual)' : '*'}:
                  </label>
                  <input
                    type="password"
                  minLength={12}
                  maxLength={128}
                    className="form-control"
                    placeholder={editingUserId ? "•••••••• (Sin cambios)" : "••••••••"}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required={!editingUserId}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Rol de Acceso:</label>
                  <select
                    className="form-control"
                    value={formData.rol}
                    onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
                  >
                    <option value="CALCULADOR">CALCULADOR (Operador)</option>
                    <option value="ADMIN">ADMIN (Administrador Completo)</option>
                  </select>
                </div>

                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Estado de la Cuenta:</label>
                  <div style={{ display: 'flex', gap: '1.5rem', marginTop: '4px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.85rem' }}>
                      <input
                        type="radio"
                        name="activo"
                        value={1}
                        checked={formData.activo === 1}
                        onChange={() => setFormData({ ...formData, activo: 1 })}
                      />
                      <span style={{ color: '#34d399', fontWeight: '700' }}>Activo (Permitir acceso)</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '0.85rem' }}>
                      <input
                        type="radio"
                        name="activo"
                        value={0}
                        checked={formData.activo === 0}
                        onChange={() => setFormData({ ...formData, activo: 0 })}
                      />
                      <span style={{ color: '#fb7185', fontWeight: '700' }}>Inactivo (Bloquear acceso)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1.25rem' }}>
                <button type="button" onClick={resetForm} className="btn btn-secondary">
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  <Save size={16} />
                  Guardar Usuario
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Vista de Tabla de Usuarios */
          <>
            <div className="audit-filters-bar">
              <div className="search-box" style={{ width: '300px' }}>
                <Search size={16} className="search-icon" />
                <input
                  type="text"
                  placeholder="Buscar por nombre o correo..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="search-input"
                />
              </div>

              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Total: {filteredUsers.length} usuarios registrados
              </span>
            </div>

            <div className="modal-body audit-table-wrapper">
              {loading && users.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
                  <p>Cargando lista de usuarios...</p>
                </div>
              ) : (
                <table className="audit-table">
                  <thead>
                    <tr>
                      <th>NOMBRE</th>
                      <th>CORREO ELECTRÓNICO</th>
                      <th>ROL</th>
                      <th>ESTADO</th>
                      <th style={{ textAlign: 'right' }}>ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(u => (
                      <tr key={u.id}>
                        <td className="audit-user">{u.nombre || 'N/A'}</td>
                        <td><code>{u.correo}</code></td>
                        <td>
                          <span className={`badge-role ${u.rol === 'ADMIN' ? 'badge-role-admin' : 'badge-role-calc'}`}>
                            <Shield size={12} style={{ marginRight: '4px' }} />
                            {u.rol}
                          </span>
                        </td>
                        <td>
                          {u.activo === 1 ? (
                            <span className="user-status-active">
                              <CheckCircle size={13} /> Activo
                            </span>
                          ) : (
                            <span className="user-status-inactive">
                              <XCircle size={13} /> Inactivo
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                            <button
                              onClick={() => handleOpenEdit(u)}
                              className="btn-icon btn-icon-edit"
                              title="Editar usuario / Restablecer contraseña"
                            >
                              <Edit size={16} />
                            </button>

                            <button
                              onClick={() => handleDelete(u)}
                              className="btn-icon btn-icon-delete"
                              title="Eliminar usuario"
                              disabled={u.id === currentUser?.id}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        <div className="modal-footer">
          <button onClick={onClose} className="btn btn-secondary">
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
}
