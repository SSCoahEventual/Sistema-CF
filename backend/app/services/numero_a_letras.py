# Formateador de números a letras en Pesos Moneda Nacional
from decimal import Decimal, ROUND_HALF_UP

UNIDADES = ['', 'UN ', 'DOS ', 'TRES ', 'CUATRO ', 'CINCO ', 'SEIS ', 'SIETE ', 'OCHO ', 'NUEVE ']
DECENAS = ['DIEZ ', 'ONCE ', 'DOCE ', 'TRECE ', 'CATORCE ', 'QUINCE ', 'DIECISEIS ', 'DIECISIETE ', 'DIECIOCHO ', 'DIECINUEVE ']
DECENAS_DEC = ['', '', 'VEINTE ', 'TREINTA ', 'CUARENTA ', 'CINCUENTA ', 'SESENTA ', 'SETENTA ', 'OCHENTA ', 'NOVENTA ']
CENTENAS = ['', 'CIENTO ', 'DOSCIENTOS ', 'TRESCIENTOS ', 'CUATROCIENTOS ', 'CINCOCIENTOS ', 'SEISCIENTOS ', 'SIETECIENTOS ', 'OCHOCIENTOS ', 'NOVECIENTOS ']

def _convertir_grupo(n: int) -> str:
    output = ""
    if n == 100:
        return "CIEN "
    
    centenas = n // 100
    decenas = (n % 100) // 10
    unidades = n % 10
    
    output += CENTENAS[centenas]
    
    if decenas == 1:
        output += DECENAS[unidades]
    elif decenas == 2 and unidades > 0:
        output += f"VEINTI{UNIDADES[unidades].strip()} "
    else:
        if decenas > 1:
            output += DECENAS_DEC[decenas]
            if unidades > 0:
                output += "Y "
        if decenas != 1 and unidades > 0:
            output += UNIDADES[unidades]
            
    return output

def numero_a_letras(numero: Decimal) -> str:
    if numero is None:
        numero = Decimal('0.00')
    
    val = Decimal(str(numero)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
    entero = int(val)
    centavos = int((val - entero) * 100)
    
    if entero == 0:
        letras = "CERO PESOS "
    else:
        partes = []
        
        # Millones
        millones = entero // 1000000
        resto = entero % 1000000
        if millones == 1:
            partes.append("UN MILLON ")
        elif millones > 1:
            partes.append(f"{_convertir_grupo(millones)}MILLONES ")
            
        # Miles
        miles = resto // 1000
        unidades = resto % 1000
        if miles == 1:
            partes.append("MIL ")
        elif miles > 1:
            partes.append(f"{_convertir_grupo(miles)}MIL ")
            
        # Unidades
        if unidades > 0:
            partes.append(_convertir_grupo(unidades))
            
        texto_entero = "".join(partes).strip()
        if texto_entero.endswith("UN"):
            texto_entero += " PESOS"
        else:
            texto_entero += " PESOS"
            
        letras = texto_entero
        
    str_centavos = f"{centavos:02d}/100 M.N."
    return f"SON: ( {letras} {str_centavos} )"
