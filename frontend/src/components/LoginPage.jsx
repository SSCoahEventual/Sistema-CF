import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import LegalDocumentsModal from "./LegalDocumentsModal";

export default function LoginPage() {
  const { login } = useAuth();
  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [legalModalTab, setLegalModalTab] = useState("privacy");
  const [legalModalOpen, setLegalModalOpen] = useState(false);

  const openLegalModal = (tab) => {
    setLegalModalTab(tab);
    setLegalModalOpen(true);
  };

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
    <main className="login-wrapper">
      <section className="login-brand-panel" aria-label="Información institucional">
        <div className="login-coah-logo-container">
          <img
            src="./images/logo_coah.png"
            alt="Coahuila — Pa' delante"
            className="login-logo-coah"
          />
        </div>
        <span className="login-mobile-health-label">Secretaría de Salud</span>
        <img
          src="./images/logo_ss.jpg"
          alt="Secretaría de Salud"
          className="login-mobile-logo-ss"
        />

        <div className="login-brand-copy">
          <h1 className="login-main-title">
            <span>Sistema de cálculo de</span>
            <span>finiquitos</span>
          </h1>
          <p className="login-sub-title">
            Servicios de Salud de Coahuila de Zaragoza
          </p>
        </div>

        <footer className="login-brand-footer">
          Gobierno del Estado de Coahuila
        </footer>
      </section>

      <section className="login-content-panel">
        <div className="login-main-content">
          <header className="login-header login-desktop-header">
            <img
              src="./images/logo_ss.jpg"
              alt="Secretaría de Salud"
              className="login-logo-ss"
            />
            <h2>Iniciar sesión</h2>
          </header>

          <div className="login-form-card">
            <div className="login-card-intro">
              <Lock size={14} aria-hidden="true" />
              <span>Ingresa con tus credenciales institucionales</span>
            </div>

          <form onSubmit={handleSubmit} className="login-form">
            {error && (
              <div className="login-error-alert" role="alert">
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
            )}

            <div className="login-field-group">
              <label className="login-label" htmlFor="correo">
                Correo electrónico institucional
              </label>
              <div className="login-input-wrapper">
                <Mail className="login-icon" size={18} />
                <input
                  id="correo"
                  name="correo"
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
              <label className="login-label" htmlFor="password">
                Contraseña
              </label>
              <div className="login-input-wrapper">
                <Lock className="login-icon" size={18} />
                <input
                  id="password"
                  name="password"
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
                  title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="login-btn-primary"
              disabled={loading}
            >
              {loading ? <span className="login-spinner"></span> : "Ingresar"}
            </button>
          </form>
          </div>
          <div className="login-official-badge">
            <ShieldCheck size={17} aria-hidden="true" />
            <span>Portal oficial de Servicios de Salud Coahuila</span>
          </div>
        </div>

        <footer className="login-right-footer">
          <div className="login-right-footer-links">
            <span>© 2026 Gobierno de Coahuila</span>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => openLegalModal("privacy")}>
              Aviso de Privacidad
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => openLegalModal("terms")}>
              Términos de Uso
            </button>
          </div>
          <div className="login-right-footer-department">
            <UsersRound size={15} aria-hidden="true" />
            <span>Subdirección de Recursos Humanos</span>
          </div>
        </footer>
      </section>

      <LegalDocumentsModal
        isOpen={legalModalOpen}
        activeTab={legalModalTab}
        onTabChange={setLegalModalTab}
        onClose={() => setLegalModalOpen(false)}
      />
    </main>
  );
}
