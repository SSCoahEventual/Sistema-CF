import React from "react";
import { FileText, Lock, Printer, ShieldCheck, X } from "lucide-react";

const privacySections = [
  {
    title: "1. Responsable del Tratamiento de Datos",
    content: (
      <p>
        La Secretaría de Salud y Servicios de Salud de Coahuila de Zaragoza,
        con domicilio institucional en Saltillo, Coahuila, es responsable del
        tratamiento y resguardo confidencial de sus datos personales y laborales.
      </p>
    ),
  },
  {
    title: "2. Datos Personales Recabados",
    content: (
      <>
        <p>
          Para la operación de este portal y la emisión o consulta de
          comprobantes y documentación relacionada con el sistema de cálculo de
          finiquitos, se recaban los siguientes datos:
        </p>
        <ul>
          <li>Registro Federal de Contribuyentes (RFC) y CURP.</li>
          <li>Nombre completo y número de empleado.</li>
          <li>Dirección de correo electrónico institucional o personal.</li>
          <li>Número de teléfono de contacto.</li>
          <li>Información administrativa y laboral necesaria para la operación del sistema.</li>
        </ul>
      </>
    ),
  },
  {
    title: "3. Finalidad del Tratamiento",
    content: (
      <>
        <p>Los datos personales serán utilizados exclusivamente para:</p>
        <ul>
          <li>Permitir el acceso seguro al portal.</li>
          <li>Gestionar procesos relacionados con el cálculo de finiquitos.</li>
          <li>Generar, consultar o descargar documentación correspondiente.</li>
          <li>Enviar notificaciones administrativas relacionadas con el sistema.</li>
        </ul>
      </>
    ),
  },
  {
    title: "4. Transferencia y Seguridad",
    content: (
      <p>
        Sus datos personales no serán transferidos a terceros ajenos a la
        institución sin su consentimiento, salvo las excepciones previstas por
        la ley. La institución implementa medidas de seguridad administrativas,
        técnicas y físicas para proteger la información.
      </p>
    ),
  },
];

const termsSections = [
  {
    title: "1. Carácter Personal e Intransferible de las Credenciales",
    content: (
      <p>
        La contraseña y clave de acceso asignada son estrictamente personales e
        intransferibles. El titular es el único responsable de la custodia,
        confidencialidad y actividades efectuadas bajo su cuenta.
      </p>
    ),
  },
  {
    title: "2. Validez de la Conformidad Electrónica",
    content: (
      <p>
        La manifestación de conformidad, visualización o descarga de recibos a
        través de este sistema constituye evidencia digital fehaciente de la
        entrega del comprobante correspondiente conforme a las disposiciones
        laborales y administrativas vigentes.
      </p>
    ),
  },
  {
    title: "3. Aclaraciones y Discrepancias",
    content: (
      <p>
        En caso de desacuerdo o inconsistencia en los importes o información
        reflejada en cualquier documento, el empleado podrá registrar su
        inconformidad en el módulo correspondiente o acudir a la Subdirección de
        Recursos Humanos dentro de los plazos establecidos.
      </p>
    ),
  },
  {
    title: "4. Prohibición de Uso Indebido",
    content: (
      <p>
        Queda estrictamente prohibido intentar vulnerar las medidas de
        seguridad, extraer información de terceros de forma no autorizada o
        utilizar herramientas automatizadas que comprometan la estabilidad del
        portal.
      </p>
    ),
  },
];

export default function LegalDocumentsModal({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
}) {
  if (!isOpen) return null;

  const isPrivacy = activeTab === "privacy";
  const title = isPrivacy
    ? "Aviso de Privacidad Integral"
    : "Términos y Condiciones de Uso";
  const sections = isPrivacy ? privacySections : termsSections;

  const printDocument = () => window.print();

  return (
    <div
      className="legal-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="legal-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
      >
        <header className="legal-modal-header">
          <div className="legal-modal-heading">
            <span className="legal-modal-heading-icon" aria-hidden="true">
              {isPrivacy ? <ShieldCheck size={19} /> : <FileText size={19} />}
            </span>
            <div>
              <h2 id="legal-modal-title">{title}</h2>
              <p className="legal-modal-subtitle">Sistema de cálculo de finiquitos</p>
            </div>
          </div>
          <div className="legal-modal-header-actions">
            <button
              type="button"
              className="legal-modal-print-button"
              onClick={printDocument}
            >
              <Printer size={17} />
              <span>Imprimir Documentos</span>
            </button>
            <button
              type="button"
              className="legal-modal-close"
              onClick={onClose}
              aria-label="Cerrar"
              title="Cerrar"
            >
              <X size={21} />
            </button>
          </div>
        </header>

        <div className="legal-modal-tabs" role="tablist" aria-label="Documentos legales">
          <button
            type="button"
            role="tab"
            id="legal-tab-privacy"
            aria-selected={isPrivacy}
            aria-controls="legal-document-content"
            className={isPrivacy ? "active" : ""}
            onClick={() => onTabChange("privacy")}
          >
            <ShieldCheck size={14} aria-hidden="true" />
            Aviso de Privacidad
          </button>
          <button
            type="button"
            role="tab"
            id="legal-tab-terms"
            aria-selected={!isPrivacy}
            aria-controls="legal-document-content"
            className={!isPrivacy ? "active" : ""}
            onClick={() => onTabChange("terms")}
          >
            <FileText size={14} aria-hidden="true" />
            Términos y Condiciones
          </button>
        </div>

        <article
          className="legal-modal-content"
          id="legal-document-content"
          role="tabpanel"
          aria-labelledby={isPrivacy ? "legal-tab-privacy" : "legal-tab-terms"}
        >
          <p className={`legal-modal-lead ${isPrivacy ? "privacy" : "terms"}`}>
            {isPrivacy
              ? "Fundamento Legal: En cumplimiento con la Ley General de Protección de Datos Personales en Posesión de Sujetos Obligados y la legislación local aplicable."
              : "Condiciones de Uso: Al acceder y autenticarse en esta plataforma, el usuario se compromete a hacer un uso debido, ético y personal de sus credenciales."}
          </p>
          {sections.map((section) => (
            <section className="legal-modal-section" key={section.title}>
              <h3>{section.title}</h3>
              {section.content}
            </section>
          ))}
        </article>

        <footer className="legal-modal-footer">
          <span className="legal-modal-version">
            <Lock size={13} aria-hidden="true" />
            Versión vigente 2026
          </span>
          <div className="legal-modal-footer-actions">
            <button
              type="button"
              className="legal-modal-secondary-button"
              onClick={printDocument}
            >
              <Printer size={16} />
              <span>Imprimir Formato Completo</span>
            </button>
            <button
              type="button"
              className="legal-modal-primary-button"
              onClick={onClose}
            >
              Entendido y Cerrar
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}