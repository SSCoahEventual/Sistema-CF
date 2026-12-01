import React from 'react';
import { Calculator, History, Settings, LogOut, UserCheck, ShieldAlert, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header({ activeTab, setActiveTab, onOpenConfig }) {
  const { user, logout, hasPermission } = useAuth();

  return (
    <header className="app-header no-print">
      <div className="brand-badge">
        <div className="brand-logo" aria-label="Secretaría de Salud">
          <span aria-hidden="true">SS</span>
        </div>
        <div>
          <div className="brand-title">Sistema de Finiquitos</div>
          <div className="brand-subtitle">Servicios de Salud de Coahuila</div>
        </div>
      </div>

      <nav className="nav-tabs">
        {hasPermission('finiquitos:calcular') && (
          <button
            className={`nav-tab ${activeTab === 'calculadora' ? 'active' : ''}`}
            onClick={() => setActiveTab('calculadora')}
          >
            <Calculator size={18} />
            Calculadora
          </button>
        )}

        {hasPermission('finiquitos:historial:ver') && (
          <button
            className={`nav-tab ${activeTab === 'historial' ? 'active' : ''}`}
            onClick={() => setActiveTab('historial')}
          >
            <History size={18} />
            Historial
          </button>
        )}

        {hasPermission('usuarios:gestionar') && (
          <button
            className={`nav-tab ${activeTab === 'usuarios' ? 'active' : ''}`}
            onClick={() => setActiveTab('usuarios')}
            title="Gestión de Cuentas y Usuarios"
          >
            <Users size={18} />
            Usuarios
          </button>
        )}

        {hasPermission('bitacora:ver') && (
          <button
            className={`nav-tab ${activeTab === 'bitacora' ? 'active' : ''}`}
            onClick={() => setActiveTab('bitacora')}
            title="Ver Bitácora de Auditoría y Eventos"
          >
            <ShieldAlert size={18} />
            Bitácora
          </button>
        )}

        {hasPermission('fiscal:ver') && (
          <button
            className="nav-tab"
            onClick={onOpenConfig}
          >
            <Settings size={18} />
            Parámetros Fiscales
          </button>
        )}
      </nav>

      {/* Insignia de Usuario Autenticado y Cierre de Sesion */}
      {user && (
        <div className="user-profile-badge">
          <div className="user-avatar">
            <UserCheck size={16} />
          </div>
          <div className="user-info">
            <span className="user-name">{user.nombre || user.correo}</span>
            <span className="user-role-tag">{user.rol || 'CALCULADOR'}</span>
          </div>

          <button
            onClick={logout}
            className="btn-logout"
            title="Cerrar Sesión"
          >
            <LogOut size={16} />
          </button>
        </div>
      )}
    </header>
  );
}
