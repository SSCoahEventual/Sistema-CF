from pydantic import BaseModel, Field, model_validator, field_validator, ConfigDict
from typing import Optional, List, Any, Literal
from decimal import Decimal
from datetime import date, datetime

class LoginRequest(BaseModel):
    correo: str
    password: str

class UsuarioOut(BaseModel):
    id: int
    nombre: Optional[str] = Field(default=None, max_length=150)
    correo: Optional[str] = Field(default=None, max_length=150)
    rol: Optional[Literal["ADMIN", "CALCULADOR", "AUDITOR"]] = "CALCULADOR"
    permisos: Optional[List[str]] = None
    activo: Optional[Literal[0, 1]] = 1
    creado_en: Optional[datetime] = None
    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    usuario: UsuarioOut

class UsuarioInput(BaseModel):
    @field_validator("nombre", "correo", mode="before", check_fields=False)
    @classmethod
    def normalizar_texto(cls, value):
        return value.strip() if isinstance(value, str) else value

class UsuarioCreate(UsuarioInput):
    nombre: str = Field(min_length=1, max_length=150)
    correo: str = Field(min_length=3, max_length=150, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: str = Field(min_length=12, max_length=128)
    rol: Optional[Literal["ADMIN", "CALCULADOR", "AUDITOR"]] = "CALCULADOR"
    permisos: Optional[List[str]] = None
    activo: Optional[Literal[0, 1]] = 1

class UsuarioUpdate(UsuarioInput):
    nombre: Optional[str] = Field(default=None, min_length=1, max_length=150)
    correo: Optional[str] = Field(default=None, max_length=150, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: Optional[str] = Field(default=None, min_length=12, max_length=128)
    rol: Optional[Literal["ADMIN", "CALCULADOR", "AUDITOR"]] = None
    permisos: Optional[List[str]] = None
    activo: Optional[Literal[0, 1]] = None

class EmpleadoBase(BaseModel):
    curp: Optional[str] = Field(default=None, max_length=18)
    rfc: Optional[str] = Field(default=None, max_length=13)
    nombre_completo: Optional[str] = Field(default=None, max_length=200)
    clave_plaza: Optional[str] = Field(default=None, max_length=50)
    puesto: Optional[str] = Field(default=None, max_length=150)
    organismo: Optional[str] = Field(default=None, max_length=200)
    centro_trabajo: Optional[str] = Field(default=None, max_length=200)
    tipo_trabajador: Optional[str] = Field(default=None, max_length=100)

class EmpleadoCreate(EmpleadoBase):
    pass

class EmpleadoOut(EmpleadoBase):
    id: int
    creado_en: Optional[datetime] = None
    class Config:
        from_attributes = True

class CalculoRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    empleado_id: Optional[int] = Field(default=None, ge=1)
    nombre_completo: Optional[str] = Field(default="", max_length=200)
    rfc: Optional[str] = Field(default="", max_length=13)
    curp: Optional[str] = Field(default="", max_length=18)
    organismo: Optional[str] = Field(default="", max_length=200)
    centro_trabajo: Optional[str] = Field(default="", max_length=200)
    puesto: Optional[str] = Field(default="", max_length=150)
    clave_plaza: Optional[str] = Field(default="", max_length=50)
    tipo_trabajador: Optional[str] = Field(default="", max_length=100)
    
    fecha_ingreso: date
    fecha_baja: date
    ingreso_bruto_mensual: float = Field(gt=0, le=99999999)
    
    dias_trabajados_anio: Optional[int] = Field(default=None, ge=0, le=366)
    dias_vacaciones_disfrutados: float = Field(default=0.0, ge=0, le=99999999)
    dias_vacaciones_periodo_anterior: float = Field(default=0.0, ge=0, le=99999999)
    dias_aguinaldo_disfrutados: float = Field(default=0.0, ge=0, le=99999999)
    aguinaldo_disfrutado: bool = False
    dias_prima_vacacional_disfrutados: float = Field(default=0.0, ge=0, le=99999999)
    prima_vacacional_disfrutada: bool = False
    aplica_indemnizacion: bool = False
    dias_indemnizacion: float = Field(default=30.0, ge=0, le=100000)
    incluye_20_dias_anio: bool = False
    incluye_prima_antiguedad: bool = False
    
    viaticos_no_comprobados: float = Field(default=0.0, ge=0, le=99999999)
    quincenas_no_devengadas: float = Field(default=0.0, ge=0, le=99999999)
    pension_alimenticia: float = Field(default=0.0, ge=0, le=99999999)
    otros_descuentos: float = Field(default=0.0, ge=0, le=99999999)
    
    guardar_historial: bool = True

    @field_validator("rfc", "curp", mode="before")
    @classmethod
    def normalizar_identidad(cls, value):
        return value.strip().upper() if isinstance(value, str) else value

    @model_validator(mode="after")
    def validar_fechas(self):
        if self.fecha_baja < self.fecha_ingreso:
            raise ValueError("La fecha de baja no puede ser anterior al ingreso")
        return self

class CuadreRequest(CalculoRequest):
    monto_objetivo: float = Field(gt=0, le=99999999)
    tipo_objetivo: Literal["NETO", "BRUTO"] = "NETO"

class FiniquitoDetalleOut(BaseModel):
    id: Optional[int] = None
    concepto: Optional[str] = None
    importe_bruto: Optional[float] = None
    importe_exento: Optional[float] = None
    importe_gravado: Optional[float] = None
    tipo: Optional[str] = None
    class Config:
        from_attributes = True

class FiniquitoOut(BaseModel):
    id: int
    folio: Optional[str] = None
    empleado_id: Optional[int] = None
    fecha_ingreso: Optional[date] = None
    fecha_baja: Optional[date] = None
    ingreso_bruto_mensual: Optional[float] = None
    sueldo_diario: Optional[float] = None
    salario_diario_integrado: Optional[float] = None
    aplica_indemnizacion: Optional[int] = 0
    dias_indemnizacion: Optional[float] = 30.0
    subtotal_percepciones: Optional[float] = None
    subtotal_exento: Optional[float] = None
    subtotal_gravado: Optional[float] = None
    total_isr_retencion: Optional[float] = None
    total_descuentos: Optional[float] = None
    neto_pagar: Optional[float] = None
    neto_letras: Optional[str] = None
    estado: Optional[str] = "CALCULADO"
    creado_en: Optional[datetime] = None
    detalles: List[FiniquitoDetalleOut] = []
    empleado: Optional[EmpleadoOut] = None
    class Config:
        from_attributes = True

class LogAuditoriaOut(BaseModel):
    id: int
    usuario_id: Optional[int] = None
    usuario_correo: Optional[str] = None
    accion: Optional[str] = None
    modulo: Optional[str] = None
    detalles: Optional[str] = None
    ip_origen: Optional[str] = None
    creado_en: Optional[datetime] = None
    class Config:
        from_attributes = True


class TramoISR(BaseModel):
    limite_inferior: Decimal = Field(ge=0)
    limite_superior: Decimal = Field(gt=0)
    cuota_fija: Decimal = Field(ge=0)
    porcentaje: Decimal = Field(ge=0, le=1)

class TramoVacaciones(BaseModel):
    anios: int = Field(ge=1, le=100)
    dias: int = Field(ge=0, le=366)

class ConfiguracionFiscalRequest(BaseModel):
    ejercicio_fiscal: int = Field(ge=2000, le=2100)
    uma_diaria: Decimal = Field(gt=0, le=999999)
    smg_diario: Decimal = Field(gt=0, le=999999)
    tabla_isr_art96: List[TramoISR] = Field(min_length=1, max_length=100)
    tabla_vacaciones_lft: Optional[List[TramoVacaciones]] = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode="after")
    def validar_tablas(self):
        anterior = None
        for tramo in self.tabla_isr_art96:
            if tramo.limite_superior < tramo.limite_inferior:
                raise ValueError("Límites ISR invertidos")
            if anterior is None and tramo.limite_inferior > Decimal("0.01"):
                raise ValueError("La tabla ISR debe comenzar en 0 o 0.01")
            if anterior is not None and tramo.limite_inferior != anterior + Decimal("0.01"):
                raise ValueError("La tabla ISR debe ser continua, ordenada y sin traslapes")
            anterior = tramo.limite_superior
        if self.tabla_vacaciones_lft:
            anios = [t.anios for t in self.tabla_vacaciones_lft]
            if len(anios) != len(set(anios)):
                raise ValueError("Años de vacaciones duplicados")
        return self
