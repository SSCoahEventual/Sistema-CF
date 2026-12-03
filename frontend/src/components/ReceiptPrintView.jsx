import React, { useState } from "react";
import { Printer, ShieldCheck } from "lucide-react";

const FIRMANTE_ELABORO_NOMBRE = import.meta.env.VITE_FIRMANTE_ELABORO_NOMBRE || "";
const FIRMANTE_ELABORO_CARGO = import.meta.env.VITE_FIRMANTE_ELABORO_CARGO || "SUBDIRECTORA DE RECURSOS HUMANOS";
const FIRMANTE_AUTORIZO_NOMBRE = import.meta.env.VITE_FIRMANTE_AUTORIZO_NOMBRE || "";
const FIRMANTE_AUTORIZO_CARGO = import.meta.env.VITE_FIRMANTE_AUTORIZO_CARGO || "DIRECTORA DE ADMINISTRACIÓN";

export default function ReceiptPrintView({
  calculoData,
  formData,
  onPrintSave,
}) {
  const [currentTab, setCurrentTab] = useState("todas"); // 'todas', 1, 2, 3, 4, 5, 6
  const [saving, setSaving] = useState(false);
  const [printError, setPrintError] = useState("");

  if (!calculoData || !calculoData.calculo) {
    return (
      <div className="card support-official-card support-empty-card">
        <div className="support-official-header">
          <div className="support-official-title">
            <ShieldCheck size={18} />
            <h3>Soporte Oficial</h3>
          </div>
          <span className="support-status">En espera</span>
        </div>
        <div className="support-empty-message">
          <ShieldCheck size={34} />
          <p>
            Ingresa los datos del servidor público y calcula el finiquito para
            visualizar el soporte oficial.
          </p>
        </div>
        <button type="button" className="support-print-placeholder" disabled>
          <Printer size={16} />
          Imprimir Soporte Completo
        </button>
      </div>
    );
  }

  const { calculo, folio } = calculoData;
  const {
    totales,
    detalles,
    sueldos,
    antiguedad,
    isr_ordinario_detalle,
    isr_proporcionales_detalle,
    parametros_fiscales,
    finiquito_proporcionales,
    separacion,
  } = calculo;

  const handlePrint = async () => {
    setSaving(true);
    setPrintError("");
    try {
      if (onPrintSave) {
        await onPrintSave();
      }
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.print();
    } catch (e) {
      setPrintError(e.message || "No se pudo guardar el recibo. Intenta nuevamente.");
    } finally {
      setSaving(false);
    }
  };

  if (calculoData.legacy) {
    const money = value => Number(value || 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
    return <div>
      <button className="btn btn-primary no-print" onClick={handlePrint}>Imprimir registro histórico</button>
      <div className="printable-document"><div className="gov-page gov-page-letter">
        <h2>Registro histórico de finiquito</h2>
        <p>Folio: {folio}</p><p>{formData.nombre_completo} — RFC: {formData.rfc}</p>
        <p>Ingreso: {formData.fecha_ingreso} · Baja: {formData.fecha_baja}</p>
        <p>Este registro conserva sus importes originales. No se dispone del desglose fiscal original completo.</p>
        <table style={{ width: '100%' }}><thead><tr><th>Concepto</th><th>Importe</th></tr></thead>
          <tbody>{detalles.map((d, i) => <tr key={i}><td>{d.concepto}</td><td>{money(d.bruto)}</td></tr>)}</tbody>
        </table>
        <p>Percepciones: {money(totales.subtotal_percepciones)}</p>
        <p>ISR: {money(totales.total_isr_retencion)}</p>
        <p>Otros descuentos: {money(totales.total_descuentos)}</p>
        <p><strong>Neto: {money(totales.neto_pagar)}</strong></p><p>{totales.neto_letras}</p>
      </div></div>
    </div>;
  }

  const percepciones = detalles.filter((d) => d.tipo === "PERCEPCION");
  const deducciones = detalles.filter((d) => d.tipo === "DEDUCCION");

  // Determinar si aplica indemnización
  const tieneIndemnizacion = Boolean(
    formData?.aplica_indemnizacion ||
    separacion?.aplica_indemnizacion ||
    percepciones.some(
      (p) =>
        p.concepto.includes("INDEMNIZACION") ||
        p.concepto.includes("20 DIAS") ||
        p.concepto.includes("PRIMA DE ANTIGÜEDAD"),
    ),
  );

  // Percepciones divididas para Hojas 1-3 (Proporcionales) y Hojas 4-6 (Separación)
  const percepcionesProp = percepciones.filter(
    (p) =>
      !p.concepto.includes("INDEMNIZACION") &&
      !p.concepto.includes("20 DIAS") &&
      !p.concepto.includes("PRIMA DE ANTIGÜEDAD"),
  );

  const percepcionesSep = percepciones.filter(
    (p) =>
      p.concepto.includes("INDEMNIZACION") ||
      p.concepto.includes("20 DIAS") ||
      p.concepto.includes("PRIMA DE ANTIGÜEDAD"),
  );

  // Valores de deducciones específicas
  const getDeduccionMonto = (nombreKeyword) => {
    const item = deducciones.find((d) =>
      d.concepto.toUpperCase().includes(nombreKeyword),
    );
    return item ? item.bruto : 0;
  };

  const isrPropMonto =
    getDeduccionMonto("PROPORCIONALES") ||
    finiquito_proporcionales?.total_isr_retencion ||
    totales.total_isr_retencion ||
    0;
  const isrSepMonto =
    getDeduccionMonto("SEPARACION") || separacion?.isr_indemnizacion || 0;
  const viaticosMonto =
    getDeduccionMonto("VIATICOS") ||
    parseFloat(formData.viaticos_no_comprobados) ||
    0;
  const quincenasMonto =
    getDeduccionMonto("QUINCENAS") ||
    parseFloat(formData.quincenas_no_devengadas) ||
    0;
  const pensionMonto =
    getDeduccionMonto("PENSION") ||
    parseFloat(formData.pension_alimenticia) ||
    0;
  const otrosMonto =
    getDeduccionMonto("OTROS") || parseFloat(formData.otros_descuentos) || 0;

  // Totales de proporcionales (Hojas 1-3)
  const totalesProp = finiquito_proporcionales || {
    subtotal_percepciones:
      totales.subtotal_percepciones - (separacion?.total_separacion_bruto || 0),
    subtotal_exento:
      totales.subtotal_exento - (separacion?.total_separacion_exento || 0),
    subtotal_gravado:
      totales.subtotal_gravado - (separacion?.total_separacion_gravado || 0),
    total_isr_retencion: isrPropMonto,
    total_descuentos:
      viaticosMonto + quincenasMonto + pensionMonto + otrosMonto,
    neto_pagar:
      totales.subtotal_percepciones -
      (separacion?.total_separacion_bruto || 0) -
      isrPropMonto -
      (viaticosMonto + quincenasMonto + pensionMonto + otrosMonto),
    neto_letras: totales.neto_letras,
  };

  // Totales de separación (Hojas 4-6)
  const separacionData = separacion || {
    aplica_indemnizacion: tieneIndemnizacion,
    dias_indemnizacion: formData?.dias_indemnizacion || 30,
    indemnizacion_bruto:
      percepcionesSep.find((p) => p.concepto.includes("INDEMNIZACION"))
        ?.bruto || 0,
    dias_20_bruto:
      percepcionesSep.find((p) => p.concepto.includes("20 DIAS"))?.bruto || 0,
    prima_antiguedad_bruto:
      percepcionesSep.find((p) => p.concepto.includes("PRIMA DE ANTIGÜEDAD"))
        ?.bruto || 0,
    total_separacion_bruto: percepcionesSep.reduce(
      (acc, p) => acc + p.bruto,
      0,
    ),
    total_separacion_exento: percepcionesSep.reduce(
      (acc, p) => acc + p.exento,
      0,
    ),
    total_separacion_gravado: percepcionesSep.reduce(
      (acc, p) => acc + p.gravado,
      0,
    ),
    isr_indemnizacion: isrSepMonto,
    neto_separacion:
      percepcionesSep.reduce((acc, p) => acc + p.bruto, 0) - isrSepMonto,
    neto_separacion_letras: "",
    tasa_efectiva: 0,
  };

  const subtotalDeduccionesProp =
    isrPropMonto + viaticosMonto + quincenasMonto + pensionMonto + otrosMonto;

  const tablaISR = parametros_fiscales?.tabla_isr || [];
  const tablaVacaciones = parametros_fiscales?.tabla_vacaciones || [];

  const vacCol1 = tablaVacaciones.slice(0, 10);
  const vacCol2 = tablaVacaciones.slice(10, 20);

  const isrOrd = isr_ordinario_detalle || {
    base: 0,
    limite_inferior: 0,
    excedente: 0,
    porcentaje: 0,
    impuesto_marginal: 0,
    cuota_fija: 0,
    isr: 0,
  };

  const formatDiasProporcionales = (val) => {
    if (val === undefined || val === null || val === "" || Number.isNaN(Number(val))) {
      return null;
    }
    return Number(Number(val).toFixed(4));
  };

  const getAntiguedadExactaTexto = () => {
    const fi = formData?.fecha_ingreso;
    const fb = formData?.fecha_baja;
    if (fi && fb && /^\d{4}-\d{2}-\d{2}$/.test(fi) && /^\d{4}-\d{2}-\d{2}$/.test(fb)) {
      const [y1, m1, d1] = fi.split("-").map(Number);
      const [y2, m2, d2] = fb.split("-").map(Number);
      let anios = y2 - y1;
      let meses = m2 - m1;
      let dias = d2 - d1;
      if (dias < 0) {
        meses -= 1;
        const prevMonth = m2 > 1 ? m2 - 1 : 12;
        const prevYear = m2 > 1 ? y2 : y2 - 1;
        const daysInPrevMonth = new Date(prevYear, prevMonth, 0).getDate();
        dias = Math.max(0, dias + daysInPrevMonth);
      }
      if (meses < 0) {
        anios -= 1;
        meses += 12;
      }
      let mesesExactos = Number((meses + dias / 30).toFixed(2));
      if (mesesExactos >= 12) {
        anios += 1;
        mesesExactos = Number((mesesExactos - 12).toFixed(2));
      }
      return `${anios} ${anios === 1 ? "AÑO" : "AÑOS"}, ${mesesExactos} ${mesesExactos === 1 ? "MES" : "MESES"}`;
    }
    const anios = antiguedad?.anios ?? 0;
    const meses = antiguedad?.meses ?? 0;
    return `${anios} ${anios === 1 ? "AÑO" : "AÑOS"}, ${meses} ${meses === 1 ? "MES" : "MESES"}`;
  };

  const antiguedadExactaTexto = getAntiguedadExactaTexto();
  const diasVacacionesNetos = formatDiasProporcionales(antiguedad?.dias_vacaciones);
  const diasAguinaldoNetos = formatDiasProporcionales(antiguedad?.dias_aguinaldo);
  const diasAguinaldoDisfrutados = formatDiasProporcionales(
    antiguedad?.dias_aguinaldo_disfrutados,
  );
  const diasPrimaVacNetos = formatDiasProporcionales(
    antiguedad?.dias_prima_vacacional,
  );
  const diasPrimaVacDisfrutados = formatDiasProporcionales(
    antiguedad?.dias_prima_vacacional_disfrutados,
  );
  const getConceptoLabel = (concepto) => {
    if (concepto === "AGUINALDO") {
      if (antiguedad?.aguinaldo_disfrutado) {
        return "AGUINALDO (YA DISFRUTADO)";
      }
      if (diasAguinaldoDisfrutados > 0) {
        return `AGUINALDO (DESC. ${diasAguinaldoDisfrutados} DÍAS)`;
      }
    }
    if (concepto === "PRIMA VACACIONAL") {
      if (antiguedad?.prima_vacacional_disfrutada) {
        return "PRIMA VACACIONAL (YA DISFRUTADA)";
      }
      if (diasPrimaVacDisfrutados > 0) {
        return `PRIMA VACACIONAL (DESC. ${diasPrimaVacDisfrutados} DÍAS)`;
      }
    }
    return concepto;
  };
  const puestoClaveParts = [formData?.puesto, formData?.clave_plaza]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v && v !== "N/A");
  const puestoClavePlaza = puestoClaveParts
    .filter((v, idx) => puestoClaveParts.indexOf(v) === idx)
    .join(" - ");

  const fmt = (num) =>
    typeof num === "number"
      ? num.toLocaleString("es-MX", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : "0.00";

  // Formatear fechas para los periodos de los conceptos
  const formatPeriodoFecha = (strFecha) => {
    if (!strFecha) return "00-ene-00";
    try {
      const parts = strFecha.split("-");
      if (parts.length === 3) {
        const year = parts[0].slice(-2);
        const monthNum = parseInt(parts[1], 10);
        const day = parts[2];
        const meses = [
          "ene",
          "feb",
          "mar",
          "abr",
          "may",
          "jun",
          "jul",
          "ago",
          "sep",
          "oct",
          "nov",
          "dic",
        ];
        return `${day}-${meses[monthNum - 1] || "ene"}-${year}`;
      }
      return strFecha;
    } catch {
      return strFecha;
    }
  };

  const fechaBajaFmt = formatPeriodoFecha(formData.fecha_baja);
  const anioBaja = formData.fecha_baja
    ? formData.fecha_baja.split("-")[0].slice(-2)
    : "26";
  const fechaInicioAnio = `01-ene-${anioBaja}`;

  const fechaUltimoAnivStr = antiguedad?.fecha_ultimo_aniversario;
  const fechaUltimoAnivFmt = fechaUltimoAnivStr
    ? formatPeriodoFecha(fechaUltimoAnivStr)
    : formData.fecha_ingreso
      ? formatPeriodoFecha(formData.fecha_ingreso)
      : fechaInicioAnio;

  const getPeriodoInicio = (concepto) => {
    const concUpper = (concepto || "").toUpperCase();
    if (concUpper.includes("VACACIONES") || concUpper.includes("PRIMA")) {
      return fechaUltimoAnivFmt;
    }
    return fechaInicioAnio;
  };

  return (
    <div>
      {/* Control Bar (Pantalla) */}
      <div
        className="no-print support-control-bar"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "1.25rem",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <div
            style={{
              background: "rgba(16, 185, 129, 0.15)",
              color: "var(--accent-emerald)",
              padding: "0.4rem",
              borderRadius: "8px",
            }}
          >
            <ShieldCheck size={20} />
          </div>
          <div>
            <h3
              style={{
                color: "var(--text-primary)",
                fontWeight: "700",
                fontSize: "1.1rem",
                margin: 0,
              }}
            >
              {tieneIndemnizacion
                ? "Soporte de Finiquito e Indemnización (6 Hojas Carta)"
                : "Soporte de Finiquito (3 Hojas Carta)"}
            </h3>
            <span style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
              {tieneIndemnizacion
                ? "Formato Oficial Impreso (Hojas 1-3: Finiquito | Hojas 4-6: Indemnización y Separación)"
                : "Formato Oficial Impreso (Hoja 1: Recibo | Hoja 2: Determinación ISR | Hoja 3: Memoria Técnica)"}
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "0.3rem",
            background: "var(--bg-main)",
            padding: "4px",
            borderRadius: "10px",
            border: "1px solid var(--border-color)",
            flexWrap: "wrap",
          }}
        >
          <button
            className={`btn-tab-sheet ${currentTab === "todas" ? "active" : ""}`}
            onClick={() => setCurrentTab("todas")}
          >
            Vista Continua ({tieneIndemnizacion ? "6 Hojas" : "3 Hojas"})
          </button>
          <button
            className={`btn-tab-sheet ${currentTab === 1 ? "active" : ""}`}
            onClick={() => setCurrentTab(1)}
          >
            Hoja 1 (Recibo Finiquito)
          </button>
          <button
            className={`btn-tab-sheet ${currentTab === 2 ? "active" : ""}`}
            onClick={() => setCurrentTab(2)}
          >
            Hoja 2 (ISR Finiquito)
          </button>
          <button
            className={`btn-tab-sheet ${currentTab === 3 ? "active" : ""}`}
            onClick={() => setCurrentTab(3)}
          >
            Hoja 3 (Memoria Finiquito)
          </button>

          {tieneIndemnizacion && (
            <>
              <button
                className={`btn-tab-sheet ${currentTab === 4 ? "active" : ""}`}
                onClick={() => setCurrentTab(4)}
                style={{ borderColor: "var(--accent-emerald)" }}
              >
                Hoja 4 (Recibo Indemnización)
              </button>
              <button
                className={`btn-tab-sheet ${currentTab === 5 ? "active" : ""}`}
                onClick={() => setCurrentTab(5)}
              >
                Hoja 5 (ISR Indemnización)
              </button>
              <button
                className={`btn-tab-sheet ${currentTab === 6 ? "active" : ""}`}
                onClick={() => setCurrentTab(6)}
              >
                Hoja 6 (Memoria Indemnización)
              </button>
            </>
          )}
        </div>

        <button
          onClick={handlePrint}
          className="btn btn-primary"
          disabled={saving}
        >
          <Printer size={18} />
          {saving
            ? "Guardando en Historial..."
            : `Imprimir Soporte Completo (${tieneIndemnizacion ? "6 Hojas PDF" : "3 Hojas PDF"})`}
        </button>
        {printError && <p role="alert" className="no-print" style={{ color: "#f43f5e" }}>{printError}</p>}
      </div>

      {/* Documento Imprimible Minimalista Gubernamental */}
      <div className="printable-document">
        {/* ==========================================
            HOJA 1: FORMATO OFICIAL DE RECIBO DE FINIQUITO PROPORCIONAL (HOJA 1)
           ========================================== */}
        {(currentTab === "todas" || currentTab === 1) && (
          <div className="gov-page gov-page-letter gov-page-1">
            {/* Encabezado Oficial con Logos Reales */}
            <div className="gov-header-with-logos">
              <img
                src="./images/logo_coah.png"
                alt="Gobierno de Coahuila"
                className="header-logo-coah"
              />
              <div className="gov-dep-center">
                <h1>SERVICIOS DE SALUD DE COAHUILA DE ZARAGOZA</h1>
                <h2>DIRECCIÓN DE ADMINISTRACIÓN</h2>
                <h3>SUBDIRECCIÓN DE RECURSOS HUMANOS</h3>
              </div>
              <img
                src="./images/logo_ss.jpg"
                alt="Secretaría de Salud"
                className="header-logo-ss"
              />
            </div>

            <div className="formato-banner-title">
              PAGO PROPORCIONAL DE AGUINALDO, VACACIONES Y PRIMA VACACIONAL
            </div>

            {/* Datos Generales Seccion */}
            <div className="formato-section-card">
              <div className="formato-sec-header">DATOS GENERALES</div>

              <div className="formato-grid">
                <div className="f-item full-row">
                  <span className="f-lbl">DEPENDENCIA:</span>
                  <span className="f-val bold-txt">
                    {formData.organismo || ""}
                  </span>
                </div>

                <div className="f-item span-2">
                  <span className="f-lbl">CENTRO DE TRABAJO:</span>
                  <span className="f-val">{formData.centro_trabajo || ""}</span>
                </div>

                <div className="f-item plaza-box">
                  <span className="f-lbl">PUESTO / CLAVE PLAZA</span>
                  <span className="f-val plaza-code">
                    {puestoClavePlaza}
                  </span>
                </div>

                <div className="f-item span-2">
                  <span className="f-lbl">TIPO DE TRABAJADOR:</span>
                  <span className="f-val bold-txt">
                    {formData.tipo_trabajador || ""}
                  </span>
                </div>

                <div className="f-item">
                  <span className="f-lbl">R.F.C.:</span>
                  <span className="f-val">{formData.rfc || ""}</span>
                </div>

                <div className="f-item full-row">
                  <span className="f-lbl">NOMBRE DEL EX SERVIDOR:</span>
                  <span className="f-val name-highlight">
                    {formData.nombre_completo || ""}
                  </span>
                </div>

                <div className="f-item">
                  <span className="f-lbl">CURP:</span>
                  <span className="f-val">{formData.curp || ""}</span>
                </div>

                <div className="f-item">
                  <span className="f-lbl">FECHA DE INGRESO:</span>
                  <span className="f-val">
                    {formData.fecha_ingreso
                      ? formatPeriodoFecha(formData.fecha_ingreso)
                      : ""}
                  </span>
                </div>

                <div className="f-item">
                  <span className="f-lbl">FECHA DE BAJA:</span>
                  <span className="f-val bold-red-text">
                    {formData.fecha_baja
                      ? formatPeriodoFecha(formData.fecha_baja)
                      : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Tabla Conceptos de Pago (Percepciones Proporcionales) */}
            <div style={{ marginTop: "0.6rem" }}>
              <div className="formato-sec-header">
                CONCEPTOS DE PAGO (PROPORCIONALES)
              </div>
              <table className="formato-table">
                <thead>
                  <tr>
                    <th style={{ width: "28%" }}>DESCRIPCIÓN</th>
                    <th style={{ width: "28%", textAlign: "center" }}>
                      PERIODO
                    </th>
                    <th style={{ width: "14%", textAlign: "right" }}>
                      GRAVADO
                    </th>
                    <th style={{ width: "14%", textAlign: "right" }}>EXENTO</th>
                    <th style={{ width: "16%", textAlign: "right" }}>TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {percepcionesProp.map((p, idx) => (
                    <tr key={idx}>
                      <td className="bold-txt">{getConceptoLabel(p.concepto)}</td>
                      <td style={{ textAlign: "center", fontSize: "8.5px" }}>
                        DEL {getPeriodoInicio(p.concepto)} AL {fechaBajaFmt}
                      </td>
                      <td className="num-col">${fmt(p.gravado)}</td>
                      <td className="num-col">
                        {p.exento > 0 ? `$${fmt(p.exento)}` : "-"}
                      </td>
                      <td className="num-col bold-txt">${fmt(p.bruto)}</td>
                    </tr>
                  ))}
                  {percepcionesProp.length < 3 &&
                    Array.from({ length: 3 - percepcionesProp.length }).map(
                      (_, i) => (
                        <tr key={`fill-${i}`}>
                          <td style={{ textAlign: "center", color: "#94a3b8" }}>
                            -
                          </td>
                          <td
                            style={{
                              textAlign: "center",
                              fontSize: "8.5px",
                              color: "#94a3b8",
                            }}
                          >
                            DEL 00-ene-00 AL 00-ene-00
                          </td>
                          <td className="num-col" style={{ color: "#94a3b8" }}>
                            -
                          </td>
                          <td className="num-col" style={{ color: "#94a3b8" }}>
                            -
                          </td>
                          <td className="num-col" style={{ color: "#94a3b8" }}>
                            $ -
                          </td>
                        </tr>
                      ),
                    )}

                  {/* Subtotales Percepciones Proporcionales */}
                  <tr className="f-row-subtotales">
                    <td
                      colSpan={2}
                      style={{ textAlign: "right", fontWeight: "800" }}
                    >
                      SUBTOTALES PROPORCIONALES:
                    </td>
                    <td className="num-col bold-txt">
                      ${fmt(totalesProp.subtotal_gravado)}
                    </td>
                    <td className="num-col bold-txt">
                      ${fmt(totalesProp.subtotal_exento)}
                    </td>
                    <td className="num-col bold-emerald">
                      ${fmt(totalesProp.subtotal_percepciones)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Sección Deducciones del Finiquito */}
            <div style={{ marginTop: "0.6rem" }}>
              <div className="formato-sec-header red-header">
                DEDUCCIONES DEL FINIQUITO
              </div>
              <table className="formato-table deducciones-table">
                <tbody>
                  <tr>
                    <td>I.S.R. DE PROPORCIONALES</td>
                    <td className="num-col bold-red">
                      {isrPropMonto > 0 ? `$${fmt(isrPropMonto)}` : "-"}
                    </td>
                  </tr>
                  <tr>
                    <td>VIÁTICOS NO COMPROBADOS</td>
                    <td className="num-col bold-red">
                      {viaticosMonto > 0 ? `$${fmt(viaticosMonto)}` : "-"}
                    </td>
                  </tr>
                  <tr>
                    <td>QUINCENAS COBRADAS Y NO DEVENGADAS</td>
                    <td className="num-col bold-red">
                      {quincenasMonto > 0 ? `$${fmt(quincenasMonto)}` : "-"}
                    </td>
                  </tr>
                  <tr>
                    <td>PENSIÓN ALIMENTICIA</td>
                    <td className="num-col bold-red">
                      {pensionMonto > 0 ? `$${fmt(pensionMonto)}` : "-"}
                    </td>
                  </tr>
                  <tr>
                    <td>OTROS DESCUENTOS</td>
                    <td className="num-col bold-red">
                      {otrosMonto > 0 ? `$${fmt(otrosMonto)}` : "-"}
                    </td>
                  </tr>

                  <tr className="f-row-subtotal-ded">
                    <td style={{ textAlign: "right", fontWeight: "800" }}>
                      SUBTOTAL DEDUCCIONES FINIQUITO:
                    </td>
                    <td className="num-col bold-red">
                      ${fmt(subtotalDeduccionesProp)}
                    </td>
                  </tr>

                  <tr className="f-row-total-neto">
                    <td
                      style={{
                        textAlign: "right",
                        fontWeight: "900",
                        fontSize: "10.5px",
                      }}
                    >
                      TOTAL NETO FINIQUITO PROPORCIONAL:
                    </td>
                    <td className="num-col total-neto-val">
                      ${fmt(totalesProp.neto_pagar)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Leyenda Legal */}
            <div className="formato-leyenda-card">
              <p>
                RECIBÍ DE LOS SERVICIOS DE SALUD DE COAHUILA DE ZARAGOZA
                (SECRETARÍA DE SALUD) LA CANTIDAD DE:
                <strong
                  style={{
                    color: "#047857",
                    display: "block",
                    margin: "3px 0",
                  }}
                >
                  {totalesProp.neto_letras || totales.neto_letras}
                </strong>
                COMO PAGO TOTAL DE LAS PERCEPCIONES PROPORCIONALES
                CORRESPONDIENTES. ASIMISMO, MANIFIESTO ESTAR CONFORME CON LOS
                MISMOS POR LO QUE EN ESTE ACTO OTORGO EL MÁS AMPLIO FINIQUITO
                QUE EN DERECHO PROCEDA, SIN RESERVARME NINGÚN TIPO DE ACCIÓN QUE
                EJERCITAR EN CONTRA DE LOS SERVICIOS DE SALUD DE COAHUILA DE
                ZARAGOZA, PRODUCTO DE LA RELACIÓN LABORAL QUE TERMINÓ EN LA
                FECHA INDICA.
              </p>
            </div>

            {/* Seccion Firma y Huella Digital */}
            <div className="formato-signatures-grid">
              <div className="sig-box-ex">
                <div className="sig-line"></div>
                <span className="sig-lbl">FIRMA DEL EX SERVIDOR PÚBLICO</span>
                <span className="sig-subname">{formData.nombre_completo}</span>
              </div>

              <div className="huella-box">
                <span>HUELLA DIGITAL</span>
              </div>
            </div>

            {/* Bloque Autorizaciones */}
            <div className="formato-autorizaciones-card">
              <div className="aut-header">AUTORIZACIONES</div>
              <div className="aut-grid">
                <div className="aut-col">
                  <span className="aut-title">ELABORÓ</span>
                  <div className="aut-space"></div>
                  <strong className="aut-name">
                    {FIRMANTE_ELABORO_NOMBRE}
                  </strong>
                  <span className="aut-role">
                    {FIRMANTE_ELABORO_CARGO}
                  </span>
                </div>

                <div className="aut-col">
                  <span className="aut-title">AUTORIZÓ</span>
                  <div className="aut-space"></div>
                  <strong className="aut-name">
                    {FIRMANTE_AUTORIZO_NOMBRE}
                  </strong>
                  <span className="aut-role">{FIRMANTE_AUTORIZO_CARGO}</span>
                </div>
              </div>
            </div>

            {/* Footer Nota */}
            <div className="formato-footer">
              <span>Elaboró: RRHH</span>
              <span className="nota">
                NOTA: Este documento no debe presentar tachaduras ni
                enmendaduras
              </span>
              <span>Autor: LCR</span>
            </div>
          </div>
        )}

        {/* ==========================================
            HOJA 2: DETERMINACIÓN DEL CÁLCULO PROPORCIONAL (HOJA 2)
           ========================================== */}
        {(currentTab === "todas" || currentTab === 2) && (
          <div className="gov-page gov-page-letter gov-page-2">
            {/* Header Dictamen Oficial */}
            <div className="gov-header-with-logos">
              <img
                src="./images/logo_coah.png"
                alt="Gobierno de Coahuila"
                className="header-logo-coah"
              />
              <div className="gov-dep-center">
                <h1>DIRECCIÓN GENERAL DE ADMINISTRACIÓN</h1>
                <h2>SUBDIRECCIÓN DE RECURSOS HUMANOS</h2>
                <div className="dictamen-subtitle">
                  DETERMINACIÓN DE I.S.R. PROPORCIONALES - FUNDAMENTO ART. 96
                  LISR
                </div>
              </div>
              <img
                src="./images/logo_ss.jpg"
                alt="Secretaría de Salud"
                className="header-logo-ss"
              />
            </div>

            {/* Metadata Grid Datos del Empleado */}
            <div className="dictamen-meta-card">
              <div className="d-meta-row">
                <div className="d-meta-item span-2">
                  <span className="d-lbl">NOMBRE DEL EX-SERVIDOR PÚBLICO</span>
                  <span className="d-val bold-txt">
                    {formData.nombre_completo || ""}
                  </span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">R.F.C.</span>
                  <span className="d-val">{formData.rfc || ""}</span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">C.U.R.P.</span>
                  <span className="d-val">{formData.curp || ""}</span>
                </div>
              </div>

              <div className="d-meta-row">
                <div className="d-meta-item" style={{ flex: 0.9 }}>
                  <span className="d-lbl">FECHA INGRESO</span>
                  <span className="d-val">{formData.fecha_ingreso || ""}</span>
                </div>
                <div className="d-meta-item" style={{ flex: 0.9 }}>
                  <span className="d-lbl">FECHA BAJA</span>
                  <span className="d-val">{formData.fecha_baja || ""}</span>
                </div>
                <div className="d-meta-item" style={{ flex: 1.15 }}>
                  <span className="d-lbl">ANTIGÜEDAD</span>
                  <span className="d-val">{antiguedadExactaTexto}</span>
                </div>
                <div className="d-meta-item" style={{ flex: 0.85 }}>
                  <span className="d-lbl">DÍAS AÑO BAJA</span>
                  <span className="d-val">
                    {antiguedad.dias_trabajados_anio} DÍAS
                    {(antiguedad?.aguinaldo_disfrutado ||
                      diasAguinaldoDisfrutados > 0) && (
                      <span
                        style={{
                          display: "block",
                          fontSize: "7.5px",
                          color: "#b91c1c",
                          fontWeight: 700,
                        }}
                      >
                        Aguinaldo neto: {diasAguinaldoNetos} d
                      </span>
                    )}
                  </span>
                </div>
                <div className="d-meta-item" style={{ flex: 1.45 }}>
                  <span className="d-lbl">VACACIONES NETAS PROPORCIONALES</span>
                  <span className="d-val bold-txt">
                    {diasVacacionesNetos !== null
                      ? `${diasVacacionesNetos} ${diasVacacionesNetos === 1 ? "DÍA PROPORCIONAL" : "DÍAS PROPORCIONALES"}`
                      : "-"}
                    {(antiguedad?.prima_vacacional_disfrutada ||
                      diasPrimaVacDisfrutados > 0) && (
                      <span
                        style={{
                          display: "block",
                          fontSize: "7.5px",
                          color: "#b91c1c",
                          fontWeight: 700,
                        }}
                      >
                        Prima vac. neta: {diasPrimaVacNetos} d
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div className="d-meta-row">
                <div className="d-meta-item span-2">
                  <span className="d-lbl">ORGANISMO</span>
                  <span className="d-val">{formData.organismo || ""}</span>
                </div>
                <div className="d-meta-item span-2">
                  <span className="d-lbl">CENTRO DE TRABAJO</span>
                  <span className="d-val">{formData.centro_trabajo || ""}</span>
                </div>
              </div>

              <div className="d-meta-row">
                <div className="d-meta-item" style={{ flex: 0.9 }}>
                  <span className="d-lbl">TIPO TRABAJADOR</span>
                  <span className="d-val">
                    {formData.tipo_trabajador || ""}
                  </span>
                </div>
                <div className="d-meta-item" style={{ flex: 1.35 }}>
                  <span className="d-lbl">PUESTO / CLAVE PLAZA</span>
                  <span className="d-val bold-txt">
                    {puestoClavePlaza}
                  </span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">INGRESO BRUTO MENSUAL</span>
                  <span className="d-val">
                    ${fmt(sueldos.ingreso_bruto_mensual)}
                  </span>
                </div>
                <div className="d-meta-item" style={{ flex: 0.85 }}>
                  <span className="d-lbl">SUELDO DIARIO</span>
                  <span className="d-val">${fmt(sueldos.sueldo_diario)}</span>
                </div>
                <div className="d-meta-item" style={{ flex: 0.75 }}>
                  <span className="d-lbl">S.D.I.</span>
                  <span className="d-val bold-txt">
                    ${fmt(sueldos.salario_diario_integrado)}
                  </span>
                </div>
              </div>
            </div>

            {/* Tabla DETERMINACIÓN DE I.S.R. FUNDAMENTO ART. 96 LISR */}
            <div style={{ marginTop: "0.75rem" }}>
              <div className="dictamen-table-banner">
                DETERMINACIÓN DE I.S.R. PROPORCIONALES (ART. 96 LISR)
              </div>
              <table className="dictamen-table">
                <thead>
                  <tr>
                    <th>CONCEPTO</th>
                    <th style={{ textAlign: "right" }}>IMPORTE</th>
                    <th style={{ textAlign: "right" }}>EXENTO</th>
                    <th style={{ textAlign: "right" }}>GRAVADO</th>
                    <th style={{ textAlign: "right" }}>ISR RETENIDO</th>
                  </tr>
                </thead>
                <tbody>
                  {percepcionesProp.map((p, idx) => {
                    const isrConcepto = p.isr_retenido || 0;
                    return (
                      <tr key={idx}>
                        <td className="c-bold">{getConceptoLabel(p.concepto)}</td>
                        <td className="num-col">${fmt(p.bruto)}</td>
                        <td className="num-col">${fmt(p.exento)}</td>
                        <td className="num-col">${fmt(p.gravado)}</td>
                        <td className="num-col">
                          {isrConcepto > 0 ? `$${fmt(isrConcepto)}` : "0.00"}
                        </td>
                      </tr>
                    );
                  })}
                  {percepcionesProp.length < 3 &&
                    Array.from({ length: 3 - percepcionesProp.length }).map(
                      (_, i) => (
                        <tr key={`fill-${i}`}>
                          <td style={{ color: "#94a3b8", textAlign: "center" }}>
                            -
                          </td>
                          <td className="num-col">0.00</td>
                          <td className="num-col">0.00</td>
                          <td className="num-col">0.00</td>
                          <td className="num-col">0.00</td>
                        </tr>
                      ),
                    )}

                  {/* Sumas */}
                  <tr className="d-row-sumas">
                    <td className="c-bold">SUMAS PROPORCIONALES</td>
                    <td className="num-col c-bold">
                      ${fmt(totalesProp.subtotal_percepciones)}
                    </td>
                    <td className="num-col c-bold">
                      ${fmt(totalesProp.subtotal_exento)}
                    </td>
                    <td className="num-col c-bold">
                      ${fmt(totalesProp.subtotal_gravado)}
                    </td>
                    <td className="num-col c-bold">${fmt(isrPropMonto)}</td>
                  </tr>

                  {/* Subtotal */}
                  <tr className="d-row-calc">
                    <td colSpan={4} className="lbl-r">
                      SUBTOTAL PERCEPCIONES MENOS ISR:
                    </td>
                    <td className="num-col c-bold">
                      ${fmt(totalesProp.subtotal_percepciones - isrPropMonto)}
                    </td>
                  </tr>

                  {/* Viáticos */}
                  <tr className="d-row-calc">
                    <td colSpan={4} className="lbl-r">
                      MENOS: VIÁTICOS Y OTROS DESCUENTOS:
                    </td>
                    <td className="num-col c-bold">
                      $
                      {fmt(
                        viaticosMonto +
                          quincenasMonto +
                          pensionMonto +
                          otrosMonto,
                      )}
                    </td>
                  </tr>

                  {/* Total Final */}
                  <tr className="d-row-total-final">
                    <td colSpan={4} className="lbl-r-total">
                      TOTAL NETO FINIQUITO PROPORCIONAL:
                    </td>
                    <td className="num-col total-neto-cell">
                      ${fmt(totalesProp.neto_pagar)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Firmas Oficiales */}
            <div
              className="dictamen-signatures"
              style={{ marginTop: "2.25rem" }}
            >
              <div className="sig-column">
                <div className="sig-line"></div>
                <div className="sig-role">ELABORÓ</div>
                <div className="sig-sub">
                  {FIRMANTE_ELABORO_CARGO}
                </div>
                <div className="sig-name">
                  {FIRMANTE_ELABORO_NOMBRE}
                </div>
              </div>

              <div className="sig-column">
                <div className="sig-line"></div>
                <div className="sig-role">AUTORIZA</div>
                <div className="sig-sub">{FIRMANTE_AUTORIZO_CARGO}</div>
                <div className="sig-name">
                  {FIRMANTE_AUTORIZO_NOMBRE}
                </div>
              </div>
            </div>

            <div className="dictamen-vobo" style={{ marginTop: "1.25rem" }}>
              <span className="vobo-badge">Vo.Bo. FINANCIEROS</span>
            </div>
          </div>
        )}

        {/* ==========================================
            HOJA 3: MEMORIA DE CÁLCULO Y PARÁMETROS FISCALES (HOJA 3)
           ========================================== */}
        {(currentTab === "todas" || currentTab === 3) && (
          <div className="gov-page gov-page-letter gov-page-3">
            {/* Header Memoria Técnica */}
            <div className="gov-header-with-logos">
              <img
                src="./images/logo_coah.png"
                alt="Gobierno de Coahuila"
                className="header-logo-coah"
              />
              <div className="gov-dep-center">
                <h1>SECRETARÍA DE SALUD DE COAHUILA</h1>
                <h2>SUBDIRECCIÓN DE RECURSOS HUMANOS</h2>
                <h3
                  style={{
                    fontSize: "9.5px",
                    color: "#047857",
                    fontWeight: "bold",
                    margin: "3px 0 0 0",
                  }}
                >
                  MEMORIA TÉCNICA DE CÁLCULO Y PARÁMETROS FISCALES
                  (PROPORCIONALES)
                </h3>
              </div>
              <img
                src="./images/logo_ss.jpg"
                alt="Secretaría de Salud"
                className="header-logo-ss"
              />
            </div>

            {/* Procedimiento ISR side-by-side */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.9rem",
              }}
            >
              <div className="gov-card">
                <div className="gov-card-title">
                  ISR SALARIO MENSUAL ORDINARIO
                </div>
                <table className="gov-calc-table">
                  <tbody>
                    <tr>
                      <td>Base Gravable Mensual:</td>
                      <td className="num-col">${fmt(isrOrd.base)}</td>
                    </tr>
                    <tr>
                      <td>(-) Límite Inferior:</td>
                      <td className="num-col">
                        ${fmt(isrOrd.limite_inferior)}
                      </td>
                    </tr>
                    <tr className="row-divider">
                      <td>(=) Excedente Límite Inferior:</td>
                      <td className="num-col">${fmt(isrOrd.excedente)}</td>
                    </tr>
                    <tr>
                      <td>(x) Tasa Aplicable (%):</td>
                      <td className="num-col">
                        {(isrOrd.porcentaje * 100).toFixed(2)}%
                      </td>
                    </tr>
                    <tr>
                      <td>(=) Impuesto Marginal:</td>
                      <td className="num-col">
                        ${fmt(isrOrd.impuesto_marginal)}
                      </td>
                    </tr>
                    <tr>
                      <td>(+) Cuota Fija:</td>
                      <td className="num-col">${fmt(isrOrd.cuota_fija)}</td>
                    </tr>
                    <tr className="row-total-isr">
                      <td>(=) ISR SALARIO ORDINARIO:</td>
                      <td className="num-col bold-red">${fmt(isrOrd.isr)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="gov-card">
                <div className="gov-card-title">
                  ISR PROPORCIONALES GRAVADOS
                </div>
                <table className="gov-calc-table">
                  <tbody>
                    <tr>
                      <td>Base Gravable Proporcional:</td>
                      <td className="num-col">
                        ${fmt(totalesProp.subtotal_gravado)}
                      </td>
                    </tr>
                    <tr>
                      <td>(-) Límite Inferior:</td>
                      <td className="num-col">
                        ${fmt(isr_proporcionales_detalle?.limite_inferior || 0)}
                      </td>
                    </tr>
                    <tr className="row-divider">
                      <td>(=) Excedente Límite Inferior:</td>
                      <td className="num-col">
                        ${fmt(isr_proporcionales_detalle?.excedente || 0)}
                      </td>
                    </tr>
                    <tr>
                      <td>(x) Tasa Aplicable (%):</td>
                      <td className="num-col">
                        {(
                          (isr_proporcionales_detalle?.porcentaje || 0) * 100
                        ).toFixed(2)}
                        %
                      </td>
                    </tr>
                    <tr>
                      <td>(=) Impuesto Marginal:</td>
                      <td className="num-col">
                        $
                        {fmt(
                          isr_proporcionales_detalle?.impuesto_marginal || 0,
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>(+) Cuota Fija:</td>
                      <td className="num-col">
                        ${fmt(isr_proporcionales_detalle?.cuota_fija || 0)}
                      </td>
                    </tr>
                    <tr className="row-total-isr">
                      <td>(=) ISR PROPORCIONALES:</td>
                      <td className="num-col bold-red">${fmt(isrPropMonto)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grid 2 Columnas: Parametros Fiscales & Vacaciones */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.9rem",
                marginTop: "0.6rem",
              }}
            >
              <div className="gov-card">
                <div className="gov-card-title">
                  PARÁMETROS FISCALES Y EXENCIONES
                </div>
                <div className="gov-flex-row">
                  <span>UMA DIARIA (2026):</span>
                  <strong style={{ color: "#047857" }}>
                    ${fmt(parametros_fiscales?.uma_diaria || 117.31)}
                  </strong>
                </div>
                <div className="gov-flex-row">
                  <span>SALARIO MÍNIMO GENERAL:</span>
                  <strong style={{ color: "#d97706" }}>
                    ${fmt(parametros_fiscales?.smg_diario || 315.04)}
                  </strong>
                </div>

                <div
                  style={{
                    marginTop: "0.65rem",
                    fontWeight: "800",
                    fontSize: "9.5px",
                    color: "#0f172a",
                  }}
                >
                  TOPES EXENTOS (ART. 93 LISR)
                </div>
                <table className="gov-table">
                  <thead>
                    <tr>
                      <th>CONCEPTO</th>
                      <th>TOPES</th>
                      <th style={{ textAlign: "right" }}>EXENTO ($)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parametros_fiscales?.exenciones?.map((ex, idx) => (
                      <tr key={idx}>
                        <td>{ex.concepto}</td>
                        <td>{ex.dias_uma} UMA</td>
                        <td className="num-col">${fmt(ex.importe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="gov-card">
                <div className="gov-card-title">
                  TABLA DE VACACIONES (ART. 76 LFT)
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "0.5rem",
                  }}
                >
                  <table className="gov-table compact-table">
                    <thead>
                      <tr>
                        <th style={{ textAlign: "center" }}>AÑOS</th>
                        <th style={{ textAlign: "center" }}>DÍAS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vacCol1.map((v, idx) => {
                        const esActivo = antiguedad?.dias_vacaciones_base
                          ? v.dias === antiguedad.dias_vacaciones_base
                          : v.anios ===
                            (antiguedad?.anios ? antiguedad.anios + 1 : 1);
                        return (
                          <tr
                            key={idx}
                            className={esActivo ? "row-active" : ""}
                          >
                            <td style={{ textAlign: "center" }}>{v.anios} Y</td>
                            <td
                              style={{
                                textAlign: "center",
                                fontWeight: "bold",
                              }}
                            >
                              {v.dias} D
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <table className="gov-table compact-table">
                    <thead>
                      <tr>
                        <th style={{ textAlign: "center" }}>AÑOS</th>
                        <th style={{ textAlign: "center" }}>DÍAS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vacCol2.map((v, idx) => {
                        const esActivo = antiguedad?.dias_vacaciones_base
                          ? v.dias === antiguedad.dias_vacaciones_base
                          : v.anios ===
                            (antiguedad?.anios ? antiguedad.anios + 1 : 1);
                        return (
                          <tr
                            key={idx}
                            className={esActivo ? "row-active" : ""}
                          >
                            <td style={{ textAlign: "center" }}>{v.anios} Y</td>
                            <td
                              style={{
                                textAlign: "center",
                                fontWeight: "bold",
                              }}
                            >
                              {v.dias} D
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Tarifa Art 96 LISR */}
            <div className="gov-card" style={{ marginTop: "0.6rem" }}>
              <div className="gov-card-title">
                TARIFA DEL ART. 96 LISR PARA CÁLCULO DE PAGOS PROVISIONALES
              </div>
              <table className="gov-table compact-table">
                <thead>
                  <tr>
                    <th style={{ textAlign: "right" }}>LÍMITE INFERIOR</th>
                    <th style={{ textAlign: "right" }}>LÍMITE SUPERIOR</th>
                    <th style={{ textAlign: "right" }}>CUOTA FIJA</th>
                    <th style={{ textAlign: "right" }}>% EXCEDENTE</th>
                  </tr>
                </thead>
                <tbody>
                  {tablaISR.map((t, idx) => (
                    <tr key={idx}>
                      <td className="num-col">
                        ${fmt(parseFloat(t.limite_inferior))}
                      </td>
                      <td className="num-col">
                        ${fmt(parseFloat(t.limite_superior))}
                      </td>
                      <td className="num-col">
                        ${fmt(parseFloat(t.cuota_fija))}
                      </td>
                      <td className="num-col">
                        {(parseFloat(t.porcentaje) * 100).toFixed(2)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==========================================
            HOJA 4: FORMATO OFICIAL DE RECIBO DE INDEMNIZACIÓN Y SEPARACIÓN LABORAL (HOJA 4/6)
           ========================================== */}
        {tieneIndemnizacion && (currentTab === "todas" || currentTab === 4) && (
          <div className="gov-page gov-page-letter gov-page-4">
            <div className="gov-header-with-logos">
              <img
                src="./images/logo_coah.png"
                alt="Gobierno de Coahuila"
                className="header-logo-coah"
              />
              <div className="gov-dep-center">
                <h1>SERVICIOS DE SALUD DE COAHUILA DE ZARAGOZA</h1>
                <h2>DIRECCIÓN DE ADMINISTRACIÓN</h2>
                <h3>SUBDIRECCIÓN DE RECURSOS HUMANOS</h3>
              </div>
              <img
                src="./images/logo_ss.jpg"
                alt="Secretaría de Salud"
                className="header-logo-ss"
              />
            </div>

            <div className="formato-banner-title">
              PAGO POR CONCEPTO DE INDEMNIZACIÓN Y SEPARACIÓN LABORAL (
              {separacionData.dias_indemnizacion ||
                formData.dias_indemnizacion ||
                30}{" "}
              DÍAS)
            </div>

            {/* Datos Generales */}
            <div className="formato-section-card">
              <div className="formato-sec-header">DATOS GENERALES</div>
              <div className="formato-grid">
                <div className="f-item full-row">
                  <span className="f-lbl">DEPENDENCIA:</span>
                  <span className="f-val bold-txt">
                    {formData.organismo || ""}
                  </span>
                </div>
                <div className="f-item span-2">
                  <span className="f-lbl">CENTRO DE TRABAJO:</span>
                  <span className="f-val">{formData.centro_trabajo || ""}</span>
                </div>
                <div className="f-item plaza-box">
                  <span className="f-lbl">PUESTO / CLAVE PLAZA</span>
                  <span className="f-val plaza-code">
                    {puestoClavePlaza}
                  </span>
                </div>
                <div className="f-item span-2">
                  <span className="f-lbl">TIPO DE TRABAJADOR:</span>
                  <span className="f-val bold-txt">
                    {formData.tipo_trabajador || ""}
                  </span>
                </div>
                <div className="f-item">
                  <span className="f-lbl">R.F.C.:</span>
                  <span className="f-val">{formData.rfc || ""}</span>
                </div>
                <div className="f-item full-row">
                  <span className="f-lbl">NOMBRE DEL EX SERVIDOR:</span>
                  <span className="f-val name-highlight">
                    {formData.nombre_completo || ""}
                  </span>
                </div>
                <div className="f-item">
                  <span className="f-lbl">CURP:</span>
                  <span className="f-val">{formData.curp || ""}</span>
                </div>
                <div className="f-item">
                  <span className="f-lbl">FECHA DE INGRESO:</span>
                  <span className="f-val">
                    {formData.fecha_ingreso
                      ? formatPeriodoFecha(formData.fecha_ingreso)
                      : ""}
                  </span>
                </div>
                <div className="f-item">
                  <span className="f-lbl">FECHA DE BAJA:</span>
                  <span className="f-val bold-red-text">
                    {formData.fecha_baja
                      ? formatPeriodoFecha(formData.fecha_baja)
                      : ""}
                  </span>
                </div>
              </div>
            </div>

            {/* Tabla Percepciones por Separacion */}
            <div style={{ marginTop: "0.6rem" }}>
              <div className="formato-sec-header">CONCEPTOS DE SEPARACIÓN</div>
              <table className="formato-table">
                <thead>
                  <tr>
                    <th style={{ width: "35%" }}>DESCRIPCIÓN</th>
                    <th style={{ width: "21%", textAlign: "center" }}>
                      PERIODO / DÍAS
                    </th>
                    <th style={{ width: "14%", textAlign: "right" }}>
                      GRAVADO
                    </th>
                    <th style={{ width: "14%", textAlign: "right" }}>EXENTO</th>
                    <th style={{ width: "16%", textAlign: "right" }}>TOTAL</th>
                  </tr>
                </thead>
                <tbody>
                  {percepcionesSep.map((p, idx) => (
                    <tr key={idx}>
                      <td className="bold-txt">{p.concepto}</td>
                      <td style={{ textAlign: "center", fontSize: "8.5px" }}>
                        {p.concepto.includes("INDEMNIZACION")
                          ? `${separacionData.dias_indemnizacion || formData.dias_indemnizacion || 30} DÍAS`
                          : `DEL ${fechaUltimoAnivFmt} AL ${fechaBajaFmt}`}
                      </td>
                      <td className="num-col">${fmt(p.gravado)}</td>
                      <td className="num-col">
                        {p.exento > 0 ? `$${fmt(p.exento)}` : "-"}
                      </td>
                      <td className="num-col bold-txt">${fmt(p.bruto)}</td>
                    </tr>
                  ))}
                  <tr className="f-row-subtotales">
                    <td
                      colSpan={2}
                      style={{ textAlign: "right", fontWeight: "800" }}
                    >
                      SUBTOTALES SEPARACIÓN:
                    </td>
                    <td className="num-col bold-txt">
                      ${fmt(separacionData.total_separacion_gravado)}
                    </td>
                    <td className="num-col bold-txt">
                      ${fmt(separacionData.total_separacion_exento)}
                    </td>
                    <td className="num-col bold-emerald">
                      ${fmt(separacionData.total_separacion_bruto)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Deducciones por Separacion */}
            <div style={{ marginTop: "0.6rem" }}>
              <div className="formato-sec-header red-header">
                DEDUCCIONES DE SEPARACIÓN
              </div>
              <table className="formato-table deducciones-table">
                <tbody>
                  <tr>
                    <td>
                      I.S.R. DE PAGOS POR SEPARACIÓN (ART. 96 6º PÁRRAFO LISR)
                    </td>
                    <td className="num-col bold-red">
                      {separacionData.isr_indemnizacion > 0
                        ? `$${fmt(separacionData.isr_indemnizacion)}`
                        : "$0.00"}
                    </td>
                  </tr>
                  <tr className="f-row-subtotal-ded">
                    <td style={{ textAlign: "right", fontWeight: "800" }}>
                      SUBTOTAL DEDUCCIONES SEPARACIÓN:
                    </td>
                    <td className="num-col bold-red">
                      ${fmt(separacionData.isr_indemnizacion)}
                    </td>
                  </tr>
                  <tr className="f-row-total-neto">
                    <td
                      style={{
                        textAlign: "right",
                        fontWeight: "900",
                        fontSize: "10.5px",
                      }}
                    >
                      TOTAL NETO A RECIBIR (INDEMNIZACIÓN):
                    </td>
                    <td className="num-col total-neto-val">
                      ${fmt(separacionData.neto_separacion)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Leyenda Legal */}
            <div className="formato-leyenda-card">
              <p>
                RECIBÍ DE LOS SERVICIOS DE SALUD DE COAHUILA DE ZARAGOZA
                (SECRETARÍA DE SALUD) LA CANTIDAD DE:
                <strong
                  style={{
                    color: "#047857",
                    display: "block",
                    margin: "3px 0",
                  }}
                >
                  {separacionData.neto_separacion_letras || totales.neto_letras}
                </strong>
                COMO PAGO ÚNICO Y DEFINITIVO POR CONCEPTO DE INDEMNIZACIÓN
                CONSTITUCIONAL (
                {separacionData.dias_indemnizacion ||
                  formData.dias_indemnizacion ||
                  30}{" "}
                DÍAS) Y DEMÁS PAGOS POR SEPARACIÓN DE LA RELACIÓN LABORAL,
                QUEDANDO DEBIDAMENTE FINIQUITADO CUALQUIER CONCEPTO DERIVADO DE
                LA MISMA.
              </p>
            </div>

            {/* Firmas */}
            <div className="formato-signatures-grid">
              <div className="sig-box-ex">
                <div className="sig-line"></div>
                <span className="sig-lbl">FIRMA DEL EX SERVIDOR PÚBLICO</span>
                <span className="sig-subname">{formData.nombre_completo}</span>
              </div>
              <div className="huella-box">
                <span>HUELLA DIGITAL</span>
              </div>
            </div>

            {/* Autorizaciones */}
            <div className="formato-autorizaciones-card">
              <div className="aut-header">AUTORIZACIONES</div>
              <div className="aut-grid">
                <div className="aut-col">
                  <span className="aut-title">ELABORÓ</span>
                  <div className="aut-space"></div>
                  <strong className="aut-name">
                    {FIRMANTE_ELABORO_NOMBRE}
                  </strong>
                  <span className="aut-role">
                    {FIRMANTE_ELABORO_CARGO}
                  </span>
                </div>
                <div className="aut-col">
                  <span className="aut-title">AUTORIZÓ</span>
                  <div className="aut-space"></div>
                  <strong className="aut-name">
                    {FIRMANTE_AUTORIZO_NOMBRE}
                  </strong>
                  <span className="aut-role">{FIRMANTE_AUTORIZO_CARGO}</span>
                </div>
              </div>
            </div>

            <div className="formato-footer">
              <span>Elaboró: RRHH</span>
              <span className="nota">
                NOTA: Este documento no debe presentar tachaduras ni
                enmendaduras
              </span>
              <span>Autor: LCR</span>
            </div>
          </div>
        )}

        {/* ==========================================
            HOJA 5: DETERMINACIÓN DE I.S.R. POR PAGOS POR SEPARACIÓN (HOJA 5/6)
           ========================================== */}
        {tieneIndemnizacion && (currentTab === "todas" || currentTab === 5) && (
          <div className="gov-page gov-page-letter gov-page-5">
            <div className="gov-header-with-logos">
              <img
                src="./images/logo_coah.png"
                alt="Gobierno de Coahuila"
                className="header-logo-coah"
              />
              <div className="gov-dep-center">
                <h1>DIRECCIÓN GENERAL DE ADMINISTRACIÓN</h1>
                <h2>SUBDIRECCIÓN DE RECURSOS HUMANOS</h2>
                <div className="dictamen-subtitle">
                  DETERMINACIÓN DE I.S.R. PAGOS POR SEPARACIÓN (ART. 96 6º
                  PÁRRAFO LISR)
                </div>
              </div>
              <img
                src="./images/logo_ss.jpg"
                alt="Secretaría de Salud"
                className="header-logo-ss"
              />
            </div>

            <div className="dictamen-meta-card">
              <div className="d-meta-row">
                <div className="d-meta-item span-2">
                  <span className="d-lbl">NOMBRE DEL EX-SERVIDOR PÚBLICO</span>
                  <span className="d-val bold-txt">
                    {formData.nombre_completo || ""}
                  </span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">R.F.C.</span>
                  <span className="d-val">{formData.rfc || ""}</span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">C.U.R.P.</span>
                  <span className="d-val">{formData.curp || ""}</span>
                </div>
              </div>

              <div className="d-meta-row">
                <div className="d-meta-item">
                  <span className="d-lbl">FECHA INGRESO</span>
                  <span className="d-val">{formData.fecha_ingreso || ""}</span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">FECHA BAJA</span>
                  <span className="d-val">{formData.fecha_baja || ""}</span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">ANTIGÜEDAD</span>
                  <span className="d-val">{antiguedadExactaTexto}</span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">AÑOS EXENCIÓN</span>
                  <span className="d-val bold-txt">
                    {antiguedad.anios_servicio_exencion || antiguedad.anios}{" "}
                    AÑOS
                  </span>
                </div>
              </div>

              <div className="d-meta-row">
                <div className="d-meta-item span-2">
                  <span className="d-lbl">ORGANISMO / CENTRO</span>
                  <span className="d-val">
                    {formData.organismo || ""} - {formData.centro_trabajo || ""}
                  </span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">SUELDO DIARIO</span>
                  <span className="d-val">${fmt(sueldos.sueldo_diario)}</span>
                </div>
                <div className="d-meta-item">
                  <span className="d-lbl">INGRESO BRUTO MENSUAL</span>
                  <span className="d-val">
                    ${fmt(sueldos.ingreso_bruto_mensual)}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ marginTop: "0.75rem" }}>
              <div className="dictamen-table-banner">
                CÁLCULO RETENCIÓN I.S.R. POR PAGOS POR SEPARACIÓN
              </div>
              <table className="dictamen-table">
                <thead>
                  <tr>
                    <th>CONCEPTO DE SEPARACIÓN</th>
                    <th style={{ textAlign: "right" }}>IMPORTE BRUTO</th>
                    <th style={{ textAlign: "right" }}>
                      EXENTO (90 UMA X AÑO)
                    </th>
                    <th style={{ textAlign: "right" }}>BASE GRAVABLE</th>
                    <th style={{ textAlign: "right" }}>ISR RETENIDO</th>
                  </tr>
                </thead>
                <tbody>
                  {percepcionesSep.map((p, idx) => (
                    <tr key={idx}>
                      <td className="c-bold">{p.concepto}</td>
                      <td className="num-col">${fmt(p.bruto)}</td>
                      <td className="num-col">${fmt(p.exento)}</td>
                      <td className="num-col">${fmt(p.gravado)}</td>
                      <td className="num-col">
                        ${fmt(idx === 0 ? separacionData.isr_indemnizacion : 0)}
                      </td>
                    </tr>
                  ))}

                  <tr className="d-row-sumas">
                    <td className="c-bold">SUMAS SEPARACIÓN</td>
                    <td className="num-col c-bold">
                      ${fmt(separacionData.total_separacion_bruto)}
                    </td>
                    <td className="num-col c-bold">
                      ${fmt(separacionData.total_separacion_exento)}
                    </td>
                    <td className="num-col c-bold">
                      ${fmt(separacionData.total_separacion_gravado)}
                    </td>
                    <td className="num-col c-bold">
                      ${fmt(separacionData.isr_indemnizacion)}
                    </td>
                  </tr>

                  <tr className="d-row-calc">
                    <td colSpan={4} className="lbl-r">
                      TASA EFECTIVA APLICADA (ART. 96 6º PÁRRAFO LISR):
                    </td>
                    <td className="num-col c-bold">
                      {(separacionData.tasa_efectiva * 100).toFixed(2)}%
                    </td>
                  </tr>

                  <tr className="d-row-total-final">
                    <td colSpan={4} className="lbl-r-total">
                      TOTAL NETO A RECIBIR (INDEMNIZACIÓN):
                    </td>
                    <td className="num-col total-neto-cell">
                      ${fmt(separacionData.neto_separacion)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div
              className="dictamen-signatures"
              style={{ marginTop: "2.25rem" }}
            >
              <div className="sig-column">
                <div className="sig-line"></div>
                <div className="sig-role">ELABORÓ</div>
                <div className="sig-sub">
                  {FIRMANTE_ELABORO_CARGO}
                </div>
                <div className="sig-name">
                  {FIRMANTE_ELABORO_NOMBRE}
                </div>
              </div>
              <div className="sig-column">
                <div className="sig-line"></div>
                <div className="sig-role">AUTORIZA</div>
                <div className="sig-sub">{FIRMANTE_AUTORIZO_CARGO}</div>
                <div className="sig-name">
                  {FIRMANTE_AUTORIZO_NOMBRE}
                </div>
              </div>
            </div>

            <div className="dictamen-vobo" style={{ marginTop: "1.25rem" }}>
              <span className="vobo-badge">Vo.Bo. FINANCIEROS</span>
            </div>
          </div>
        )}

        {/* ==========================================
            HOJA 6: MEMORIA TÉCNICA DE CÁLCULO DE INDEMNIZACIÓN Y PAGOS POR SEPARACIÓN (HOJA 6/6)
           ========================================== */}
        {tieneIndemnizacion && (currentTab === "todas" || currentTab === 6) && (
          <div className="gov-page gov-page-letter gov-page-6">
            <div className="gov-header-with-logos">
              <img
                src="./images/logo_coah.png"
                alt="Gobierno de Coahuila"
                className="header-logo-coah"
              />
              <div className="gov-dep-center">
                <h1>SECRETARÍA DE SALUD DE COAHUILA</h1>
                <h2>SUBDIRECCIÓN DE RECURSOS HUMANOS</h2>
                <h3
                  style={{
                    fontSize: "9.5px",
                    color: "#047857",
                    fontWeight: "bold",
                    margin: "3px 0 0 0",
                  }}
                >
                  MEMORIA TÉCNICA DE CÁLCULO DE INDEMNIZACIÓN Y PAGOS POR
                  SEPARACIÓN
                </h3>
              </div>
              <img
                src="./images/logo_ss.jpg"
                alt="Secretaría de Salud"
                className="header-logo-ss"
              />
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.9rem",
              }}
            >
              <div className="gov-card">
                <div className="gov-card-title">
                  MEMORIA DE PERCEPCIONES POR SEPARACIÓN
                </div>
                <table className="gov-calc-table">
                  <tbody>
                    <tr>
                      <td>Sueldo Diario Base:</td>
                      <td className="num-col">${fmt(sueldos.sueldo_diario)}</td>
                    </tr>
                    <tr>
                      <td>Días de Indemnización:</td>
                      <td className="num-col">
                        {separacionData.dias_indemnizacion ||
                          formData.dias_indemnizacion ||
                          30}{" "}
                        Días
                      </td>
                    </tr>
                    <tr className="row-divider">
                      <td>(=) Indemnización Bruta:</td>
                      <td className="num-col bold-txt">
                        ${fmt(separacionData.indemnizacion_bruto)}
                      </td>
                    </tr>
                    {separacionData.dias_20_bruto > 0 && (
                      <tr>
                        <td>(+) 20 Días por Año (Art. 50):</td>
                        <td className="num-col">
                          ${fmt(separacionData.dias_20_bruto)}
                        </td>
                      </tr>
                    )}
                    {separacionData.prima_antiguedad_bruto > 0 && (
                      <tr>
                        <td>(+) Prima Antigüedad (Art. 162):</td>
                        <td className="num-col">
                          ${fmt(separacionData.prima_antiguedad_bruto)}
                        </td>
                      </tr>
                    )}
                    <tr className="row-total-isr">
                      <td>(=) TOTAL SEPARACIÓN BRUTO:</td>
                      <td className="num-col bold-emerald">
                        ${fmt(separacionData.total_separacion_bruto)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="gov-card">
                <div className="gov-card-title">
                  CÁLCULO DE EXENCIÓN (ART. 93 FRACC. XIII)
                </div>
                <table className="gov-calc-table">
                  <tbody>
                    <tr>
                      <td>UMA Diaria (2026):</td>
                      <td className="num-col">
                        ${fmt(parametros_fiscales?.uma_diaria || 117.31)}
                      </td>
                    </tr>
                    <tr>
                      <td>Exención por Año (90 UMA):</td>
                      <td className="num-col">
                        ${fmt(90 * (parametros_fiscales?.uma_diaria || 117.31))}
                      </td>
                    </tr>
                    <tr>
                      <td>Años de Servicio Exención:</td>
                      <td className="num-col">
                        {antiguedad.anios_servicio_exencion || antiguedad.anios}{" "}
                        Años
                      </td>
                    </tr>
                    <tr className="row-divider">
                      <td>(=) Tope Exento Separación:</td>
                      <td className="num-col bold-txt">
                        ${fmt(separacionData.total_separacion_exento)}
                      </td>
                    </tr>
                    <tr className="row-total-isr">
                      <td>(=) BASE GRAVABLE SEPARACIÓN:</td>
                      <td className="num-col bold-red">
                        ${fmt(separacionData.total_separacion_gravado)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0.9rem",
                marginTop: "0.6rem",
              }}
            >
              <div className="gov-card">
                <div className="gov-card-title">
                  TASA EFECTIVA ART. 96 6º PÁRRAFO
                </div>
                <div className="gov-flex-row">
                  <span>Ingreso Mensual Ordinario:</span>
                  <strong>${fmt(sueldos.ingreso_bruto_mensual)}</strong>
                </div>
                <div className="gov-flex-row">
                  <span>ISR Salario Mensual:</span>
                  <strong style={{ color: "#e11d48" }}>
                    ${fmt(isrOrd.isr)}
                  </strong>
                </div>
                <div className="gov-flex-row">
                  <span>Tasa / Coeficiente Aplicable:</span>
                  <strong style={{ color: "#047857" }}>
                    {(separacionData.tasa_efectiva * 100).toFixed(2)}%
                  </strong>
                </div>
                <div
                  className="gov-flex-row"
                  style={{ borderBottom: "none", marginTop: "4px" }}
                >
                  <span>ISR Retención Separación:</span>
                  <strong style={{ color: "#e11d48", fontSize: "11px" }}>
                    ${fmt(separacionData.isr_indemnizacion)}
                  </strong>
                </div>
              </div>

              <div className="gov-card">
                <div className="gov-card-title">
                  RESUMEN CONSOLIDADO DE COMPENSACIÓN
                </div>
                <div className="gov-flex-row">
                  <span>Neto Finiquito Proporcional (Hojas 1-3):</span>
                  <strong>${fmt(totalesProp.neto_pagar)}</strong>
                </div>
                <div className="gov-flex-row">
                  <span>Neto Indemnización (Hojas 4-6):</span>
                  <strong style={{ color: "#047857" }}>
                    ${fmt(separacionData.neto_separacion)}
                  </strong>
                </div>
                <div
                  className="gov-flex-row"
                  style={{
                    borderBottom: "none",
                    marginTop: "6px",
                    background: "#ecfdf5",
                    padding: "6px",
                    borderRadius: "6px",
                  }}
                >
                  <span style={{ fontWeight: "800", color: "#047857" }}>
                    GRAN TOTAL NETO COMBINADO:
                  </span>
                  <strong style={{ fontSize: "12px", color: "#047857" }}>
                    ${fmt(totales.neto_pagar)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="gov-card" style={{ marginTop: "0.6rem" }}>
              <div className="gov-card-title">FUNDAMENTO LEGAL APLICABLE</div>
              <p
                style={{
                  fontSize: "8.5px",
                  margin: 0,
                  color: "#334155",
                  lineHeight: "1.4",
                }}
              >
                El cálculo de la indemnización constitucional de{" "}
                {separacionData.dias_indemnizacion ||
                  formData.dias_indemnizacion ||
                  30}{" "}
                días y demás prestaciones por separación se realiza con
                fundamento en los Artículos 48 y 50 de la Ley Federal del
                Trabajo. La exención fiscal de 90 UMA por cada año de servicio
                se determina conforme al Art. 93 Fracción XIII de la LISR,
                aplicando la tasa efectiva de retención del Art. 96 6º Párrafo
                de la LISR.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
