from decimal import Decimal, ROUND_HALF_UP, ROUND_DOWN
from datetime import date
from typing import Dict, Any, List, Optional
from app.services.numero_a_letras import numero_a_letras

# Valores por defecto para ejercicio fiscal 2026 (según Excel)
UMA_DEFAULT = Decimal("117.31")
SMG_DEFAULT = Decimal("315.04")

TABLA_ISR_DEFAULT = [
    {
        "limite_inferior": "0.01",
        "limite_superior": "844.59",
        "cuota_fija": "0.00",
        "porcentaje": "0.0192",
    },
    {
        "limite_inferior": "844.60",
        "limite_superior": "7168.51",
        "cuota_fija": "16.22",
        "porcentaje": "0.0640",
    },
    {
        "limite_inferior": "7168.52",
        "limite_superior": "12598.02",
        "cuota_fija": "420.95",
        "porcentaje": "0.1088",
    },
    {
        "limite_inferior": "12598.03",
        "limite_superior": "14644.64",
        "cuota_fija": "1011.68",
        "porcentaje": "0.1600",
    },
    {
        "limite_inferior": "14644.65",
        "limite_superior": "17533.64",
        "cuota_fija": "1339.14",
        "porcentaje": "0.1792",
    },
    {
        "limite_inferior": "17533.65",
        "limite_superior": "35362.83",
        "cuota_fija": "1856.84",
        "porcentaje": "0.2136",
    },
    {
        "limite_inferior": "35362.84",
        "limite_superior": "55736.68",
        "cuota_fija": "5665.16",
        "porcentaje": "0.2352",
    },
    {
        "limite_inferior": "55736.69",
        "limite_superior": "106410.50",
        "cuota_fija": "10457.09",
        "porcentaje": "0.3000",
    },
    {
        "limite_inferior": "106410.51",
        "limite_superior": "141880.66",
        "cuota_fija": "25659.23",
        "porcentaje": "0.3200",
    },
    {
        "limite_inferior": "141880.67",
        "limite_superior": "425641.99",
        "cuota_fija": "37009.69",
        "porcentaje": "0.3400",
    },
    {
        "limite_inferior": "425642.00",
        "limite_superior": "999999999.00",
        "cuota_fija": "133488.54",
        "porcentaje": "0.3500",
    },
]

TABLA_VACACIONES_DEFAULT = [
    {"anios": 1, "dias": 12},
    {"anios": 2, "dias": 14},
    {"anios": 3, "dias": 16},
    {"anios": 4, "dias": 18},
    {"anios": 5, "dias": 20},
    {"anios": 6, "dias": 22},
    {"anios": 7, "dias": 22},
    {"anios": 8, "dias": 22},
    {"anios": 9, "dias": 22},
    {"anios": 10, "dias": 22},
    {"anios": 11, "dias": 24},
    {"anios": 12, "dias": 24},
    {"anios": 13, "dias": 24},
    {"anios": 14, "dias": 24},
    {"anios": 15, "dias": 24},
    {"anios": 16, "dias": 26},
    {"anios": 17, "dias": 26},
    {"anios": 18, "dias": 26},
    {"anios": 19, "dias": 26},
    {"anios": 20, "dias": 26},
    {"anios": 21, "dias": 28},
    {"anios": 22, "dias": 28},
    {"anios": 23, "dias": 28},
    {"anios": 24, "dias": 28},
    {"anios": 25, "dias": 28},
    {"anios": 26, "dias": 30},
    {"anios": 27, "dias": 30},
    {"anios": 28, "dias": 30},
    {"anios": 29, "dias": 30},
    {"anios": 30, "dias": 30},
]


def calcular_antiguedad_fechas(fecha_ingreso: date, fecha_baja: date):
    anios = fecha_baja.year - fecha_ingreso.year
    meses = fecha_baja.month - fecha_ingreso.month
    if fecha_baja.day < fecha_ingreso.day:
        meses -= 1
    if meses < 0:
        anios -= 1
        meses += 12
    dias_totales = (fecha_baja - fecha_ingreso).days + 1
    return anios, meses, dias_totales


def _eventual_menor_un_anio(fecha_ingreso: date, fecha_baja: date) -> bool:
    try:
        aniversario = date(
            fecha_ingreso.year + 1, fecha_ingreso.month, fecha_ingreso.day
        )
    except ValueError:
        # Criterio provisional pendiente de confirmación laboral para años no bisiestos.
        aniversario = date(fecha_ingreso.year + 1, 3, 1)
    return fecha_baja < aniversario


def obtener_dias_vacaciones(
    anios_servicio: float, tabla_vacaciones: List[Dict[str, Any]] = None
) -> int:
    if not tabla_vacaciones:
        tabla_vacaciones = TABLA_VACACIONES_DEFAULT

    anios_int = int(anios_servicio)
    if anios_int < 1:
        return 12

    for item in sorted(tabla_vacaciones, key=lambda x: x["anios"]):
        if item["anios"] == anios_int:
            return item["dias"]

    if anios_int > 30:
        return 32
    return 12


def calcular_vacaciones_proporcionales(
    fecha_ingreso: date,
    fecha_baja: date,
    tipo_trabajador: str = "EVENTUAL",
    dias_trabajados_anio: Optional[int] = None,
    tabla_vacaciones: List[Dict[str, Any]] = None,
):
    tipo_norm = (tipo_trabajador or "EVENTUAL").upper().strip()

    # 1. Normativa para Personal SINDICALIZADO, DE CONFIANZA y HOMOLOGADO
    if tipo_norm in ["SINDICALIZADO", "CONFIANZA", "BASE", "SINDICALIZADA", "HOMOLOGADO", "HOMOLOGADA"]:
        dias_base = 20
        # Requisito de antigüedad acumulada total: 6 meses y 1 día (>= 183 días transcurridos)
        dias_antiguedad_totales = (fecha_baja - fecha_ingreso).days

        anios = fecha_baja.year - fecha_ingreso.year
        meses = fecha_baja.month - fecha_ingreso.month
        dias = fecha_baja.day - fecha_ingreso.day
        if dias < 0:
            meses -= 1
        if meses < 0:
            anios -= 1
            meses += 12

        cumple_minimo = (
            (anios > 0)
            or (meses > 6)
            or (meses == 6 and fecha_baja.day > fecha_ingreso.day)
            or (dias_antiguedad_totales >= 183)
        )

        if not cumple_minimo:
            return Decimal("0.00"), 0, dias_base, fecha_ingreso

        if dias_trabajados_anio is None:
            inicio_anio_baja = date(fecha_baja.year, 1, 1)
            inicio_calculo = (
                fecha_ingreso if fecha_ingreso > inicio_anio_baja else inicio_anio_baja
            )
            dias_trabajados_anio = (fecha_baja - inicio_calculo).days + 1
        else:
            inicio_calculo = (
                fecha_ingreso
                if fecha_ingreso > date(fecha_baja.year, 1, 1)
                else date(fecha_baja.year, 1, 1)
            )

        dias_vacaciones_proporcionales = (
            (Decimal("20") * Decimal(str(dias_trabajados_anio))) / Decimal("365")
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        meses_redondeados = round(dias_trabajados_anio / 30.0)
        return (
            dias_vacaciones_proporcionales,
            meses_redondeados,
            dias_base,
            inicio_calculo,
        )

    if tipo_norm == "EVENTUAL" and _eventual_menor_un_anio(
        fecha_ingreso, fecha_baja
    ):
        return Decimal("0.00"), 0.0, 0, fecha_ingreso

    # 2. Normativa para Personal EVENTUAL (LFT por Años Cumplidos)
    # Años cumplidos
    anios_cumplidos = fecha_baja.year - fecha_ingreso.year
    if (fecha_baja.month, fecha_baja.day) < (fecha_ingreso.month, fecha_ingreso.day):
        anios_cumplidos -= 1
    if anios_cumplidos < 0:
        anios_cumplidos = 0

    # Fecha del último aniversario cumplido
    try:
        ultimo_aniversario = date(
            fecha_ingreso.year + anios_cumplidos, fecha_ingreso.month, fecha_ingreso.day
        )
    except ValueError:
        ultimo_aniversario = date(
            fecha_ingreso.year + anios_cumplidos, fecha_ingreso.month, 28
        )

    # Meses y días transcurridos desde el último aniversario
    meses = (fecha_baja.year - ultimo_aniversario.year) * 12 + (
        fecha_baja.month - ultimo_aniversario.month
    )
    dias = fecha_baja.day - ultimo_aniversario.day

    if dias < 0:
        meses -= 1
        import calendar

        prev_month = fecha_baja.month - 1 if fecha_baja.month > 1 else 12
        prev_year = fecha_baja.year if fecha_baja.month > 1 else fecha_baja.year - 1
        dias_mes_anterior = calendar.monthrange(prev_year, prev_month)[1]
        dias += dias_mes_anterior

    # Expresar en meses exactos (topado a 12 meses, sin redondeo a mes entero)
    meses_exactos = min(
        Decimal("12"),
        max(Decimal("0"), Decimal(str(meses)) + (Decimal(str(dias)) / Decimal("30"))),
    )

    # Días de vacaciones que corresponden al año de servicio en curso (Año N + 1)
    ano_en_curso = anios_cumplidos + 1
    dias_base = obtener_dias_vacaciones(ano_en_curso, tabla_vacaciones)

    dias_vacaciones_proporcionales = (
        (Decimal(str(dias_base)) * meses_exactos) / Decimal("12")
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    return (
        dias_vacaciones_proporcionales,
        float(meses_exactos),
        dias_base,
        ultimo_aniversario,
    )


def calcular_isr_art96_detalle(
    monto_base: Decimal, tabla_isr: List[Dict[str, Any]] = None
) -> Dict[str, Any]:
    if not tabla_isr:
        tabla_isr = TABLA_ISR_DEFAULT

    monto_base = monto_base.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if monto_base <= Decimal("0.01"):
        return {
            "base": round(float(monto_base), 2),
            "limite_inferior": 0.0,
            "excedente": 0.0,
            "porcentaje": 0.0,
            "impuesto_marginal": 0.0,
            "cuota_fija": 0.0,
            "isr": 0.0,
        }

    monto_base_val = monto_base
    tramo_encontrado = None

    for tramo in tabla_isr:
        lim_inf = Decimal(str(tramo["limite_inferior"]))
        lim_sup = Decimal(str(tramo["limite_superior"]))
        if lim_inf <= monto_base_val <= lim_sup:
            tramo_encontrado = tramo
            break

    if not tramo_encontrado:
        raise ValueError("La tabla ISR no cubre el importe calculado")

    lim_inf = Decimal(str(tramo_encontrado["limite_inferior"]))
    cuota_fija = Decimal(str(tramo_encontrado["cuota_fija"]))
    pct = Decimal(str(tramo_encontrado["porcentaje"]))

    excedente = monto_base - lim_inf
    impuesto_marginal = excedente * pct
    isr_total = (impuesto_marginal + cuota_fija).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    return {
        "base": round(float(monto_base), 2),
        "limite_inferior": round(float(lim_inf), 2),
        "excedente": round(float(excedente), 2),
        "porcentaje": round(float(pct), 4),
        "impuesto_marginal": round(float(impuesto_marginal), 2),
        "cuota_fija": round(float(cuota_fija), 2),
        "isr": round(float(isr_total), 2),
    }


def calcular_isr_art96(
    monto_base: Decimal, tabla_isr: List[Dict[str, Any]] = None
) -> Decimal:
    det = calcular_isr_art96_detalle(monto_base, tabla_isr)
    return Decimal(str(det["isr"]))


def calcular_finiquito(
    fecha_ingreso: date,
    fecha_baja: date,
    ingreso_bruto_mensual: Decimal,
    tipo_trabajador: str = "EVENTUAL",
    aplica_indemnizacion: bool = False,
    dias_indemnizacion: float = 30.0,
    incluye_20_dias_anio: bool = False,
    incluye_prima_antiguedad: bool = False,
    dias_trabajados_anio: Optional[int] = None,
    dias_vacaciones_disfrutados: Decimal = Decimal("0.00"),
    dias_vacaciones_periodo_anterior: Decimal = Decimal("0.00"),
    dias_aguinaldo_disfrutados: Decimal = Decimal("0.00"),
    aguinaldo_disfrutado: bool = False,
    dias_prima_vacacional_disfrutados: Decimal = Decimal("0.00"),
    prima_vacacional_disfrutada: bool = False,
    viaticos_no_comprobados: Decimal = Decimal("0.00"),
    quincenas_no_devengadas: Decimal = Decimal("0.00"),
    pension_alimenticia: Decimal = Decimal("0.00"),
    otros_descuentos: Decimal = Decimal("0.00"),
    uma_diaria: Decimal = UMA_DEFAULT,
    smg_diario: Decimal = SMG_DEFAULT,
    tabla_isr: List[Dict[str, Any]] = None,
    tabla_vacaciones: List[Dict[str, Any]] = None,
) -> Dict[str, Any]:

    if fecha_baja < fecha_ingreso:
        raise ValueError("La fecha de baja no puede ser anterior al ingreso")
    if not ingreso_bruto_mensual.is_finite() or ingreso_bruto_mensual <= 0:
        raise ValueError("El ingreso mensual debe ser positivo y finito")
    for valor in (dias_vacaciones_disfrutados, dias_vacaciones_periodo_anterior, dias_aguinaldo_disfrutados,
                  dias_prima_vacacional_disfrutados, dias_indemnizacion, viaticos_no_comprobados,
                  quincenas_no_devengadas, pension_alimenticia, otros_descuentos):
        if not Decimal(str(valor)).is_finite() or Decimal(str(valor)) < 0:
            raise ValueError("Los importes y días no pueden ser negativos ni infinitos")
    if dias_trabajados_anio is not None and not 0 <= dias_trabajados_anio <= 366:
        raise ValueError("Los días del año deben estar entre 0 y 366")

    # 1. Antigüedad
    anios, meses, dias_totales = calcular_antiguedad_fechas(fecha_ingreso, fecha_baja)
    eventual_menor_un_anio = (
        (tipo_trabajador or "EVENTUAL").upper().strip() == "EVENTUAL"
        and _eventual_menor_un_anio(fecha_ingreso, fecha_baja)
    )

    anios_fraccionados = Decimal(str(round(anios + (meses / 12.0), 2)))
    dias_vac_prop, meses_vac_red, dias_vac_base, fecha_ult_aniv = (
        calcular_vacaciones_proporcionales(
            fecha_ingreso=fecha_ingreso,
            fecha_baja=fecha_baja,
            tipo_trabajador=tipo_trabajador,
            dias_trabajados_anio=dias_trabajados_anio,
            tabla_vacaciones=tabla_vacaciones,
        )
    )

    dias_vac_disfrutados_dec = Decimal(str(dias_vacaciones_disfrutados or 0))
    dias_vac_anterior_dec = Decimal(str(dias_vacaciones_periodo_anterior or 0))
    dias_vacaciones_brutas_totales = dias_vac_prop + dias_vac_anterior_dec
    if eventual_menor_un_anio:
        dias_vacaciones_netas = Decimal("0.0000")
    else:
        dias_vacaciones_netas = max(
            Decimal("0.00"),
            dias_vacaciones_brutas_totales - dias_vac_disfrutados_dec,
        ).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
    dias_vacaciones = dias_vacaciones_netas

    # Regla de redondeo de años de servicio para exenciones
    anios_servicio_exencion = anios + (1 if meses > 6 else 0)

    # 2. Sueldos e Integración
    sueldo_diario = (ingreso_bruto_mensual / Decimal("30")).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    prop_aguinaldo = Decimal("15") / Decimal("365")
    prop_prima_vac = (Decimal(str(dias_vacaciones)) * Decimal("0.25")) / Decimal("365")
    factor_integracion = (Decimal("1") + prop_aguinaldo + prop_prima_vac).quantize(
        Decimal("0.0001"), rounding=ROUND_HALF_UP
    )
    salario_diario_integrado = (sueldo_diario * factor_integracion).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    # 3. Días en el año de baja
    if dias_trabajados_anio is None:
        inicio_anio_baja = date(fecha_baja.year, 1, 1)
        if fecha_ingreso > inicio_anio_baja:
            inicio_calculo_anio = fecha_ingreso
        else:
            inicio_calculo_anio = inicio_anio_baja
        dias_trabajados_anio = (fecha_baja - inicio_calculo_anio).days + 1

    # 4. Proporcionales (Percepciones)
    # Aguinaldo
    dias_aguinaldo_prop_exact = (
        Decimal("40") * Decimal(str(dias_trabajados_anio))
    ) / Decimal("365")
    dias_aguinaldo_prop = dias_aguinaldo_prop_exact.quantize(
        Decimal("0.0001"), rounding=ROUND_HALF_UP
    )
    dias_aguinaldo_disf_dec = Decimal(str(dias_aguinaldo_disfrutados or 0))
    if aguinaldo_disfrutado:
        dias_aguinaldo_disfrutados_efectivos = dias_aguinaldo_prop
        dias_aguinaldo_netos = Decimal("0.0000")
        aguinaldo_bruto = Decimal("0.00")
    elif dias_aguinaldo_disf_dec > Decimal("0.00"):
        dias_aguinaldo_netos_exact = max(
            Decimal("0.00"), dias_aguinaldo_prop_exact - dias_aguinaldo_disf_dec
        )
        dias_aguinaldo_disfrutados_efectivos = dias_aguinaldo_disf_dec.quantize(
            Decimal("0.0001"), rounding=ROUND_HALF_UP
        )
        dias_aguinaldo_netos = dias_aguinaldo_netos_exact.quantize(
            Decimal("0.0001"), rounding=ROUND_HALF_UP
        )
        aguinaldo_bruto = (sueldo_diario * dias_aguinaldo_netos_exact).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    else:
        dias_aguinaldo_disfrutados_efectivos = Decimal("0.0000")
        dias_aguinaldo_netos = dias_aguinaldo_prop
        aguinaldo_bruto = (
            ((sueldo_diario * Decimal("40")) / Decimal("365"))
            * Decimal(str(dias_trabajados_anio))
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    tope_exento_aguinaldo = (Decimal("30") * uma_diaria).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    aguinaldo_exento = min(aguinaldo_bruto, tope_exento_aguinaldo).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    aguinaldo_gravado = max(
        Decimal("0.00"), aguinaldo_bruto - aguinaldo_exento
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    # Vacaciones (Proporcionales exactos más periodo anterior menos días disfrutados)
    vacaciones_bruto = (sueldo_diario * Decimal(str(dias_vacaciones))).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    vacaciones_exento = Decimal("0.00")
    vacaciones_gravado = vacaciones_bruto

    # Prima Vacacional
    dias_prima_vac_disf_dec = Decimal(str(dias_prima_vacacional_disfrutados or 0))
    if prima_vacacional_disfrutada:
        dias_prima_vac_disfrutados_efectivos = dias_vacaciones
        dias_prima_vac_netos = Decimal("0.0000")
        prima_vac_bruto = Decimal("0.00")
    elif dias_prima_vac_disf_dec > Decimal("0.00"):
        dias_prima_vac_netos = max(
            Decimal("0.00"), dias_vacaciones - dias_prima_vac_disf_dec
        ).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)
        dias_prima_vac_disfrutados_efectivos = dias_prima_vac_disf_dec.quantize(
            Decimal("0.0001"), rounding=ROUND_HALF_UP
        )
        prima_vac_bruto = (
            sueldo_diario * dias_prima_vac_netos * Decimal("0.25")
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    else:
        dias_prima_vac_disfrutados_efectivos = Decimal("0.0000")
        dias_prima_vac_netos = dias_vacaciones
        prima_vac_bruto = (vacaciones_bruto * Decimal("0.25")).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    tope_exento_prima_vac = (Decimal("15") * uma_diaria).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    prima_vac_exento = min(prima_vac_bruto, tope_exento_prima_vac).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    prima_vac_gravado = max(
        Decimal("0.00"), prima_vac_bruto - prima_vac_exento
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    subtotal_percepciones_proporcionales = (
        aguinaldo_bruto + vacaciones_bruto + prima_vac_bruto
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    subtotal_exento_proporcionales = (
        aguinaldo_exento + vacaciones_exento + prima_vac_exento
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    subtotal_gravado_proporcionales = (
        aguinaldo_gravado + vacaciones_gravado + prima_vac_gravado
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    # 5. ISR sobre Proporcionales (Art. 96 LISR)
    isr_proporcionales_det = calcular_isr_art96_detalle(
        subtotal_gravado_proporcionales, tabla_isr
    )
    isr_proporcionales = Decimal(str(isr_proporcionales_det["isr"]))

    isr_ordinario_det = calcular_isr_art96_detalle(ingreso_bruto_mensual, tabla_isr)

    # 6. Liquidación / Separación (Indemnización Opcional)
    indemnizacion_bruto = Decimal("0.00")
    dias_20_bruto = Decimal("0.00")
    prima_antiguedad_bruto = Decimal("0.00")

    total_separacion_bruto = Decimal("0.00")
    total_separacion_exento = Decimal("0.00")
    total_separacion_gravado = Decimal("0.00")
    isr_indemnizacion = Decimal("0.00")
    tasa_porcentaje = Decimal("0.0000")

    if aplica_indemnizacion:
        indemnizacion_bruto = (
            sueldo_diario * Decimal(str(dias_indemnizacion))
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        if incluye_20_dias_anio:
            dias_20_bruto = (
                Decimal("20") * Decimal(str(anios_fraccionados)) * sueldo_diario
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        if incluye_prima_antiguedad:
            tope_smg = Decimal("2") * smg_diario
            sueldo_base_prima = min(sueldo_diario, tope_smg)
            prima_antiguedad_bruto = (
                Decimal("12") * Decimal(str(anios_fraccionados)) * sueldo_base_prima
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        total_separacion_bruto = (
            indemnizacion_bruto + dias_20_bruto + prima_antiguedad_bruto
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        tope_exento_separacion = (
            Decimal("90") * uma_diaria * Decimal(str(anios_servicio_exencion))
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        total_separacion_exento = min(
            total_separacion_bruto, tope_exento_separacion
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        total_separacion_gravado = max(
            Decimal("0.00"), total_separacion_bruto - total_separacion_exento
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        # Tasa Efectiva (Art. 96 6º párrafo)
        isr_sueldo_mensual = Decimal(str(isr_ordinario_det["isr"]))
        coeficiente = (
            isr_sueldo_mensual / ingreso_bruto_mensual
        ).quantize(Decimal("0.0001"), rounding=ROUND_DOWN)
        tasa_porcentaje = coeficiente

        isr_indemnizacion = (total_separacion_gravado * tasa_porcentaje).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

    # 7. Totales Consolidados
    total_percepciones = (
        subtotal_percepciones_proporcionales + total_separacion_bruto
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total_exento = (subtotal_exento_proporcionales + total_separacion_exento).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    total_gravado = (
        subtotal_gravado_proporcionales + total_separacion_gravado
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    total_isr = (isr_proporcionales + isr_indemnizacion).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    total_descuentos_adicionales = (
        viaticos_no_comprobados
        + quincenas_no_devengadas
        + pension_alimenticia
        + otros_descuentos
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total_deducciones = (total_isr + total_descuentos_adicionales).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )

    neto_pagar = (total_percepciones - total_deducciones).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    neto_letras_str = numero_a_letras(neto_pagar)

    neto_separacion = max(Decimal("0.00"), total_separacion_bruto - isr_indemnizacion)
    neto_proporcionales = max(
        Decimal("0.00"),
        subtotal_percepciones_proporcionales - isr_proporcionales - total_descuentos_adicionales,
    )

    # Estructura del resultado
    detalles = [
        {
            "concepto": "AGUINALDO",
            "bruto": round(float(aguinaldo_bruto), 2),
            "exento": round(float(aguinaldo_exento), 2),
            "gravado": round(float(aguinaldo_gravado), 2),
            "tipo": "PERCEPCION",
        },
        {
            "concepto": "VACACIONES",
            "bruto": round(float(vacaciones_bruto), 2),
            "exento": round(float(vacaciones_exento), 2),
            "gravado": round(float(vacaciones_gravado), 2),
            "tipo": "PERCEPCION",
        },
        {
            "concepto": "PRIMA VACACIONAL",
            "bruto": round(float(prima_vac_bruto), 2),
            "exento": round(float(prima_vac_exento), 2),
            "gravado": round(float(prima_vac_gravado), 2),
            "tipo": "PERCEPCION",
        },
    ]

    if aplica_indemnizacion:
        if indemnizacion_bruto > 0:
            detalles.append(
                {
                    "concepto": "INDEMNIZACION CONSTITUCIONAL",
                    "bruto": round(float(indemnizacion_bruto), 2),
                    "exento": round(float(total_separacion_exento), 2),
                    "gravado": round(float(total_separacion_gravado), 2),
                    "tipo": "PERCEPCION",
                }
            )
        if dias_20_bruto > 0:
            detalles.append(
                {
                    "concepto": "20 DIAS POR AÑO (ART. 50 LFT)",
                    "bruto": round(float(dias_20_bruto), 2),
                    "exento": 0.0,
                    "gravado": round(float(dias_20_bruto), 2),
                    "tipo": "PERCEPCION",
                }
            )
        if prima_antiguedad_bruto > 0:
            detalles.append(
                {
                    "concepto": "PRIMA DE ANTIGÜEDAD (ART. 162 LFT)",
                    "bruto": round(float(prima_antiguedad_bruto), 2),
                    "exento": 0.0,
                    "gravado": round(float(prima_antiguedad_bruto), 2),
                    "tipo": "PERCEPCION",
                }
            )

    # Deducciones
    detalles.append(
        {
            "concepto": "I.S.R. DE PROPORCIONALES",
            "bruto": round(float(isr_proporcionales), 2),
            "exento": 0.0,
            "gravado": 0.0,
            "tipo": "DEDUCCION",
        }
    )
    if isr_indemnizacion > 0:
        detalles.append(
            {
                "concepto": "I.S.R. DE PAGOS POR SEPARACION",
                "bruto": round(float(isr_indemnizacion), 2),
                "exento": 0.0,
                "gravado": 0.0,
                "tipo": "DEDUCCION",
            }
        )
    if viaticos_no_comprobados > 0:
        detalles.append(
            {
                "concepto": "VIATICOS NO COMPROBADOS",
                "bruto": round(float(viaticos_no_comprobados), 2),
                "exento": 0.0,
                "gravado": 0.0,
                "tipo": "DEDUCCION",
            }
        )
    if quincenas_no_devengadas > 0:
        detalles.append(
            {
                "concepto": "QUINCENAS COBRADAS Y NO DEVENGADAS",
                "bruto": round(float(quincenas_no_devengadas), 2),
                "exento": 0.0,
                "gravado": 0.0,
                "tipo": "DEDUCCION",
            }
        )
    if pension_alimenticia > 0:
        detalles.append(
            {
                "concepto": "PENSION ALIMENTICIA",
                "bruto": round(float(pension_alimenticia), 2),
                "exento": 0.0,
                "gravado": 0.0,
                "tipo": "DEDUCCION",
            }
        )
    if otros_descuentos > 0:
        detalles.append(
            {
                "concepto": "OTROS DESCUENTOS",
                "bruto": round(float(otros_descuentos), 2),
                "exento": 0.0,
                "gravado": 0.0,
                "tipo": "DEDUCCION",
            }
        )

    return {
        "antiguedad": {
            "anios": anios,
            "meses": meses,
            "dias_totales": dias_totales,
            "anios_fraccionados": round(float(anios_fraccionados), 2),
            "anios_servicio_exencion": anios_servicio_exencion,
            "dias_vacaciones_proporcionales_totales": round(float(dias_vac_prop), 4),
            "dias_vacaciones_periodo_anterior": round(float(dias_vac_anterior_dec), 4),
            "dias_vacaciones_disfrutados": round(float(dias_vac_disfrutados_dec), 4),
            "dias_vacaciones": round(float(dias_vacaciones_netas), 4),
            "dias_vacaciones_base": dias_vac_base,
            "fecha_ultimo_aniversario": str(fecha_ult_aniv),
            "dias_trabajados_anio": dias_trabajados_anio,
            "dias_aguinaldo_proporcionales_totales": round(float(dias_aguinaldo_prop), 4),
            "dias_aguinaldo_disfrutados": round(float(dias_aguinaldo_disfrutados_efectivos), 4),
            "dias_aguinaldo": round(float(dias_aguinaldo_netos), 4),
            "aguinaldo_disfrutado": bool(aguinaldo_disfrutado),
            "dias_prima_vacacional_disfrutados": round(float(dias_prima_vac_disfrutados_efectivos), 4),
            "dias_prima_vacacional": round(float(dias_prima_vac_netos), 4),
            "prima_vacacional_disfrutada": bool(prima_vacacional_disfrutada),
        },
        "sueldos": {
            "ingreso_bruto_mensual": round(float(ingreso_bruto_mensual), 2),
            "sueldo_diario": round(float(sueldo_diario), 2),
            "factor_integracion": float(factor_integracion),
            "salario_diario_integrado": round(float(salario_diario_integrado), 2),
        },
        "isr_ordinario_detalle": isr_ordinario_det,
        "isr_proporcionales_detalle": isr_proporcionales_det,
        "parametros_fiscales": {
            "uma_diaria": round(float(uma_diaria), 2),
            "smg_diario": round(float(smg_diario), 2),
            "tabla_isr": tabla_isr or TABLA_ISR_DEFAULT,
            "tabla_vacaciones": tabla_vacaciones or TABLA_VACACIONES_DEFAULT,
            "exenciones": [
                {
                    "concepto": "Prima vacacional",
                    "dias_uma": "15",
                    "importe": round(float(Decimal("15") * uma_diaria), 2),
                },
                {
                    "concepto": "Aguinaldo",
                    "dias_uma": "30",
                    "importe": round(float(Decimal("30") * uma_diaria), 2),
                },
                {
                    "concepto": "Prima Antig. e Inden",
                    "dias_uma": "90 X Años Serv",
                    "importe": round(
                        float(
                            Decimal("90")
                            * uma_diaria
                            * Decimal(str(anios_servicio_exencion))
                        ),
                        2,
                    ),
                },
            ],
        },
        "totales": {
            "subtotal_percepciones": round(float(total_percepciones), 2),
            "subtotal_exento": round(float(total_exento), 2),
            "subtotal_gravado": round(float(total_gravado), 2),
            "total_isr_retencion": round(float(total_isr), 2),
            "total_descuentos": round(float(total_descuentos_adicionales), 2),
            "neto_pagar": round(float(neto_pagar), 2),
            "neto_letras": neto_letras_str,
        },
        "finiquito_proporcionales": {
            "subtotal_percepciones": round(float(subtotal_percepciones_proporcionales), 2),
            "subtotal_exento": round(float(subtotal_exento_proporcionales), 2),
            "subtotal_gravado": round(float(subtotal_gravado_proporcionales), 2),
            "total_isr_retencion": round(float(isr_proporcionales), 2),
            "total_descuentos": round(float(total_descuentos_adicionales), 2),
            "neto_pagar": round(float(neto_proporcionales), 2),
            "neto_letras": numero_a_letras(neto_proporcionales),
        },
        "separacion": {
            "aplica_indemnizacion": aplica_indemnizacion,
            "dias_indemnizacion": dias_indemnizacion,
            "indemnizacion_bruto": round(float(indemnizacion_bruto), 2),
            "dias_20_bruto": round(float(dias_20_bruto), 2),
            "prima_antiguedad_bruto": round(float(prima_antiguedad_bruto), 2),
            "total_separacion_bruto": round(float(total_separacion_bruto), 2),
            "total_separacion_exento": round(float(total_separacion_exento), 2),
            "total_separacion_gravado": round(float(total_separacion_gravado), 2),
            "isr_indemnizacion": round(float(isr_indemnizacion), 2),
            "neto_separacion": round(float(neto_separacion), 2),
            "neto_separacion_letras": numero_a_letras(neto_separacion),
            "tasa_efectiva": round(float(tasa_porcentaje), 4),
        },
        "detalles": detalles,
    }


def cuadrar_monto_deseado(
    monto_objetivo: Decimal,
    tipo_objetivo: str = "NETO",
    fecha_ingreso: date = None,
    fecha_baja: date = None,
    ingreso_bruto_mensual: Decimal = Decimal("0.00"),
    tipo_trabajador: str = "EVENTUAL",
    aplica_indemnizacion: bool = False,
    dias_indemnizacion: float = 30.0,
    incluye_20_dias_anio: bool = False,
    incluye_prima_antiguedad: bool = False,
    dias_trabajados_anio: Optional[int] = None,
    dias_aguinaldo_disfrutados: Decimal = Decimal("0.00"),
    aguinaldo_disfrutado: bool = False,
    dias_prima_vacacional_disfrutados: Decimal = Decimal("0.00"),
    prima_vacacional_disfrutada: bool = False,
    viaticos_no_comprobados: Decimal = Decimal("0.00"),
    quincenas_no_devengadas: Decimal = Decimal("0.00"),
    pension_alimenticia: Decimal = Decimal("0.00"),
    otros_descuentos: Decimal = Decimal("0.00"),
    uma_diaria: Decimal = UMA_DEFAULT,
    smg_diario: Decimal = SMG_DEFAULT,
    tabla_isr: List[Dict[str, Any]] = None,
    tabla_vacaciones: List[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Calcula los días de vacaciones necesarios (ajustando periodo anterior o disfrutados)
    para alcanzar de forma exacta el monto objetivo deseado (Neto a pagar o Percepciones brutas).
    """
    monto_obj = Decimal(str(monto_objetivo))
    tipo_obj = (tipo_objetivo or "NETO").upper().strip()
    if not monto_obj.is_finite() or monto_obj <= 0 or tipo_obj not in ("NETO", "BRUTO"):
        raise ValueError("Monto o tipo de objetivo inválido")

    # Días proporcionales base
    dias_prop, _, _, _ = calcular_vacaciones_proporcionales(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        tipo_trabajador=tipo_trabajador,
        dias_trabajados_anio=dias_trabajados_anio,
        tabla_vacaciones=tabla_vacaciones,
    )
    dias_prop_dec = Decimal(str(dias_prop))
    eventual_menor_un_anio = (
        (tipo_trabajador or "EVENTUAL").upper().strip() == "EVENTUAL"
        and _eventual_menor_un_anio(fecha_ingreso, fecha_baja)
    )
    if eventual_menor_un_anio:
        dias_prop_dec = Decimal("0.00")

    def evaluar_dias_netos(v_netos: Decimal):
        if v_netos >= dias_prop_dec:
            ant = v_netos - dias_prop_dec
            disf = Decimal("0.00")
        else:
            ant = Decimal("0.00")
            disf = dias_prop_dec - v_netos

        calc = calcular_finiquito(
            fecha_ingreso=fecha_ingreso,
            fecha_baja=fecha_baja,
            ingreso_bruto_mensual=ingreso_bruto_mensual,
            tipo_trabajador=tipo_trabajador,
            aplica_indemnizacion=aplica_indemnizacion,
            dias_indemnizacion=dias_indemnizacion,
            incluye_20_dias_anio=incluye_20_dias_anio,
            incluye_prima_antiguedad=incluye_prima_antiguedad,
            dias_trabajados_anio=dias_trabajados_anio,
            dias_vacaciones_disfrutados=disf,
            dias_vacaciones_periodo_anterior=ant,
            dias_aguinaldo_disfrutados=dias_aguinaldo_disfrutados,
            aguinaldo_disfrutado=aguinaldo_disfrutado,
            dias_prima_vacacional_disfrutados=dias_prima_vacacional_disfrutados,
            prima_vacacional_disfrutada=prima_vacacional_disfrutada,
            viaticos_no_comprobados=viaticos_no_comprobados,
            quincenas_no_devengadas=quincenas_no_devengadas,
            pension_alimenticia=pension_alimenticia,
            otros_descuentos=otros_descuentos,
            uma_diaria=uma_diaria,
            smg_diario=smg_diario,
            tabla_isr=tabla_isr,
            tabla_vacaciones=tabla_vacaciones,
        )
        if tipo_obj in ["BRUTO", "PERCEPCIONES", "SUBTOTAL"]:
            return Decimal(str(calc["totales"]["subtotal_percepciones"]))
        return Decimal(str(calc["totales"]["neto_pagar"]))

    sueldo_diario = (
        ingreso_bruto_mensual / Decimal("30")
        if ingreso_bruto_mensual > 0
        else Decimal("1.0")
    )
    if eventual_menor_un_anio:
        minimo = evaluar_dias_netos(Decimal("0.0"))
        if monto_obj != minimo:
            raise ValueError(
                "No es posible alcanzar el monto solicitado mediante el ajuste "
                "de vacaciones: el trabajador EVENTUAL no ha cumplido un año "
                "de antigüedad y sus días de vacaciones aplicables son 0."
            )
        v_opt = Decimal("0.0")
    else:
        max_dias = max(Decimal("1000.0"), (monto_obj / sueldo_diario) * Decimal("2.5"))
        low = Decimal("0.0")
        high = max_dias
        minimo = evaluar_dias_netos(low)
        maximo = evaluar_dias_netos(high)
        if monto_obj < minimo or monto_obj > maximo:
            raise ValueError(f"Monto objetivo fuera del rango alcanzable: {minimo:.2f} a {maximo:.2f}")

        for _ in range(50):
            mid = (low + high) / Decimal("2")
            val = evaluar_dias_netos(mid)
            if val < monto_obj:
                low = mid
            else:
                high = mid

        v_opt = (low + high) / Decimal("2")

    if v_opt >= dias_prop_dec:
        dias_ant_final = (v_opt - dias_prop_dec).quantize(
            Decimal("0.0001"), rounding=ROUND_HALF_UP
        )
        dias_disf_final = Decimal("0.0000")
    else:
        dias_ant_final = Decimal("0.0000")
        dias_disf_final = (dias_prop_dec - v_opt).quantize(
            Decimal("0.0001"), rounding=ROUND_HALF_UP
        )

    calc_final = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_bruto_mensual,
        tipo_trabajador=tipo_trabajador,
        aplica_indemnizacion=aplica_indemnizacion,
        dias_indemnizacion=dias_indemnizacion,
        incluye_20_dias_anio=incluye_20_dias_anio,
        incluye_prima_antiguedad=incluye_prima_antiguedad,
        dias_trabajados_anio=dias_trabajados_anio,
        dias_vacaciones_disfrutados=dias_disf_final,
        dias_vacaciones_periodo_anterior=dias_ant_final,
        dias_aguinaldo_disfrutados=dias_aguinaldo_disfrutados,
        aguinaldo_disfrutado=aguinaldo_disfrutado,
        dias_prima_vacacional_disfrutados=dias_prima_vacacional_disfrutados,
        prima_vacacional_disfrutada=prima_vacacional_disfrutada,
        viaticos_no_comprobados=viaticos_no_comprobados,
        quincenas_no_devengadas=quincenas_no_devengadas,
        pension_alimenticia=pension_alimenticia,
        otros_descuentos=otros_descuentos,
        uma_diaria=uma_diaria,
        smg_diario=smg_diario,
        tabla_isr=tabla_isr,
        tabla_vacaciones=tabla_vacaciones,
    )

    obtenido = Decimal(str(calc_final["totales"]["neto_pagar" if tipo_obj == "NETO" else "subtotal_percepciones"]))
    diferencia = abs(obtenido - monto_obj)
    if diferencia > Decimal("0.10"):
        raise ValueError(f"No se alcanzó el objetivo con la precisión disponible. Diferencia: {diferencia:.2f}")
    return {
        "convergencia": True,
        "diferencia": float(diferencia),
        "monto_obtenido": float(obtenido),
        "dias_vacaciones_periodo_anterior": round(float(dias_ant_final), 4),
        "dias_vacaciones_disfrutados": round(float(dias_disf_final), 4),
        "dias_vacaciones_netos": round(
            float(calc_final["antiguedad"]["dias_vacaciones"]), 4
        ),
        "dias_vacaciones_proporcionales": round(float(dias_prop_dec), 4),
        "monto_objetivo": round(float(monto_obj), 2),
        "tipo_objetivo": tipo_obj,
        "calculo": calc_final,
    }
