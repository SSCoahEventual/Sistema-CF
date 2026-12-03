import React from 'react';
import { Calculator, History, Settings, LogOut, UserCheck, ShieldAlert, Users, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Header({ activeTab, setActiveTab, onOpenConfig, theme, onToggleTheme }) {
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
            aria-label="Calculadora"
            title="Calculadora"
          >
            <Calculator size={18} />
            <span>Calculadora</span>
          </button>
        )}

        {hasPermission('finiquitos:historial:ver') && (
          <button
            className={`nav-tab ${activeTab === 'historial' ? 'active' : ''}`}
            onClick={() => setActiveTab('historial')}
            aria-label="Historial"
            title="Historial"
          >
            <History size={18} />
            <span>Historial</span>
          </button>
        )}

        {hasPermission('usuarios:gestionar') && (
          <button
            className={`nav-tab ${activeTab === 'usuarios' ? 'active' : ''}`}
            onClick={() => setActiveTab('usuarios')}
            title="Gestión de Cuentas y Usuarios"
            aria-label="Usuarios"
          >
            <Users size={18} />
            <span>Usuarios</span>
          </button>
        )}

        {hasPermission('bitacora:ver') && (
          <button
            className={`nav-tab ${activeTab === 'bitacora' ? 'active' : ''}`}
            onClick={() => setActiveTab('bitacora')}
            title="Ver Bitácora de Auditoría y Eventos"
            aria-label="Bitácora"
          >
            <ShieldAlert size={18} />
            <span>Bitácora</span>
          </button>
        )}

        {hasPermission('fiscal:ver') && (
          <button
            className="nav-tab"
            onClick={onOpenConfig}
            aria-label="Parámetros Fiscales"
            title="Parámetros Fiscales"
          >
            <Settings size={18} />
            <span>Parámetros Fiscales</span>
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
            type="button"
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Desactivar modo oscuro' : 'Activar modo oscuro'}
            title={theme === 'dark' ? 'Desactivar modo oscuro' : 'Activar modo oscuro'}
          >
            {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
            <span>Modo oscuro</span>
            <span className="theme-toggle-track" aria-hidden="true">
              <span className="theme-toggle-thumb" />
            </span>
          </button>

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
