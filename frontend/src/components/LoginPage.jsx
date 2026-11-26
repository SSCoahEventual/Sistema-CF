import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

export default function LoginPage() {
  const { login } = useAuth();
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!correo || !password) {
      setError("Por favor completa todos los campos.");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await login(correo, password);
    } catch (err) {
      setError(err.message || "Credenciales incorrectas");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      {/* Elementos Decorativos de Fondo (Efecto Gradiente Dinámico) */}
      <div className="login-bg-glow glow-1"></div>
      <div className="login-bg-glow glow-2"></div>

      <div className="login-glass-card">
        {/* Encabezado con Logos Oficiales */}
        <div className="login-header">
          <div className="login-logos">
            <img
              src="./images/logo_coah.png"
              alt="Gobierno de Coahuila"
              className="login-logo-coah"
            />
            <img
              src="./images/logo_ss.jpg"
              alt="Secretaría de Salud"
              className="login-logo-ss"
            />
          </div>

          <div className="login-title-box">
            <div className="login-badge-sys">
              <ShieldCheck size={14} />
              <span>Acceso Restringido</span>
            </div>
            <h1 className="login-main-title">
              Sistema de Calculo de Finiquitos
            </h1>
            <p className="login-sub-title">
              Servicios de Salud de Coahuila de Zaragoza
            </p>
          </div>
        </div>

        {/* Formulario de Login */}
        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error-alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="login-field-group">
            <label className="login-label">
              CORREO ELECTRÓNICO INSTITUCIONAL
            </label>
            <div className="login-input-wrapper">
              <Mail className="login-icon" size={18} />
              <input
                type="email"
                className="login-input"
                placeholder="ejemplo@saludcoahuila.gob.mx"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="login-field-group">
            <label className="login-label">CONTRASEÑA</label>
            <div className="login-input-wrapper">
              <Lock className="login-icon" size={18} />
              <input
                type={showPassword ? "text" : "password"}
                className="login-input"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                className="login-eye-btn"
                onClick={() => setShowPassword(!showPassword)}
                title={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="login-btn-primary"
            disabled={loading}
          >
            {loading ? (
              <div className="login-spinner"></div>
            ) : (
              <>
                <LogIn size={18} />
                <span>Iniciar Sesión</span>
              </>
            )}
          </button>
        </form>

        {/* Pie de Pagina Login */}
        <div className="login-footer">
          <span>
            Dirección General de Administración &bull; Recursos Humanos 2026
          </span>
        </div>
      </div>
    </div>
  );
}
