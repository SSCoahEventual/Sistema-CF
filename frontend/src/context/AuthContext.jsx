import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('finiquitos_auth_token') || null);
  const [loading, setLoading] = useState(true);

  // Validar token almacenado al iniciar
  useEffect(() => {
    async function validateStoredToken() {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (res.ok) {
          const userData = await res.json();
          setUser(userData);
        } else {
          // Token invalido o expirado
          logout();
        }
      } catch (err) {
        console.error("Error al validar sesión:", err);
      } finally {
        setLoading(false);
      }
    }

    validateStoredToken();
  }, [token]);

  const login = async (correo, password) => {
    const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ correo, password })
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.detail || 'Error al iniciar sesión');
    }

    localStorage.setItem('finiquitos_auth_token', data.access_token);
    setToken(data.access_token);
    setUser(data.usuario);
    return data.usuario;
  };

  const logout = () => {
    localStorage.removeItem('finiquitos_auth_token');
    setToken(null);
    setUser(null);
  };

  const fetchWithAuth = async (url, options = {}) => {
    const headers = {
      ...(options.headers || {}),
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
    const res = await fetch(`${API_BASE_URL.replace(/\/$/, '')}${url}`, { ...options, headers });
    if (res.status === 401) {
      logout();
    }
    if (!res.ok) {
      const data = await res.clone().json().catch(() => ({}));
      const detail = Array.isArray(data.detail)
        ? data.detail.map(item => `${(item.loc || []).slice(1).join('.')}: ${item.msg}`).join('; ')
        : data.detail;
      throw new Error(detail || `No se pudo completar la solicitud (${res.status})`);
    }
    return res;
  };

  const hasPermission = (permissionCode) => {
    if (!user) return false;
    if (user.rol === 'ADMIN') return true;
    if (Array.isArray(user.permisos)) {
      return user.permisos.includes(permissionCode);
    }
    const defaults = {
      'AUDITOR': ['finiquitos:historial:ver', 'bitacora:ver', 'fiscal:ver'],
      'CALCULADOR': ['finiquitos:calcular', 'finiquitos:editar', 'finiquitos:historial:ver', 'fiscal:ver']
    };
    return (defaults[user.rol] || []).includes(permissionCode);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, fetchWithAuth, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe ser utilizado dentro de un AuthProvider");
  }
  return context;
}
