from sqlalchemy import (
    Column,
    Integer,
    String,
    Numeric,
    Date,
    DateTime,
    Text,
    Enum as SQLEnum,
    Index,
    JSON,
)
from datetime import datetime
from app.database import Base


class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(150), nullable=True)
    correo = Column(String(150), nullable=True, index=True, unique=True)
    password_hash = Column(String(255), nullable=True)
    rol = Column(String(50), default="CALCULADOR", index=True)
    permisos = Column(JSON, nullable=True)
    activo = Column(Integer, default=1)
    creado_en = Column(DateTime, default=datetime.utcnow)


class Empleado(Base):
    __tablename__ = "empleados"

    id = Column(Integer, primary_key=True, index=True)
    curp = Column(String(18), nullable=True, index=True)
    rfc = Column(String(13), nullable=True, index=True)
    nombre_completo = Column(String(200), nullable=True, index=True)
    clave_plaza = Column(String(50), nullable=True)
    puesto = Column(String(150), nullable=True)
    organismo = Column(String(200), nullable=True)
    centro_trabajo = Column(String(200), nullable=True)
    tipo_trabajador = Column(String(100), nullable=True)
    creado_en = Column(DateTime, default=datetime.utcnow)


class ConfiguracionFiscal(Base):
    __tablename__ = "configuracion_fiscal"

    id = Column(Integer, primary_key=True, index=True)
    ejercicio_fiscal = Column(Integer, nullable=True, index=True, unique=True)
    uma_diaria = Column(Numeric(10, 4), nullable=True)
    smg_diario = Column(Numeric(10, 4), nullable=True)
    tabla_isr_art96 = Column(JSON, nullable=True)
    tabla_vacaciones_lft = Column(JSON, nullable=True)
    creado_en = Column(DateTime, default=datetime.utcnow)


class Finiquito(Base):
    __tablename__ = "finiquitos"

    id = Column(Integer, primary_key=True, index=True)
    folio = Column(String(50), nullable=True, index=True, unique=True)
    empleado_id = Column(Integer, nullable=True, index=True)  # Sin Foreign Key
    fecha_ingreso = Column(Date, nullable=True)
    fecha_baja = Column(Date, nullable=True)
    ingreso_bruto_mensual = Column(Numeric(12, 4), nullable=True)
    sueldo_diario = Column(Numeric(12, 4), nullable=True)
    salario_diario_integrado = Column(Numeric(12, 4), nullable=True)
    aplica_indemnizacion = Column(Integer, default=0)
    dias_indemnizacion = Column(Numeric(10, 4), default=30)
    subtotal_percepciones = Column(Numeric(12, 4), nullable=True)
    subtotal_exento = Column(Numeric(12, 4), nullable=True)
    subtotal_gravado = Column(Numeric(12, 4), nullable=True)
    total_isr_retencion = Column(Numeric(12, 4), nullable=True)
    total_descuentos = Column(Numeric(12, 4), nullable=True)
    neto_pagar = Column(Numeric(12, 4), nullable=True)
    neto_letras = Column(String(255), nullable=True)
    estado = Column(String(50), default="CALCULADO", index=True)
    creado_por = Column(Integer, nullable=True, index=True)  # Sin Foreign Key
    parametros_calculo = Column(JSON, nullable=True)
    creado_en = Column(DateTime, default=datetime.utcnow, index=True)

    __table_args__ = (Index("idx_finiquitos_emp_estado", "empleado_id", "estado"),)


class FiniquitoDetalle(Base):
    __tablename__ = "finiquito_detalles"

    id = Column(Integer, primary_key=True, index=True)
    finiquito_id = Column(Integer, nullable=True, index=True)  # Sin Foreign Key
    concepto = Column(String(150), nullable=True)
    importe_bruto = Column(Numeric(12, 4), nullable=True)
    importe_exento = Column(Numeric(12, 4), nullable=True)
    importe_gravado = Column(Numeric(12, 4), nullable=True)
    tipo = Column(String(20), nullable=True, index=True)  # PERCEPCION o DEDUCCION
    creado_en = Column(DateTime, default=datetime.utcnow)

    __table_args__ = (Index("idx_detalles_finiquito_tipo", "finiquito_id", "tipo"),)


class LogAuditoria(Base):
    __tablename__ = "log_auditoria"

    id = Column(Integer, primary_key=True, index=True)
    usuario_id = Column(Integer, nullable=True, index=True)
    usuario_correo = Column(String(150), nullable=True, index=True)
    accion = Column(String(100), nullable=True, index=True)
    modulo = Column(String(50), nullable=True, index=True)
    detalles = Column(Text, nullable=True)
    ip_origen = Column(String(50), nullable=True)
    creado_en = Column(DateTime, default=datetime.utcnow, index=True)

    __table_args__ = (Index("idx_audit_usr_accion", "usuario_id", "accion"),)


class FiniquitoVersion(Base):
    __tablename__ = "finiquito_versiones"
    id = Column(Integer, primary_key=True)
    finiquito_id = Column(Integer, nullable=False, index=True)
    datos = Column(JSON, nullable=False)
    creado_por = Column(Integer, nullable=False)
    creado_en = Column(DateTime, default=datetime.utcnow, nullable=False)
