import React, { useState, useEffect, useRef } from "react";
import {
  User,
  Briefcase,
  Calendar,
  DollarSign,
  ShieldAlert,
  CheckCircle,
  Save,
  Sparkles,
  RotateCcw,
  Edit,
} from "lucide-react";
import ReceiptPrintView from "./ReceiptPrintView";
import { useAuth } from "../context/AuthContext";
import "./CalculatorForm.css";

const initialFormState = {
  nombre_completo: "",
  rfc: "",
  curp: "",
  organismo: "SERVICIOS DE SALUD DE COAHUILA",
  centro_trabajo: "",
  puesto: "",
  clave_plaza: "",
  tipo_trabajador: "EVENTUAL",
  fecha_ingreso: "",
  fecha_baja: "",
  ingreso_bruto_mensual: "",
  dias_trabajados_anio: "",
  dias_vacaciones_disfrutados: "",
  dias_vacaciones_periodo_anterior: "",
  dias_aguinaldo_disfrutados: "",
  aguinaldo_disfrutado: false,
  dias_prima_vacacional_disfrutados: "",
  prima_vacacional_disfrutada: false,
  aplica_indemnizacion: false,
  dias_indemnizacion: 30,
  incluye_20_dias_anio: false,
  incluye_prima_antiguedad: false,
  viaticos_no_comprobados: "",
  quincenas_no_devengadas: "",
  pension_alimenticia: "",
  otros_descuentos: "",
  guardar_historial: true,
};

export default function CalculatorForm({
  onSaveSuccess,
  editingFiniquitoId,
  onCancelEdit,
}) {
  const { fetchWithAuth } = useAuth();
  const calculationSequence = useRef(0);
  const savedDocument = useRef(null);
  const [formData, setFormData] = useState(initialFormState);
  const [editingFolio, setEditingFolio] = useState("");

  const [calculoRes, setCalculoRes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Estado para el Asistente de Cuadre a Monto Deseado
  const [montoDeseado, setMontoDeseado] = useState("");
  const [tipoMontoDeseado, setTipoMontoDeseado] = useState("NETO");
  const [cuadreLoading, setCuadreLoading] = useState(false);
  const [cuadreMsg, setCuadreMsg] = useState("");

  // Cargar datos para edición cuando cambia editingFiniquitoId
  useEffect(() => {
    savedDocument.current = null;
    if (!editingFiniquitoId) {
      savedDocument.current = null;
      setFormData(initialFormState);
      setEditingFolio("");
      return;
    }

    const cargarFiniquitoExistente = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const res = await fetchWithAuth(
          `/api/finiquitos/${editingFiniquitoId}`,
        );
        if (!res.ok) {
          throw new Error(
            "No se pudo cargar la información del finiquito para editar",
          );
        }
        const data = await res.json();
        const p = data.parametros_calculo || {};
        const fIngreso = p.fecha_ingreso || data.fecha_ingreso || "";
        const fBaja = p.fecha_baja || data.fecha_baja || "";
        const diasAnioVal =
          p.dias_trabajados_anio !== undefined &&
          p.dias_trabajados_anio !== null &&
          p.dias_trabajados_anio !== ""
            ? p.dias_trabajados_anio
            : calcularDiasAnioAuto(fIngreso, fBaja);

        setEditingFolio(data.folio || "");
        setFormData({
          nombre_completo:
            p.nombre_completo || data.empleado?.nombre_completo || "",
          rfc: p.rfc || data.empleado?.rfc || "",
          curp: p.curp || data.empleado?.curp || "",
          organismo:
            p.organismo ||
            data.empleado?.organismo ||
            "SERVICIOS DE SALUD DE COAHUILA",
          centro_trabajo:
            p.centro_trabajo || data.empleado?.centro_trabajo || "",
          puesto: p.puesto || data.empleado?.puesto || "",
          clave_plaza: p.clave_plaza || data.empleado?.clave_plaza || "",
          tipo_trabajador:
            p.tipo_trabajador || data.empleado?.tipo_trabajador || "EVENTUAL",
          fecha_ingreso: fIngreso,
          fecha_baja: fBaja,
          ingreso_bruto_mensual:
            p.ingreso_bruto_mensual !== undefined
              ? p.ingreso_bruto_mensual
              : data.ingreso_bruto_mensual || "",
          dias_trabajados_anio: diasAnioVal !== null ? diasAnioVal : "",
          dias_vacaciones_disfrutados:
            p.dias_vacaciones_disfrutados !== undefined
              ? p.dias_vacaciones_disfrutados
              : "",
          dias_vacaciones_periodo_anterior:
            p.dias_vacaciones_periodo_anterior !== undefined
              ? p.dias_vacaciones_periodo_anterior
              : "",
          dias_aguinaldo_disfrutados:
            p.dias_aguinaldo_disfrutados !== undefined &&
            p.dias_aguinaldo_disfrutados !== 0
              ? p.dias_aguinaldo_disfrutados
              : "",
          aguinaldo_disfrutado: Boolean(p.aguinaldo_disfrutado),
          dias_prima_vacacional_disfrutados:
            p.dias_prima_vacacional_disfrutados !== undefined &&
            p.dias_prima_vacacional_disfrutados !== 0
              ? p.dias_prima_vacacional_disfrutados
              : "",
          prima_vacacional_disfrutada: Boolean(p.prima_vacacional_disfrutada),
          aplica_indemnizacion:
            p.aplica_indemnizacion !== undefined
              ? p.aplica_indemnizacion
              : Boolean(data.aplica_indemnizacion),
          dias_indemnizacion:
            p.dias_indemnizacion !== undefined
              ? p.dias_indemnizacion
              : data.dias_indemnizacion ?? 30,
          incluye_20_dias_anio: Boolean(p.incluye_20_dias_anio),
          incluye_prima_antiguedad: Boolean(p.incluye_prima_antiguedad),
          viaticos_no_comprobados: p.viaticos_no_comprobados || "",
          quincenas_no_devengadas: p.quincenas_no_devengadas || "",
          pension_alimenticia: p.pension_alimenticia || "",
          otros_descuentos: p.otros_descuentos || "",
          guardar_historial: true,
        });
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setLoading(false);
      }
    };

    cargarFiniquitoExistente();
  }, [editingFiniquitoId]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (type === "checkbox") {
      setFormData((prev) => ({ ...prev, [name]: checked }));
      return;
    }

    if (type === "number") {
      setFormData((prev) => ({
        ...prev,
        [name]: value === "" ? "" : parseFloat(value),
      }));
      return;
    }

    if (name === "rfc") {
      const cleaned = value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 13);
      setFormData((prev) => ({ ...prev, rfc: cleaned }));
      return;
    }

    if (name === "curp") {
      const cleaned = value
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 18);
      setFormData((prev) => ({ ...prev, curp: cleaned }));
      return;
    }

    const uppercaseVal =
      typeof value === "string" ? value.toUpperCase() : value;
    setFormData((prev) => ({ ...prev, [name]: uppercaseVal }));
  };

  // Calcula automáticamente los días laborados en el año de la fecha de baja (incluyendo el primer día)
  const calcularDiasAnioAuto = (fechaIngreso, fechaBaja) => {
    if (!fechaIngreso || !fechaBaja) return null;
    try {
      const baja = new Date(fechaBaja + "T00:00:00");
      const ingreso = new Date(fechaIngreso + "T00:00:00");
      if (isNaN(baja.getTime()) || isNaN(ingreso.getTime())) return null;

      const inicioAnio = new Date(baja.getFullYear(), 0, 1); // 1 de enero del año de baja
      // Si el ingreso fue en el mismo año de la baja, contar desde el día de ingreso
      const inicioCalculo = ingreso > inicioAnio ? ingreso : inicioAnio;
      const dias =
        Math.round((baja - inicioCalculo) / (1000 * 60 * 60 * 24)) + 1;
      return dias > 0 ? dias : 0;
    } catch {
      return null;
    }
  };

  // Auto-calcular días del año al cambiar fechas
  useEffect(() => {
    const diasAuto = calcularDiasAnioAuto(
      formData.fecha_ingreso,
      formData.fecha_baja,
    );
    if (diasAuto !== null) {
      setFormData((prev) => ({ ...prev, dias_trabajados_anio: diasAuto }));
    }
  }, [formData.fecha_ingreso, formData.fecha_baja]);

  const ejecutarCalculo = async (sequence) => {
    if (
      !formData.fecha_ingreso ||
      !formData.fecha_baja ||
      !formData.ingreso_bruto_mensual ||
      parseFloat(formData.ingreso_bruto_mensual) <= 0
    ) {
      setCalculoRes(null);
      setErrorMsg("");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const payload = {
        ...formData,
        ingreso_bruto_mensual: parseFloat(formData.ingreso_bruto_mensual) || 0,
        dias_trabajados_anio: formData.dias_trabajados_anio
          ? parseInt(formData.dias_trabajados_anio)
          : null,
        dias_vacaciones_disfrutados:
          parseFloat(formData.dias_vacaciones_disfrutados) || 0,
        dias_vacaciones_periodo_anterior:
          parseFloat(formData.dias_vacaciones_periodo_anterior) || 0,
        dias_aguinaldo_disfrutados: formData.aguinaldo_disfrutado
          ? 0
          : parseFloat(formData.dias_aguinaldo_disfrutados) || 0,
        aguinaldo_disfrutado: Boolean(formData.aguinaldo_disfrutado),
        dias_prima_vacacional_disfrutados: formData.prima_vacacional_disfrutada
          ? 0
          : parseFloat(formData.dias_prima_vacacional_disfrutados) || 0,
        prima_vacacional_disfrutada: Boolean(
          formData.prima_vacacional_disfrutada,
        ),
        viaticos_no_comprobados:
          parseFloat(formData.viaticos_no_comprobados) || 0,
        quincenas_no_devengadas:
          parseFloat(formData.quincenas_no_devengadas) || 0,
        pension_alimenticia: parseFloat(formData.pension_alimenticia) || 0,
        dias_indemnizacion:
          formData.dias_indemnizacion !== "" &&
          formData.dias_indemnizacion !== null &&
          formData.dias_indemnizacion !== undefined
            ? parseFloat(formData.dias_indemnizacion) || 0
            : 30,
        otros_descuentos: parseFloat(formData.otros_descuentos) || 0,
        guardar_historial: false, // Previsualización en vivo sin alterar la BD
      };

      const res = await fetchWithAuth("/api/calculo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Error al calcular finiquito");
      }

      if (sequence === calculationSequence.current) setCalculoRes(data);
    } catch (err) {
      if (sequence === calculationSequence.current) setErrorMsg(err.message);
    } finally {
      if (sequence === calculationSequence.current) setLoading(false);
    }
  };

  // Función que se ejecuta EXCLUSIVAMENTE al hacer clic en Imprimir
  const guardarEnHistorialAlImprimir = async () => {
    if (
      !formData.fecha_ingreso ||
      !formData.fecha_baja ||
      !formData.ingreso_bruto_mensual ||
      parseFloat(formData.ingreso_bruto_mensual) <= 0
    ) {
      throw new Error("Completa las fechas y el sueldo antes de guardar");
    }

    const payload = {
      ...formData,
      ingreso_bruto_mensual: parseFloat(formData.ingreso_bruto_mensual) || 0,
      dias_trabajados_anio: formData.dias_trabajados_anio
        ? parseInt(formData.dias_trabajados_anio)
        : null,
      dias_vacaciones_disfrutados:
        parseFloat(formData.dias_vacaciones_disfrutados) || 0,
      dias_vacaciones_periodo_anterior:
        parseFloat(formData.dias_vacaciones_periodo_anterior) || 0,
      dias_aguinaldo_disfrutados: formData.aguinaldo_disfrutado
        ? 0
        : parseFloat(formData.dias_aguinaldo_disfrutados) || 0,
      aguinaldo_disfrutado: Boolean(formData.aguinaldo_disfrutado),
      dias_prima_vacacional_disfrutados: formData.prima_vacacional_disfrutada
        ? 0
        : parseFloat(formData.dias_prima_vacacional_disfrutados) || 0,
      prima_vacacional_disfrutada: Boolean(
        formData.prima_vacacional_disfrutada,
      ),
      viaticos_no_comprobados:
        parseFloat(formData.viaticos_no_comprobados) || 0,
      quincenas_no_devengadas:
        parseFloat(formData.quincenas_no_devengadas) || 0,
      pension_alimenticia: parseFloat(formData.pension_alimenticia) || 0,
      dias_indemnizacion:
        formData.dias_indemnizacion !== "" &&
        formData.dias_indemnizacion !== null &&
        formData.dias_indemnizacion !== undefined
          ? parseFloat(formData.dias_indemnizacion) || 0
          : 30,
      otros_descuentos: parseFloat(formData.otros_descuentos) || 0,
      guardar_historial: true,
    };

    const fingerprint = JSON.stringify(payload);
    if (savedDocument.current?.fingerprint === fingerprint) return savedDocument.current.data;
    const targetId = editingFiniquitoId || savedDocument.current?.data?.finiquito_id;
    const res = await fetchWithAuth(targetId ? `/api/finiquitos/${targetId}` : "/api/calculo", {
      method: targetId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        data.detail || "Error al registrar/actualizar finiquito al imprimir",
      );
    }

    calculationSequence.current++;
    savedDocument.current = { fingerprint, data };
    setCalculoRes(data);
    if (onSaveSuccess) {
      onSaveSuccess();
    }
    return data;
  };

  // Función para Cuadrar Automáticamente a un Monto Deseado (Cálculo Inverso)
  const handleCuadrarMonto = async () => {
    if (!montoDeseado || parseFloat(montoDeseado) <= 0) {
      setCuadreMsg("⚠️ Ingresa un monto objetivo válido.");
      return;
    }
    if (
      !formData.fecha_ingreso ||
      !formData.fecha_baja ||
      !formData.ingreso_bruto_mensual ||
      parseFloat(formData.ingreso_bruto_mensual) <= 0
    ) {
      setCuadreMsg(
        "⚠️ Completa primero las fechas de ingreso/baja y el sueldo mensual.",
      );
      return;
    }

    setCuadreLoading(true);
    setCuadreMsg("");

    try {
      const payload = {
        monto_objetivo: parseFloat(montoDeseado),
        tipo_objetivo: tipoMontoDeseado,
        fecha_ingreso: formData.fecha_ingreso,
        fecha_baja: formData.fecha_baja,
        ingreso_bruto_mensual: parseFloat(formData.ingreso_bruto_mensual) || 0,
        tipo_trabajador: formData.tipo_trabajador || "EVENTUAL",
        dias_trabajados_anio: formData.dias_trabajados_anio
          ? parseInt(formData.dias_trabajados_anio)
          : null,
        dias_aguinaldo_disfrutados: formData.aguinaldo_disfrutado
          ? 0
          : parseFloat(formData.dias_aguinaldo_disfrutados) || 0,
        aguinaldo_disfrutado: Boolean(formData.aguinaldo_disfrutado),
        dias_prima_vacacional_disfrutados: formData.prima_vacacional_disfrutada
          ? 0
          : parseFloat(formData.dias_prima_vacacional_disfrutados) || 0,
        prima_vacacional_disfrutada: Boolean(
          formData.prima_vacacional_disfrutada,
        ),
        aplica_indemnizacion: formData.aplica_indemnizacion,
        dias_indemnizacion:
          formData.dias_indemnizacion !== "" &&
          formData.dias_indemnizacion !== null &&
          formData.dias_indemnizacion !== undefined
            ? parseFloat(formData.dias_indemnizacion) || 0
            : 30,
        incluye_20_dias_anio: formData.incluye_20_dias_anio,
        incluye_prima_antiguedad: formData.incluye_prima_antiguedad,
        viaticos_no_comprobados:
          parseFloat(formData.viaticos_no_comprobados) || 0,
        quincenas_no_devengadas:
          parseFloat(formData.quincenas_no_devengadas) || 0,
        pension_alimenticia: parseFloat(formData.pension_alimenticia) || 0,
        otros_descuentos: parseFloat(formData.otros_descuentos) || 0,
      };

      const res = await fetchWithAuth("/api/cuadrar-monto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Error al cuadrar monto");
      }

      const antVal = data.dias_vacaciones_periodo_anterior > 0
        ? data.dias_vacaciones_periodo_anterior
        : "";
      const disfVal = data.dias_vacaciones_disfrutados > 0
        ? data.dias_vacaciones_disfrutados
        : "";

      setFormData((prev) => ({
        ...prev,
        dias_vacaciones_periodo_anterior: antVal,
        dias_vacaciones_disfrutados: disfVal,
      }));

      setCalculoRes({ calculo: data.calculo });
      const netoFin = data.monto_obtenido;
      setCuadreMsg(
        `✅ Cuadrado con éxito: Se ajustaron ${data.dias_vacaciones_netos} días de vacaciones totales (Vacaciones + Prima) dando $${netoFin.toLocaleString("es-MX", { minimumFractionDigits: 2 })} en el ${tipoMontoDeseado === "NETO" ? "Neto a pagar" : "Bruto"}.`,
      );
    } catch (err) {
      setCuadreMsg(`⚠️ ${err.message}`);
    } finally {
      setCuadreLoading(false);
    }
  };

  // Recalcular automáticamente al cambiar datos principales
  useEffect(() => {
    const sequence = ++calculationSequence.current;
    setCalculoRes(null);
    const timer = setTimeout(() => ejecutarCalculo(sequence), 300);
    return () => {
      clearTimeout(timer);
      calculationSequence.current++;
    };
  }, [
    formData.tipo_trabajador,
    formData.fecha_ingreso,
    formData.fecha_baja,
    formData.ingreso_bruto_mensual,
    formData.dias_trabajados_anio,
    formData.dias_vacaciones_disfrutados,
    formData.dias_vacaciones_periodo_anterior,
    formData.dias_aguinaldo_disfrutados,
    formData.aguinaldo_disfrutado,
    formData.dias_prima_vacacional_disfrutados,
    formData.prima_vacacional_disfrutada,
    formData.aplica_indemnizacion,
    formData.dias_indemnizacion,
    formData.incluye_20_dias_anio,
    formData.incluye_prima_antiguedad,
    formData.viaticos_no_comprobados,
    formData.quincenas_no_devengadas,
    formData.pension_alimenticia,
    formData.otros_descuentos,
  ]);

  return (
    <div className="calculator-grid">
      {/* Columna Izquierda: Formulario Interactivo */}
      <div className="card">
        <div className="card-header">
          <div className="calculator-card-heading">
            <div className="card-title">
              <User
                className="text-emerald"
                size={18}
                style={{ color: "var(--accent-emerald)" }}
              />
              Datos del Servidor Público y Parámetros
            </div>
            <span className="badge badge-success">Cálculo LISR 2026</span>
          </div>
          <button
            type="button"
            className="btn calculator-clear-header"
            onClick={() => {
              savedDocument.current = null;
              setFormData(initialFormState);
              setCalculoRes(null);
              setErrorMsg("");
              if (onCancelEdit) onCancelEdit();
            }}
          >
            <RotateCcw size={15} />
            Limpiar Formulario
          </button>
        </div>

        {editingFiniquitoId && (
          <div
            className="editing-mode-banner"
            style={{
              background: "rgba(59, 130, 246, 0.12)",
              border: "1px solid rgba(59, 130, 246, 0.3)",
              color: "#60a5fa",
              padding: "0.85rem 1.1rem",
              borderRadius: "10px",
              marginBottom: "1.25rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}
            >
              <Edit size={20} style={{ color: "#3b82f6" }} />
              <div>
                <strong style={{ color: "#ffffff", fontSize: "0.95rem" }}>
                  Modo Edición Activado
                </strong>
                <div style={{ fontSize: "0.8rem", opacity: 0.9 }}>
                  Editando Finiquito Folio:{" "}
                  <span
                    style={{
                      fontFamily: "monospace",
                      fontWeight: "bold",
                      color: "var(--accent-emerald)",
                    }}
                  >
                    {editingFolio}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                savedDocument.current = null;
      setFormData(initialFormState);
                if (onCancelEdit) onCancelEdit();
              }}
              style={{ fontSize: "0.8rem", padding: "0.35rem 0.75rem" }}
            >
              Cancelar Edición
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            style={{
              background: "rgba(244, 63, 94, 0.15)",
              color: "#f43f5e",
              padding: "0.75rem 1rem",
              borderRadius: "8px",
              marginBottom: "1rem",
              fontSize: "0.85rem",
            }}
          >
            <ShieldAlert
              size={16}
              style={{ display: "inline", marginRight: "6px" }}
            />
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ejecutarCalculo(true);
          }}
        >
          <div className="form-grid calculator-form-sections">
            <section className="calculator-section calculator-section-full">
              <div className="calculator-section-heading">
                <User size={15} aria-hidden="true" />
                <h3>Información del trabajador</h3>
              </div>
              <div className="calculator-section-fields worker-fields">
            <div className="form-group calculator-name-field">
              <label>Nombre Completo del Trabajador</label>
              <input
                type="text"
                name="nombre_completo"
                value={formData.nombre_completo}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>R.F.C.</span>
                <span
                  style={{
                    fontSize: "0.75rem",
                    color:
                      formData.rfc.length === 13
                        ? "var(--accent-emerald)"
                        : "var(--text-muted)",
                    fontWeight: formData.rfc.length === 13 ? "bold" : "normal",
                  }}
                >
                  {formData.rfc.length} / 13{" "}
                  {formData.rfc.length === 13 ? "✓ COMPLETO" : "caracteres"}
                </span>
              </label>
              <input
                type="text"
                name="rfc"
                maxLength={13}
                placeholder="EJ: ABCD900101XXX"
                value={formData.rfc}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span>C.U.R.P.</span>
                <span
                  style={{
                    fontSize: "0.75rem",
                    color:
                      formData.curp.length === 18
                        ? "var(--accent-emerald)"
                        : "var(--text-muted)",
                    fontWeight: formData.curp.length === 18 ? "bold" : "normal",
                  }}
                >
                  {formData.curp.length} / 18{" "}
                  {formData.curp.length === 18 ? "✓ COMPLETO" : "caracteres"}
                </span>
              </label>
              <input
                type="text"
                name="curp"
                maxLength={18}
                placeholder="EJ: ABCD900101HDFXXX01"
                value={formData.curp}
                onChange={handleInputChange}
                required
              />
            </div>

              </div>
            </section>

            <section className="calculator-section calculator-section-full">
              <div className="calculator-section-heading">
                <Briefcase size={15} aria-hidden="true" />
                <h3>Información laboral</h3>
              </div>
              <div className="calculator-section-fields employment-fields">
            <div className="form-group">
              <label>Organismo / Dependencia</label>
              <input
                type="text"
                name="organismo"
                value={formData.organismo}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-group">
              <label>Centro de Trabajo</label>
              <input
                type="text"
                name="centro_trabajo"
                value={formData.centro_trabajo}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-group">
              <label>Puesto / Clave Plaza</label>
              <input
                type="text"
                name="puesto"
                value={formData.puesto}
                onChange={handleInputChange}
              />
            </div>

            <div className="form-group">
              <label>Tipo de Trabajador</label>
              <select
                name="tipo_trabajador"
                value={formData.tipo_trabajador}
                onChange={handleInputChange}
              >
                <option value="EVENTUAL">EVENTUAL</option>
                <option value="SINDICALIZADO">SINDICALIZADO</option>
                <option value="HOMOLOGADO">HOMOLOGADO</option>
                <option value="CONFIANZA">CONFIANZA</option>
              </select>
            </div>

              </div>
            </section>

            <div className="calculator-section-row calculator-dates-row">
              <section className="calculator-section">
                <div className="calculator-section-heading">
                  <Calendar size={15} aria-hidden="true" />
                  <h3>Fechas y percepciones</h3>
                </div>
                <div className="calculator-section-fields date-fields">
            <div className="form-group">
              <label>Fecha de Ingreso</label>
              <input
                type="date"
                name="fecha_ingreso"
                value={formData.fecha_ingreso}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Fecha de Baja</label>
              <input
                type="date"
                name="fecha_baja"
                value={formData.fecha_baja}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Ingreso Bruto Mensual ($)</label>
              <input
                type="number"
                step="0.01"
                name="ingreso_bruto_mensual"
                value={formData.ingreso_bruto_mensual}
                onChange={handleInputChange}
                required
              />
            </div>

                </div>
              </section>

              <section className="calculator-section">
                <div className="calculator-section-heading">
                  <Calendar size={15} aria-hidden="true" />
                  <h3>Vacaciones y días pendientes</h3>
                </div>
                <div className="calculator-section-fields vacation-fields">
            <div className="form-group">
              <label
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                Días Laborados en el Año de Baja
                <span
                  style={{
                    fontSize: "0.7rem",
                    background: "rgba(16,185,129,0.2)",
                    color: "var(--accent-emerald)",
                    padding: "1px 7px",
                    borderRadius: "20px",
                    fontWeight: "700",
                  }}
                >
                  AUTO
                </span>
              </label>
              <input
                type="number"
                name="dias_trabajados_anio"
                value={formData.dias_trabajados_anio}
                onChange={handleInputChange}
                style={{ borderColor: "var(--accent-emerald)", opacity: 1 }}
                title="Calculado automáticamente desde las fechas. Puedes ajustarlo manualmente si es necesario."
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                Calculado automáticamente · ajustable manualmente
              </span>
            </div>

            <div className="form-group">
              <label
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                Días Pendientes (Periodo/Año Anterior)
                <span
                  style={{
                    fontSize: "0.7rem",
                    background: "rgba(59, 130, 246, 0.15)",
                    color: "#60a5fa",
                    padding: "1px 7px",
                    borderRadius: "20px",
                    fontWeight: "700",
                  }}
                >
                  SUMA
                </span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                name="dias_vacaciones_periodo_anterior"
                placeholder="0"
                value={formData.dias_vacaciones_periodo_anterior}
                onChange={handleInputChange}
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                Días no disfrutados del periodo o año anterior a sumar
              </span>
            </div>

            <div className="form-group">
              <label
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                Días de Vacaciones Disfrutados
                <span
                  style={{
                    fontSize: "0.7rem",
                    background: "rgba(239,68,68,0.15)",
                    color: "#f87171",
                    padding: "1px 7px",
                    borderRadius: "20px",
                    fontWeight: "700",
                  }}
                >
                  RESTA
                </span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                name="dias_vacaciones_disfrutados"
                placeholder="0"
                value={formData.dias_vacaciones_disfrutados}
                onChange={handleInputChange}
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                Días gozados que se descontarán del acumulado
              </span>

              {calculoRes?.calculo?.antiguedad?.dias_vacaciones !==
                undefined && (
                <div
                  style={{
                    marginTop: "0.5rem",
                    padding: "0.45rem 0.65rem",
                    background: "rgba(16, 185, 129, 0.12)",
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                    borderRadius: "8px",
                    fontSize: "0.75rem",
                    color: "var(--accent-emerald)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <div
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span>Proporcional Año Actual:</span>
                    <strong>
                      {calculoRes.calculo.antiguedad
                        .dias_vacaciones_proporcionales_totales ??
                        calculoRes.calculo.antiguedad.dias_vacaciones}{" "}
                      días
                    </strong>
                  </div>
                  {Boolean(
                    parseFloat(formData.dias_vacaciones_periodo_anterior),
                  ) && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: "#60a5fa",
                      }}
                    >
                      <span>Pendientes Periodo Anterior (+):</span>
                      <strong>
                        {formData.dias_vacaciones_periodo_anterior} días
                      </strong>
                    </div>
                  )}
                  {Boolean(
                    parseFloat(formData.dias_vacaciones_disfrutados),
                  ) && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: "#f87171",
                      }}
                    >
                      <span>Disfrutados (-):</span>
                      <strong>
                        {formData.dias_vacaciones_disfrutados} días
                      </strong>
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      borderTop: "1px solid rgba(16,185,129,0.3)",
                      paddingTop: "2px",
                      marginTop: "2px",
                      fontWeight: "bold",
                    }}
                  >
                    <span>Días Netos a Pagar:</span>
                    <strong
                      style={{ fontSize: "0.88rem", fontFamily: "monospace" }}
                    >
                      {calculoRes.calculo.antiguedad.dias_vacaciones} días
                    </strong>
                  </div>
                </div>
              )}
            </div>
                </div>
              </section>
            </div>

            <section className="calculator-section calculator-section-full">
              <div className="calculator-section-heading">
                <DollarSign size={15} aria-hidden="true" />
                <h3>Aguinaldo y prima vacacional disfrutados</h3>
              </div>
              <div className="calculator-section-fields employment-fields">
            <div className="form-group">
              <label
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                Días de Aguinaldo Disfrutados
                <span
                  style={{
                    fontSize: "0.7rem",
                    background: "rgba(239,68,68,0.15)",
                    color: "#f87171",
                    padding: "1px 7px",
                    borderRadius: "20px",
                    fontWeight: "700",
                  }}
                >
                  RESTA
                </span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                name="dias_aguinaldo_disfrutados"
                placeholder="0"
                disabled={formData.aguinaldo_disfrutado}
                value={
                  formData.aguinaldo_disfrutado
                    ? ""
                    : formData.dias_aguinaldo_disfrutados
                }
                onChange={handleInputChange}
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                Días de aguinaldo ya pagados a descontar (base 40 días/año)
              </span>
            </div>

            <div className="form-group">
              <label>Aguinaldo Completo</label>
              <div
                className="switch-container"
                style={{ padding: "0.65rem 0.85rem", marginTop: 0 }}
              >
                <div>
                  <div className="switch-label" style={{ fontSize: "0.85rem" }}>
                    Aguinaldo completo ya disfrutado / pagado
                  </div>
                  <div className="switch-sub" style={{ fontSize: "0.72rem" }}>
                    Descuenta el 100% del aguinaldo proporcional ($0.00)
                  </div>
                </div>
                <div
                  className={`toggle-switch ${formData.aguinaldo_disfrutado ? "checked" : ""}`}
                  onClick={() =>
                    setFormData((p) => ({
                      ...p,
                      aguinaldo_disfrutado: !p.aguinaldo_disfrutado,
                    }))
                  }
                >
                  <div className="toggle-knob" />
                </div>
              </div>

              {calculoRes?.calculo?.antiguedad?.dias_aguinaldo !== undefined && (
                <div
                  style={{
                    marginTop: "0.5rem",
                    padding: "0.45rem 0.65rem",
                    background: "rgba(16, 185, 129, 0.12)",
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                    borderRadius: "8px",
                    fontSize: "0.75rem",
                    color: "var(--accent-emerald)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <div
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span>Aguinaldo Proporcional:</span>
                    <strong>
                      {calculoRes.calculo.antiguedad
                        .dias_aguinaldo_proporcionales_totales}{" "}
                      días
                    </strong>
                  </div>
                  {formData.aguinaldo_disfrutado ? (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: "#f87171",
                      }}
                    >
                      <span>Aguinaldo Completo Disfrutado (-):</span>
                      <strong>100%</strong>
                    </div>
                  ) : (
                    Boolean(parseFloat(formData.dias_aguinaldo_disfrutados)) && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          color: "#f87171",
                        }}
                      >
                        <span>Días Disfrutados (-):</span>
                        <strong>
                          {formData.dias_aguinaldo_disfrutados} días
                        </strong>
                      </div>
                    )
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      borderTop: "1px solid rgba(16,185,129,0.3)",
                      paddingTop: "2px",
                      marginTop: "2px",
                      fontWeight: "bold",
                    }}
                  >
                    <span>Días Netos de Aguinaldo:</span>
                    <strong
                      style={{ fontSize: "0.88rem", fontFamily: "monospace" }}
                    >
                      {calculoRes.calculo.antiguedad.dias_aguinaldo} días
                    </strong>
                  </div>
                </div>
              )}
            </div>

            <div className="form-group">
              <label
                style={{ display: "flex", alignItems: "center", gap: "6px" }}
              >
                Días de Prima Vacacional Disfrutados
                <span
                  style={{
                    fontSize: "0.7rem",
                    background: "rgba(239,68,68,0.15)",
                    color: "#f87171",
                    padding: "1px 7px",
                    borderRadius: "20px",
                    fontWeight: "700",
                  }}
                >
                  RESTA
                </span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                name="dias_prima_vacacional_disfrutados"
                placeholder="0"
                disabled={formData.prima_vacacional_disfrutada}
                value={
                  formData.prima_vacacional_disfrutada
                    ? ""
                    : formData.dias_prima_vacacional_disfrutados
                }
                onChange={handleInputChange}
              />
              <span
                style={{
                  fontSize: "0.75rem",
                  color: "var(--text-muted)",
                  marginTop: "2px",
                }}
              >
                Días de prima vacacional ya pagados a descontar (25% sobre días netos de vacaciones)
              </span>
            </div>

            <div className="form-group">
              <label>Prima Vacacional Completa</label>
              <div
                className="switch-container"
                style={{ padding: "0.65rem 0.85rem", marginTop: 0 }}
              >
                <div>
                  <div className="switch-label" style={{ fontSize: "0.85rem" }}>
                    Prima vacacional completa ya disfrutada / pagada
                  </div>
                  <div className="switch-sub" style={{ fontSize: "0.72rem" }}>
                    Descuenta el 100% de la prima vacacional ($0.00)
                  </div>
                </div>
                <div
                  className={`toggle-switch ${formData.prima_vacacional_disfrutada ? "checked" : ""}`}
                  onClick={() =>
                    setFormData((p) => ({
                      ...p,
                      prima_vacacional_disfrutada:
                        !p.prima_vacacional_disfrutada,
                    }))
                  }
                >
                  <div className="toggle-knob" />
                </div>
              </div>

              {calculoRes?.calculo?.antiguedad?.dias_prima_vacacional !==
                undefined && (
                <div
                  style={{
                    marginTop: "0.5rem",
                    padding: "0.45rem 0.65rem",
                    background: "rgba(16, 185, 129, 0.12)",
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                    borderRadius: "8px",
                    fontSize: "0.75rem",
                    color: "var(--accent-emerald)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <div
                    style={{ display: "flex", justifyContent: "space-between" }}
                  >
                    <span>Base (Vacaciones Netas):</span>
                    <strong>
                      {calculoRes.calculo.antiguedad.dias_vacaciones} días
                    </strong>
                  </div>
                  {formData.prima_vacacional_disfrutada ? (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: "#f87171",
                      }}
                    >
                      <span>Prima Vacacional Disfrutada (-):</span>
                      <strong>100%</strong>
                    </div>
                  ) : (
                    Boolean(
                      parseFloat(formData.dias_prima_vacacional_disfrutados),
                    ) && (
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          color: "#f87171",
                        }}
                      >
                        <span>Días Disfrutados (-):</span>
                        <strong>
                          {formData.dias_prima_vacacional_disfrutados} días
                        </strong>
                      </div>
                    )
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      borderTop: "1px solid rgba(16,185,129,0.3)",
                      paddingTop: "2px",
                      marginTop: "2px",
                      fontWeight: "bold",
                    }}
                  >
                    <span>Días Netos p/ Prima (25%):</span>
                    <strong
                      style={{ fontSize: "0.88rem", fontFamily: "monospace" }}
                    >
                      {calculoRes.calculo.antiguedad.dias_prima_vacacional} días
                    </strong>
                  </div>
                </div>
              )}
            </div>
              </div>
            </section>

            {/* Widget de Cuadre Automático a Monto Deseado */}
            <div
              className="form-group full-width inverse-calculation-card"
              style={{
                marginTop: "0.4rem",
                marginBottom: "0.4rem",
                padding: "0.85rem 1rem",
                background:
                  "linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(59, 130, 246, 0.08) 100%)",
                border: "1px solid rgba(16, 185, 129, 0.3)",
                borderRadius: "12px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "0.5rem",
                  flexWrap: "wrap",
                  gap: "6px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontWeight: "700",
                    color: "#34d399",
                    fontSize: "0.88rem",
                  }}
                >
                  <Sparkles size={16} />
                  Cuadrar a Monto Final Deseado (Cálculo Inverso)
                </div>
                <span
                  style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}
                >
                  Reparte entre días de vacaciones y prima vacacional
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: "1 1 180px", minWidth: "150px" }}>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Monto final deseado (ej. 18000.00)"
                    value={montoDeseado}
                    onChange={(e) => setMontoDeseado(e.target.value)}
                    style={{
                      padding: "0.5rem 0.75rem",
                      fontSize: "0.9rem",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.15)",
                      background: "rgba(0,0,0,0.25)",
                      color: "#ffffff",
                      width: "100%",
                    }}
                  />
                </div>

                <div style={{ flex: "0 0 auto" }}>
                  <select
                    value={tipoMontoDeseado}
                    onChange={(e) => setTipoMontoDeseado(e.target.value)}
                    style={{
                      padding: "0.5rem 0.65rem",
                      fontSize: "0.82rem",
                      borderRadius: "8px",
                      border: "1px solid rgba(255,255,255,0.15)",
                      background: "rgba(0,0,0,0.3)",
                      color: "#ffffff",
                    }}
                  >
                    <option value="NETO">Neto Final a Pagar</option>
                    <option value="BRUTO">Subtotal Percepciones</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleCuadrarMonto}
                  disabled={cuadreLoading || !montoDeseado}
                  style={{
                    padding: "0.52rem 1.1rem",
                    fontSize: "0.82rem",
                    fontWeight: "bold",
                    background: "var(--accent-emerald)",
                    color: "#0f172a",
                    border: "none",
                    borderRadius: "8px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    transition: "opacity 0.2s",
                    opacity: cuadreLoading || !montoDeseado ? 0.6 : 1,
                  }}
                >
                  {cuadreLoading ? "Cuadrando..." : "✨ Cuadrar Días"}
                </button>
              </div>

              {cuadreMsg && (
                <div
                  style={{
                    marginTop: "0.55rem",
                    padding: "0.4rem 0.6rem",
                    background: cuadreMsg.startsWith("✅")
                      ? "rgba(16, 185, 129, 0.12)"
                      : "rgba(245, 158, 11, 0.12)",
                    borderRadius: "6px",
                    fontSize: "0.78rem",
                    color: cuadreMsg.startsWith("✅") ? "#34d399" : "#fbbf24",
                  }}
                >
                  {cuadreMsg}
                </div>
              )}
            </div>

            {/* Switch de Indemnización */}
            <div className="calculator-section-row calculator-financial-row">
              <section className="calculator-section indemnity-section">
                <div className="calculator-section-heading">
                  <ShieldAlert size={15} aria-hidden="true" />
                  <h3>Indemnización</h3>
                </div>
                <div className="calculator-section-fields indemnity-fields">
            <div className="form-group full-width">
              <div className="switch-container">
                <div>
                  <div className="switch-label">
                    Incluir Separación / Indemnización (Liquidación)
                  </div>
                  <div className="switch-sub">
                    Calcula indemnización constitucional y retención Art. 96 (6º
                    párrafo) en 3 Hojas independientes (6 Hojas Total)
                  </div>
                </div>
                <div
                  className={`toggle-switch ${formData.aplica_indemnizacion ? "checked" : ""}`}
                  onClick={() =>
                    setFormData((p) => ({
                      ...p,
                      aplica_indemnizacion: !p.aplica_indemnizacion,
                    }))
                  }
                >
                  <div className="toggle-knob" />
                </div>
              </div>
            </div>

            {formData.aplica_indemnizacion && (
              <>
                <div className="form-group">
                  <label>Días de Indemnización</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    name="dias_indemnizacion"
                    placeholder="30"
                    value={formData.dias_indemnizacion}
                    onChange={handleInputChange}
                  />
                  <span
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--text-muted)",
                      marginTop: "2px",
                    }}
                  >
                    Días de salario para el cálculo de indemnización
                  </span>
                </div>

                <div
                  className="form-group"
                  style={{ justifyContent: "center" }}
                >
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      name="incluye_prima_antiguedad"
                      checked={formData.incluye_prima_antiguedad}
                      onChange={handleInputChange}
                    />
                    Prima de Antigüedad (12 días/año)
                  </label>
                </div>
              </>
            )}

                </div>
              </section>

              <section className="calculator-section deductions-section">
                <div className="calculator-section-heading">
                  <DollarSign size={15} aria-hidden="true" />
                  <h3>Deducciones y Descuentos Adicionales ($)</h3>
                </div>
                <div className="calculator-section-fields deductions-fields">
            {/* Sección Deducciones Adicionales */}
            <div className="deductions-card">
              <div className="deduction-row">
                <label>Viáticos No Comprobados</label>
                <input
                  type="number"
                  step="0.01"
                  name="viaticos_no_comprobados"
                  value={formData.viaticos_no_comprobados}
                  onChange={handleInputChange}
                />
              </div>

              <div className="deduction-row">
                <label>Quincenas No Devengadas</label>
                <input
                  type="number"
                  step="0.01"
                  name="quincenas_no_devengadas"
                  value={formData.quincenas_no_devengadas}
                  onChange={handleInputChange}
                />
              </div>
            </div>
                </div>
              </section>
            </div>
          </div>

          <div className="calculator-form-footer">
            <div className="calculator-bottom-actions" style={{ display: "flex", gap: "1rem" }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  savedDocument.current = null;
                  setFormData(initialFormState);
                  setCalculoRes(null);
                  setErrorMsg("");
                  if (onCancelEdit) onCancelEdit();
                }}
                style={{
                  background: "rgba(255,255,255,0.05)",
                  color: "var(--text-secondary)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "8px",
                  width: "100%",
                }}
              >
                <RotateCcw size={18} />
                {editingFiniquitoId ? "Cancelar Edición" : "Limpiar Formulario"}
              </button>
            </div>

            <div className="calculator-save-policy">
              🖨️ <strong>Políticas de Guardado:</strong> El finiquito se
              guardará en el Historial al hacer clic en{" "}
              <strong>Imprimir Soporte Completo</strong>. Los nuevos cálculos crean un folio; las ediciones conservan sus versiones anteriores.
            </div>
          </div>
        </form>

        {/* Resumen numérico rápido */}
        {calculoRes && calculoRes.calculo && (
          <div className="summary-box">
            <div className="summary-row">
              <span style={{ color: "var(--text-secondary)" }}>
                Sueldo Diario Base:
              </span>
              <span style={{ fontWeight: "bold" }}>
                $
                {calculoRes.calculo.sueldos.sueldo_diario.toLocaleString(
                  "es-MX",
                  { minimumFractionDigits: 2 },
                )}
              </span>
            </div>
            <div className="summary-row">
              <span style={{ color: "var(--text-secondary)" }}>
                Subtotal Percepciones:
              </span>
              <span
                style={{ color: "var(--text-primary)", fontWeight: "bold" }}
              >
                $
                {calculoRes.calculo.totales.subtotal_percepciones.toLocaleString(
                  "es-MX",
                  { minimumFractionDigits: 2 },
                )}
              </span>
            </div>
            <div className="summary-row">
              <span style={{ color: "var(--text-secondary)" }}>
                Total ISR Retenido:
              </span>
              <span style={{ color: "var(--accent-rose)", fontWeight: "bold" }}>
                -$
                {calculoRes.calculo.totales.total_isr_retencion.toLocaleString(
                  "es-MX",
                  { minimumFractionDigits: 2 },
                )}
              </span>
            </div>
            <div className="summary-row total">
              <span>NETO A PAGAR:</span>
              <span>
                $
                {calculoRes.calculo.totales.neto_pagar.toLocaleString("es-MX", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Columna Derecha: Vista Previa del Recibo Oficial */}
      <div>
        <ReceiptPrintView
          calculoData={calculoRes}
          formData={formData}
          onPrintSave={guardarEnHistorialAlImprimir}
        />
      </div>
    </div>
  );
}
