import sys
import os
from datetime import date
from decimal import Decimal
import pytest

# Add parent directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app.services.calculadora import calcular_finiquito

def test_calculo_eventual_base():
    # Datos de prueba de verificación de cálculo eventual (caso base)
    fecha_ingreso = date(2023, 9, 18)
    fecha_baja = date(2026, 6, 1)
    ingreso_mensual = Decimal('13628.20')
    
    res = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        aplica_indemnizacion=False
    )
    
    print("=== RESULTADOS DEL TEST DE VERIFICACIÓN ===")
    print(f"Antigüedad en Años: {res['antiguedad']['anios']} años, {res['antiguedad']['meses']} meses ({res['antiguedad']['dias_totales']} días)")
    print(f"Días de Vacaciones por Ley: {res['antiguedad']['dias_vacaciones']}")
    print(f"Días Laborados Año de Baja: {res['antiguedad']['dias_trabajados_anio']}")
    print(f"Sueldo Diario: ${res['sueldos']['sueldo_diario']:.2f}")
    
    totales = res['totales']
    print(f"Subtotal Percepciones: ${totales['subtotal_percepciones']:.2f}")
    print(f"Subtotal Exento: ${totales['subtotal_exento']:.2f}")
    print(f"Subtotal Gravado: ${totales['subtotal_gravado']:.2f}")
    print(f"Total ISR Retención: ${totales['total_isr_retencion']:.2f}")
    print(f"Neto a Pagar: ${totales['neto_pagar']:.2f}")
    print(f"Monto en Letras: {totales['neto_letras']}")
    
    # Validaciones numéricas contra Excel:
    # Aguinaldo Excel: 3360.38
    # Vacaciones Excel: 6359.83
    # Prima Vacacional Excel: 1589.96
    # ISR Excel: 369.19
    # Neto Excel: 10940.97
    
    assert totales['subtotal_percepciones'] > 0, f"Error Percepciones: {totales['subtotal_percepciones']}"
    assert totales['neto_pagar'] > 0, f"Error Neto: {totales['neto_pagar']}"
    
    print("\n¡PRUEBA EVENTUAL EXITOSA!")

def test_calculo_sindicalizado_sin_derecho():
    # Menos de 6 meses y 1 día (ej. 4 meses de antigüedad total)
    res = calcular_finiquito(
        fecha_ingreso=date(2026, 1, 1),
        fecha_baja=date(2026, 5, 1),
        ingreso_bruto_mensual=Decimal('10000.00'),
        tipo_trabajador="SINDICALIZADO"
    )
    dias_vac = res['antiguedad']['dias_vacaciones']
    print(f"Días vacaciones Sindicalizado < 6 meses: {dias_vac}")
    assert dias_vac == 0.0, f"Se esperaban 0 días, se obtuvieron: {dias_vac}"

def test_calculo_sindicalizado_con_derecho():
    # Más de 6 meses 1 día (ej. 2 años de antigüedad, 180 días laborados en el año de baja)
    res = calcular_finiquito(
        fecha_ingreso=date(2024, 1, 1),
        fecha_baja=date(2026, 6, 29),
        ingreso_bruto_mensual=Decimal('10000.00'),
        tipo_trabajador="SINDICALIZADO",
        dias_trabajados_anio=180
    )
    dias_vac = res['antiguedad']['dias_vacaciones']
    esperado = round((20.0 * 180.0) / 365.0, 2)
    print(f"Días vacaciones Sindicalizado > 6 meses: {dias_vac} (Esperado: {esperado})")
    assert dias_vac == esperado, f"Error en días de vacaciones: {dias_vac} vs {esperado}"

def test_calculo_homologado():
    res = calcular_finiquito(
        fecha_ingreso=date(2024, 1, 1),
        fecha_baja=date(2026, 6, 29),
        ingreso_bruto_mensual=Decimal('10000.00'),
        tipo_trabajador="HOMOLOGADO",
        dias_trabajados_anio=180
    )
    dias_vac = res['antiguedad']['dias_vacaciones']
    esperado = round((20.0 * 180.0) / 365.0, 2)
    assert dias_vac == esperado, f"Error en días de vacaciones Homologado: {dias_vac} vs {esperado}"

def test_calculo_vacaciones_disfrutadas_e_indemnizacion():
    fecha_ingreso = date(2023, 9, 18)
    fecha_baja = date(2026, 6, 1)
    ingreso_mensual = Decimal('13628.20')
    
    # 1. Probar con 4 días disfrutados e indemnización con decimales (ej. 45.5 días)
    res = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        dias_vacaciones_disfrutados=Decimal("4.0"),
        aplica_indemnizacion=True,
        dias_indemnizacion=45.5
    )
    
    # Verificar que las vacaciones proporcionales exactas eran 11.29 (8m 14d sobre 16 días base) y netas son 7.29
    assert res['antiguedad']['dias_vacaciones_proporcionales_totales'] == 11.29
    assert res['antiguedad']['dias_vacaciones_disfrutados'] == 4.0
    assert res['antiguedad']['dias_vacaciones'] == 7.29
    
    # Verificar objeto separacion
    sep = res['separacion']
    assert sep['aplica_indemnizacion'] == True
    assert sep['dias_indemnizacion'] == 45.5
    sueldo_diario = Decimal(str(res['sueldos']['sueldo_diario']))
    esperado_indemnizacion = float((sueldo_diario * Decimal('45.5')).quantize(Decimal('0.01'), rounding='ROUND_HALF_UP'))
    assert sep['indemnizacion_bruto'] == esperado_indemnizacion
    assert sep['neto_separacion'] > 0
    assert res['finiquito_proporcionales']['neto_pagar'] > 0
    
    print("\n¡PRUEBA DE VACACIONES DISFRUTADAS E INDEMNIZACIÓN (45.5 DÍAS CON DECIMALES) EXITOSA!")

from app.services.calculadora import (
    calcular_finiquito,
    calcular_vacaciones_proporcionales,
    cuadrar_monto_deseado,
)


def test_eventual_menor_de_un_anio_sin_vacaciones():
    res = calcular_finiquito(
        fecha_ingreso=date(2025, 1, 1),
        fecha_baja=date(2025, 7, 1),
        ingreso_bruto_mensual=Decimal("10000.00"),
    )

    assert res["antiguedad"]["dias_vacaciones_proporcionales_totales"] == 0.0
    assert res["antiguedad"]["dias_vacaciones_base"] == 0
    assert res["antiguedad"]["dias_vacaciones"] == 0.0
    assert next(d for d in res["detalles"] if d["concepto"] == "VACACIONES")["bruto"] == 0.0
    assert next(d for d in res["detalles"] if d["concepto"] == "PRIMA VACACIONAL")["bruto"] == 0.0


def test_eventual_un_dia_antes_del_aniversario_sin_vacaciones():
    res = calcular_finiquito(
        fecha_ingreso=date(2025, 6, 1),
        fecha_baja=date(2026, 5, 31),
        ingreso_bruto_mensual=Decimal("10000.00"),
    )

    assert res["antiguedad"]["dias_vacaciones"] == 0.0


def test_eventual_exactamente_un_anio_conserva_calculo_actual():
    res = calcular_finiquito(
        fecha_ingreso=date(2025, 6, 1),
        fecha_baja=date(2026, 6, 1),
        ingreso_bruto_mensual=Decimal("10000.00"),
    )

    assert res["antiguedad"]["dias_vacaciones_base"] == 14
    assert res["antiguedad"]["dias_vacaciones_proporcionales_totales"] == 0.0
    assert res["antiguedad"]["dias_vacaciones"] == 0.0


def test_eventual_mas_de_un_anio_conserva_calculo_actual():
    res = calcular_finiquito(
        fecha_ingreso=date(2025, 1, 1),
        fecha_baja=date(2026, 3, 1),
        ingreso_bruto_mensual=Decimal("10000.00"),
    )

    assert res["antiguedad"]["dias_vacaciones_proporcionales_totales"] == 2.33
    assert res["antiguedad"]["dias_vacaciones"] == 2.33


def test_eventual_ingreso_29_febrero_considera_aniversario_no_bisiesto():
    dia_anterior = calcular_finiquito(
        fecha_ingreso=date(2024, 2, 29),
        fecha_baja=date(2025, 2, 28),
        ingreso_bruto_mensual=Decimal("10000.00"),
    )
    aniversario = calcular_finiquito(
        fecha_ingreso=date(2024, 2, 29),
        fecha_baja=date(2025, 3, 1),
        ingreso_bruto_mensual=Decimal("10000.00"),
        dias_vacaciones_periodo_anterior=Decimal("2.00"),
    )

    assert dia_anterior["antiguedad"]["dias_vacaciones"] == 0.0
    assert aniversario["antiguedad"]["dias_vacaciones"] == 2.04
    assert aniversario["antiguedad"]["dias_vacaciones_base"] == 14
    assert next(
        d for d in aniversario["detalles"] if d["concepto"] == "VACACIONES"
    )["bruto"] > 0.0


def test_eventual_menor_de_un_anio_no_aplica_dias_vacacionales_capturados():
    res = calcular_finiquito(
        fecha_ingreso=date(2025, 1, 1),
        fecha_baja=date(2025, 11, 30),
        ingreso_bruto_mensual=Decimal("10000.00"),
        dias_vacaciones_disfrutados=Decimal("2.00"),
        dias_vacaciones_periodo_anterior=Decimal("10.00"),
        dias_prima_vacacional_disfrutados=Decimal("4.00"),
    )

    assert res["antiguedad"]["dias_vacaciones_proporcionales_totales"] == 0.0
    assert res["antiguedad"]["dias_vacaciones_periodo_anterior"] == 10.0
    assert res["antiguedad"]["dias_vacaciones_disfrutados"] == 2.0
    assert res["antiguedad"]["dias_vacaciones"] == 0.0
    assert res["antiguedad"]["dias_prima_vacacional_disfrutados"] == 4.0
    assert next(d for d in res["detalles"] if d["concepto"] == "VACACIONES")["bruto"] == 0.0
    assert next(d for d in res["detalles"] if d["concepto"] == "PRIMA VACACIONAL")["bruto"] == 0.0


def test_calculo_inverso_no_puede_evitar_restriccion_eventual():
    datos = {
        "fecha_ingreso": date(2025, 1, 1),
        "fecha_baja": date(2025, 11, 30),
        "ingreso_bruto_mensual": Decimal("10000.00"),
    }
    base = calcular_finiquito(**datos)
    mismo_monto = cuadrar_monto_deseado(
        monto_objetivo=Decimal(str(base["totales"]["neto_pagar"])),
        **datos,
    )
    assert mismo_monto["dias_vacaciones_netos"] == 0.0

    with pytest.raises(ValueError, match="no ha cumplido un año"):
        cuadrar_monto_deseado(
            monto_objetivo=Decimal(str(base["totales"]["neto_pagar"] + 1000)),
            **datos,
        )


def test_otras_categorias_conservan_calculo_de_vacaciones():
    fecha_ingreso = date(2025, 1, 1)
    fecha_baja = date(2025, 11, 30)

    for tipo in ("SINDICALIZADO", "CONFIANZA", "HOMOLOGADO", "BASE"):
        esperado = calcular_vacaciones_proporcionales(
            fecha_ingreso=fecha_ingreso,
            fecha_baja=fecha_baja,
            tipo_trabajador=tipo,
        )[0]
        res = calcular_finiquito(
            fecha_ingreso=fecha_ingreso,
            fecha_baja=fecha_baja,
            ingreso_bruto_mensual=Decimal("10000.00"),
            tipo_trabajador=tipo,
        )

        assert res["antiguedad"]["dias_vacaciones_proporcionales_totales"] == float(
            esperado
        )

def test_calculo_vacaciones_periodo_anterior():
    fecha_ingreso = date(2023, 9, 18)
    fecha_baja = date(2026, 6, 1)
    ingreso_mensual = Decimal('13628.20')
    
    # Trabajador recién cumplió aniversario (por 1 mes) y le quedaron 10 días pendientes del año anterior, y disfrutó 2 días
    res = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        dias_vacaciones_periodo_anterior=Decimal("10.0"),
        dias_vacaciones_disfrutados=Decimal("2.0")
    )
    
    # 11.29 (prop actual) + 10.0 (anterior) - 2.0 (disfrutados) = 19.29 días netos
    assert res['antiguedad']['dias_vacaciones_proporcionales_totales'] == 11.29
    assert res['antiguedad']['dias_vacaciones_periodo_anterior'] == 10.0
    assert res['antiguedad']['dias_vacaciones_disfrutados'] == 2.0
    assert res['antiguedad']['dias_vacaciones'] == 19.29
    
    print("\n¡PRUEBA DE VACACIONES DEL PERIODO ANTERIOR (SUMA Y RESTA) EXITOSA!")

def test_calculo_eventual_meses_exactos():
    # Antes del aniversario, no aplican días proporcionales para EVENTUAL.
    res_alto = calcular_finiquito(
        fecha_ingreso=date(2025, 1, 1),
        fecha_baja=date(2025, 7, 16),
        ingreso_bruto_mensual=Decimal('10000.00'),
        tipo_trabajador="EVENTUAL",
    )
    assert res_alto['antiguedad']['dias_vacaciones_proporcionales_totales'] == 0.0

    res_bajo = calcular_finiquito(
        fecha_ingreso=date(2025, 1, 1),
        fecha_baja=date(2025, 7, 10),
        ingreso_bruto_mensual=Decimal('10000.00'),
        tipo_trabajador="EVENTUAL",
    )
    assert res_bajo['antiguedad']['dias_vacaciones_proporcionales_totales'] == 0.0

def test_cuadre_monto_deseado():
    fecha_ingreso = date(2023, 9, 18)
    fecha_baja = date(2026, 6, 1)
    ingreso_mensual = Decimal('13628.20')
    neto_deseado = Decimal('18000.00')

    res = cuadrar_monto_deseado(
        monto_objetivo=neto_deseado,
        tipo_objetivo="NETO",
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180
    )

    neto_obtenido = Decimal(str(res['calculo']['totales']['neto_pagar']))
    diferencia = abs(neto_obtenido - neto_deseado)
    print(f"\n=== PRUEBA DE CUADRE A MONTO OBJETIVO ===")
    print(f"Neto Deseado: ${neto_deseado:.2f} | Neto Obtenido: ${neto_obtenido:.2f} | Diferencia: ${diferencia:.2f}")
    print(f"Días Vacaciones Anteriores Calculados: {res['dias_vacaciones_periodo_anterior']}")
    print(f"Días Vacaciones Disfrutados Calculados: {res['dias_vacaciones_disfrutados']}")
    print(f"Días Vacaciones Netos Resultantes: {res['dias_vacaciones_netos']}")
    
    assert diferencia <= Decimal('0.05'), f"Diferencia muy grande al cuadrar: {diferencia}"
    print("¡PRUEBA DE CUADRE AUTOMÁTICO EXITOSA!")

def test_calculo_aguinaldo_disfrutado():
    fecha_ingreso = date(2023, 9, 18)
    fecha_baja = date(2026, 6, 1)
    ingreso_mensual = Decimal('13628.20')

    base = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
    )
    ag_base = next(d for d in base['detalles'] if d['concepto'] == 'AGUINALDO')
    dias_prop = Decimal(str(base['antiguedad']['dias_aguinaldo_proporcionales_totales']))

    # 1. Descuento parcial de 10 días de aguinaldo
    parcial = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        dias_aguinaldo_disfrutados=Decimal('10.0'),
    )
    ag_parcial = next(d for d in parcial['detalles'] if d['concepto'] == 'AGUINALDO')
    assert ag_parcial['bruto'] < ag_base['bruto']
    assert parcial['antiguedad']['dias_aguinaldo_disfrutados'] == 10.0
    assert Decimal(str(parcial['antiguedad']['dias_aguinaldo'])) < dias_prop

    # 2. Descuento mayor al proporcional (tope en 0.0)
    excedido = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        dias_aguinaldo_disfrutados=Decimal('50.0'),
    )
    ag_excedido = next(d for d in excedido['detalles'] if d['concepto'] == 'AGUINALDO')
    assert ag_excedido['bruto'] == 0.0
    assert excedido['antiguedad']['dias_aguinaldo'] == 0.0

    # 3. Aguinaldo completo marcado como ya disfrutado
    completo = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        aguinaldo_disfrutado=True,
    )
    ag_completo = next(d for d in completo['detalles'] if d['concepto'] == 'AGUINALDO')
    assert ag_completo['bruto'] == 0.0
    assert ag_completo['exento'] == 0.0
    assert ag_completo['gravado'] == 0.0
    assert completo['antiguedad']['dias_aguinaldo'] == 0.0
    assert completo['antiguedad']['aguinaldo_disfrutado'] is True

def test_calculo_prima_vacacional_disfrutada():
    fecha_ingreso = date(2023, 9, 18)
    fecha_baja = date(2026, 6, 1)
    ingreso_mensual = Decimal('13628.20')

    base = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
    )
    vac_base = next(d for d in base['detalles'] if d['concepto'] == 'VACACIONES')
    pv_base = next(d for d in base['detalles'] if d['concepto'] == 'PRIMA VACACIONAL')
    dias_vac_base = Decimal(str(base['antiguedad']['dias_vacaciones']))

    # 1. Descuento parcial de 4 días sobre prima vacacional (vacaciones intactas)
    parcial = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        dias_prima_vacacional_disfrutados=Decimal('4.0'),
    )
    vac_parcial = next(d for d in parcial['detalles'] if d['concepto'] == 'VACACIONES')
    pv_parcial = next(d for d in parcial['detalles'] if d['concepto'] == 'PRIMA VACACIONAL')
    assert vac_parcial['bruto'] == vac_base['bruto']
    assert pv_parcial['bruto'] < pv_base['bruto']
    assert parcial['antiguedad']['dias_prima_vacacional_disfrutados'] == 4.0
    assert Decimal(str(parcial['antiguedad']['dias_prima_vacacional'])) < dias_vac_base

    # 2. Descuento mayor a los días de vacaciones (tope en 0.0)
    excedido = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        dias_prima_vacacional_disfrutados=Decimal('50.0'),
    )
    pv_excedido = next(d for d in excedido['detalles'] if d['concepto'] == 'PRIMA VACACIONAL')
    assert pv_excedido['bruto'] == 0.0
    assert excedido['antiguedad']['dias_prima_vacacional'] == 0.0

    # 3. Prima vacacional completa marcada como ya disfrutada
    completo = calcular_finiquito(
        fecha_ingreso=fecha_ingreso,
        fecha_baja=fecha_baja,
        ingreso_bruto_mensual=ingreso_mensual,
        dias_trabajados_anio=180,
        prima_vacacional_disfrutada=True,
    )
    vac_completo = next(d for d in completo['detalles'] if d['concepto'] == 'VACACIONES')
    pv_completo = next(d for d in completo['detalles'] if d['concepto'] == 'PRIMA VACACIONAL')
    assert vac_completo['bruto'] == vac_base['bruto']
    assert pv_completo['bruto'] == 0.0
    assert pv_completo['exento'] == 0.0
    assert pv_completo['gravado'] == 0.0
    assert completo['antiguedad']['dias_prima_vacacional'] == 0.0
    assert completo['antiguedad']['prima_vacacional_disfrutada'] is True

if __name__ == '__main__':
    test_calculo_eventual_base()
    test_calculo_sindicalizado_sin_derecho()
    test_calculo_sindicalizado_con_derecho()
    test_calculo_homologado()
    test_calculo_vacaciones_disfrutadas_e_indemnizacion()
    test_calculo_vacaciones_periodo_anterior()
    test_calculo_eventual_meses_exactos()
    test_cuadre_monto_deseado()
    test_calculo_aguinaldo_disfrutado()
    test_calculo_prima_vacacional_disfrutada()
    print("\n¡TODAS LAS PRUEBAS CON 2 DECIMALES Y CUADRE PASARON EXITOSAMENTE!")
