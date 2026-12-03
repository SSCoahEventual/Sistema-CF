import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import CalculatorForm from './components/CalculatorForm';
import HistoryTable from './components/HistoryTable';
import UsersManagementView from './components/UsersManagementView';
import AuditLogsView from './components/AuditLogsView';
import FiscalConfigModal from './components/FiscalConfigModal';
import LoginPage from './components/LoginPage';
import { AuthProvider, useAuth } from './context/AuthContext';

function MainAppContent() {
  const { user, loading, hasPermission } = useAuth();
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('finiquitos-theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });
  const [activeTab, setActiveTab] = useState('calculadora');
  const [configOpen, setConfigOpen] = useState(false);
  const [historyTrigger, setHistoryTrigger] = useState(0);
  const [editingFiniquitoId, setEditingFiniquitoId] = useState(null);

  useEffect(() => {
    if (!user) {
      setEditingFiniquitoId(null);
      setConfigOpen(false);
      return;
    }
    const allowed = {
      calculadora: hasPermission('finiquitos:calcular') || (editingFiniquitoId && hasPermission('finiquitos:editar')),
      historial: hasPermission('finiquitos:historial:ver'),
      usuarios: hasPermission('usuarios:gestionar'),
      bitacora: hasPermission('bitacora:ver'),
    };
    if (!allowed[activeTab]) setActiveTab(Object.keys(allowed).find(key => allowed[key]) || 'sin-acceso');
  }, [user, activeTab, editingFiniquitoId]);

  const handleEditFiniquito = (id) => {
    setEditingFiniquitoId(id);
    setActiveTab('calculadora');
  };

  const handleCancelEdit = () => {
    setEditingFiniquitoId(null);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem('finiquitos-theme', theme);
    } catch {
      // The selected theme remains available for the current app session.
    }
  }, [theme]);

  if (loading) {
    return (
      <div className="login-loading-screen">
        <div className="login-spinner large"></div>
        <p>Cargando Sistema de Finiquitos...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="app-container" data-theme={theme}>
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenConfig={() => setConfigOpen(true)}
        theme={theme}
        onToggleTheme={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
      />

      <main className="app-content">
        {activeTab === 'calculadora' && (hasPermission('finiquitos:calcular') || (editingFiniquitoId && hasPermission('finiquitos:editar'))) && (
          <CalculatorForm
            editingFiniquitoId={editingFiniquitoId}
            onCancelEdit={handleCancelEdit}
            onSaveSuccess={() => {
              setHistoryTrigger(prev => prev + 1);
            }}
          />
        )}

        {activeTab === 'historial' && hasPermission('finiquitos:historial:ver') && (
          <HistoryTable
            key={historyTrigger}
            onEditFiniquito={handleEditFiniquito}
          />
        )}

        {activeTab === 'usuarios' && hasPermission('usuarios:gestionar') && <UsersManagementView />}
        {activeTab === 'bitacora' && hasPermission('bitacora:ver') && <AuditLogsView />}
        {activeTab === 'sin-acceso' && <p>No tienes módulos habilitados. Contacta al administrador.</p>}
      </main>

      <FiscalConfigModal
        isOpen={configOpen}
        onClose={() => setConfigOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}
