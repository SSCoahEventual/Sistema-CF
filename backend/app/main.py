from fastapi import FastAPI, Depends, HTTPException, status, Request, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from datetime import date, datetime
from decimal import Decimal
import uuid
import json
import time

from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from fastapi.responses import JSONResponse
from contextvars import ContextVar
from app.migrations import upgrade
from app.config import settings
from app.database import engine, Base, get_db, SessionLocal
from app import models, schemas
from app.auth import (
    hash_password, verify_password, create_access_token, get_current_user,
    require_role, require_permission, CATALOGO_PERMISOS, DEFAULT_ROLE_PERMISSIONS, validate_secret
)
from app.logger import logger, log_audit_event
from app.services.calculadora import (
    calcular_finiquito, cuadrar_monto_deseado, UMA_DEFAULT, SMG_DEFAULT,
    TABLA_ISR_DEFAULT, TABLA_VACACIONES_DEFAULT
)

# Create DB tables


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="API REST Profesional para Cálculo y Gestión de Finiquitos e Indemnizaciones Laborales"
)

# CORS setup for React SPA
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

request_ip = ContextVar("request_ip", default="")

@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError):
    return JSONResponse(status_code=409, content={"detail": "El registro entra en conflicto con datos existentes. Actualiza e intenta nuevamente."})

# Middleware de Rendimiento y Logging de Peticiones HTTP
@app.middleware("http")
async def http_logging_middleware(request: Request, call_next):
    start_time = time.time()
    token = request_ip.set(request.client.host if request.client else "")
    try:
        response = await call_next(request)
    finally:
        request_ip.reset(token)
    process_time_ms = (time.time() - start_time) * 1000
    response.headers["X-Process-Time"] = f"{process_time_ms:.2f}ms"
    
    client_ip = request.client.host if request.client else "127.0.0.1"
    logger.info(f"{request.method} {request.url.path} - HTTP {response.status_code} - {process_time_ms:.2f}ms - IP: {client_ip}")
    return response

def registrar_evento_auditoria(db: Session, usuario_id: Optional[int], correo: str, accion: str, modulo: str, detalles: str = "", ip: str = ""):
    """Registra auditoría tanto en la BD como en el archivo de log rotativo audit.log"""
    try:
        log_db = models.LogAuditoria(
            usuario_id=usuario_id,
            usuario_correo=correo,
            accion=accion,
            modulo=modulo,
            detalles=detalles,
            ip_origen=ip or request_ip.get()
        )
        db.add(log_db)
        db.commit()
        log_audit_event(usuario_id or 0, correo, accion, modulo, detalles, ip)
    except Exception as e:
        db.rollback()
        logger.error(f"Error al guardar log de auditoria en BD: {e}")

@app.on_event("startup")
def startup_db_seed():
    validate_secret()
    models.Base.metadata.create_all(bind=engine)
    upgrade(engine)
    with SessionLocal() as db:
        if db.query(models.Usuario).count() == 0:
            if not settings.ADMIN_EMAIL or len(settings.ADMIN_PASSWORD) < 12:
                raise RuntimeError("Configure INITIAL_ADMIN_EMAIL e INITIAL_ADMIN_PASSWORD (mínimo 12 caracteres) para el alta inicial")
            db.add(models.Usuario(nombre="ADMINISTRADOR", correo=settings.ADMIN_EMAIL.strip().lower(),
                                 password_hash=hash_password(settings.ADMIN_PASSWORD), rol="ADMIN", activo=1))
        if not db.query(models.ConfiguracionFiscal).filter_by(ejercicio_fiscal=2026).first():
            db.add(models.ConfiguracionFiscal(ejercicio_fiscal=2026, uma_diaria=UMA_DEFAULT,
                smg_diario=SMG_DEFAULT, tabla_isr_art96=TABLA_ISR_DEFAULT,
                tabla_vacaciones_lft=TABLA_VACACIONES_DEFAULT))
        db.commit()

@app.get("/")
def read_root():
    return {
        "status": "online",
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "docs": "/docs"
    }

# -------------------------------------------------------------
# ENDPOINTS: Autenticación, Usuarios y Bitácora
# -------------------------------------------------------------
@app.post("/api/auth/login", response_model=schemas.TokenResponse)
def login_usuario(payload: schemas.LoginRequest, request: Request, db: Session = Depends(get_db)):
    correo = payload.correo.strip().lower()
    client_ip = request.client.host if request.client else "127.0.0.1"
    user = db.query(models.Usuario).filter(models.Usuario.correo == correo).first()
    
    if not user or not verify_password(payload.password, user.password_hash):
        registrar_evento_auditoria(db, None, correo, "LOGIN_FALLIDO", "AUTH", "Credenciales incorrectas", client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Correo electrónico o contraseña incorrectos"
        )
        
    if user.activo != 1:
        registrar_evento_auditoria(db, user.id, user.correo, "LOGIN_BLOQUEADO", "AUTH", "Intento de acceso de usuario inactivo", client_ip)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La cuenta de usuario se encuentra inactiva. Contacte al administrador."
        )

    access_token = create_access_token({
        "sub": user.correo,
        "id": user.id,
        "nombre": user.nombre,
        "rol": user.rol
    })
    
    registrar_evento_auditoria(db, user.id, user.correo, "LOGIN_EXITOSO", "AUTH", f"Inicio de sesión exitoso con rol {user.rol}", client_ip)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "usuario": user
    }

@app.get("/api/auth/me", response_model=schemas.UsuarioOut)
def obtener_perfil_usuario(current_user: models.Usuario = Depends(get_current_user)):
    return current_user

@app.get("/api/permisos/catalogo")
def obtener_catalogo_permisos(current_user: models.Usuario = Depends(get_current_user)):
    return CATALOGO_PERMISOS

@app.get("/api/logs/auditoria", response_model=List[schemas.LogAuditoriaOut])
def obtener_bitacora_auditoria(
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("bitacora:ver"))
):
    return db.query(models.LogAuditoria).order_by(models.LogAuditoria.id.desc()).limit(limit).all()

# -------------------------------------------------------------
# ENDPOINTS: Gestión de Usuarios (CRUD)
# -------------------------------------------------------------
@app.get("/api/usuarios", response_model=List[schemas.UsuarioOut])
def listar_usuarios(
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("usuarios:gestionar"))
):
    return db.query(models.Usuario).order_by(models.Usuario.id.desc()).all()

@app.post("/api/usuarios", response_model=schemas.UsuarioOut)
def crear_usuario(
    payload: schemas.UsuarioCreate,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("usuarios:gestionar"))
):
    validar_permisos(payload.permisos)
    correo_clean = payload.correo.strip().lower()
    existente = db.query(models.Usuario).filter(models.Usuario.correo == correo_clean).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe un usuario registrado con este correo electrónico."
        )

    rol_asig = payload.rol or "CALCULADOR"
    permisos_asig = payload.permisos if payload.permisos is not None else DEFAULT_ROLE_PERMISSIONS.get(rol_asig, [])

    nuevo_usuario = models.Usuario(
        nombre=payload.nombre.strip(),
        correo=correo_clean,
        password_hash=hash_password(payload.password),
        rol=rol_asig,
        permisos=permisos_asig,
        activo=payload.activo if payload.activo is not None else 1
    )
    db.add(nuevo_usuario)
    db.commit()
    db.refresh(nuevo_usuario)

    registrar_evento_auditoria(
        db, current_user.id, current_user.correo,
        "USUARIO_CREADO", "USUARIOS",
        f"Creado usuario {nuevo_usuario.correo} ({nuevo_usuario.rol})"
    )

    return nuevo_usuario

@app.put("/api/usuarios/{usuario_id}", response_model=schemas.UsuarioOut)
def actualizar_usuario(
    usuario_id: int,
    payload: schemas.UsuarioUpdate,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("usuarios:gestionar"))
):
    usuario = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    validar_permisos(payload.permisos)
    if usuario.rol == "ADMIN" and usuario.activo == 1 and ((payload.rol is not None and payload.rol != "ADMIN") or payload.activo == 0):
        proteger_ultimo_admin(db, usuario)

    if payload.nombre is not None:
        usuario.nombre = payload.nombre.strip()

    if payload.correo is not None:
        correo_clean = payload.correo.strip().lower()
        if correo_clean != usuario.correo:
            dup = db.query(models.Usuario).filter(models.Usuario.correo == correo_clean, models.Usuario.id != usuario_id).first()
            if dup:
                raise HTTPException(status_code=400, detail="El correo ya está en uso por otro usuario.")
            usuario.correo = correo_clean

    if payload.password:
        usuario.password_hash = hash_password(payload.password)

    if payload.rol is not None:
        usuario.rol = payload.rol

    if payload.permisos is not None:
        usuario.permisos = payload.permisos

    if payload.activo is not None:
        usuario.activo = payload.activo

    db.commit()
    db.refresh(usuario)

    registrar_evento_auditoria(
        db, current_user.id, current_user.correo,
        "USUARIO_ACTUALIZADO", "USUARIOS",
        f"Actualizado usuario ID {usuario.id} ({usuario.correo})"
    )

    return usuario

@app.delete("/api/usuarios/{usuario_id}")
def eliminar_usuario(
    usuario_id: int,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("usuarios:gestionar"))
):
    if current_user.id == usuario_id:
        raise HTTPException(
            status_code=400,
            detail="No puedes eliminar tu propia cuenta de usuario en sesión activa."
        )

    usuario = db.query(models.Usuario).filter(models.Usuario.id == usuario_id).first()
    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    proteger_ultimo_admin(db, usuario)
    correo_elim = usuario.correo
    db.delete(usuario)
    db.commit()

    registrar_evento_auditoria(
        db, current_user.id, current_user.correo,
        "USUARIO_ELIMINADO", "USUARIOS",
        f"Eliminado usuario ID {usuario_id} ({correo_elim})"
    )

    return {"ok": True, "message": "Usuario eliminado correctamente"}

# -------------------------------------------------------------
# ENDPOINT: Configuración Fiscal Parametrizable (UMA, SMG, Tarifa Art 96)
# -------------------------------------------------------------
@app.get("/api/configuracion")
def obtener_configuracion_fiscal(
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("fiscal:ver"))
):
    cfg = db.query(models.ConfiguracionFiscal).order_by(models.ConfiguracionFiscal.ejercicio_fiscal.desc()).first()
    if not cfg:
        return {
            "ejercicio_fiscal": 2026,
            "uma_diaria": float(UMA_DEFAULT),
            "smg_diario": float(SMG_DEFAULT),
            "tabla_isr_art96": TABLA_ISR_DEFAULT,
            "tabla_vacaciones_lft": TABLA_VACACIONES_DEFAULT
        }
        
    return {
        "id": cfg.id,
        "ejercicio_fiscal": cfg.ejercicio_fiscal,
        "uma_diaria": float(cfg.uma_diaria) if cfg.uma_diaria else float(UMA_DEFAULT),
        "smg_diario": float(cfg.smg_diario) if cfg.smg_diario else float(SMG_DEFAULT),
        "tabla_isr_art96": cfg.tabla_isr_art96 or TABLA_ISR_DEFAULT,
        "tabla_vacaciones_lft": cfg.tabla_vacaciones_lft or TABLA_VACACIONES_DEFAULT
    }

@app.post("/api/configuracion")
def guardar_configuracion_fiscal(
    payload: schemas.ConfiguracionFiscalRequest,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("fiscal:editar"))
):
    payload = payload.model_dump(mode="json", exclude_none=True)
    ejercicio = payload["ejercicio_fiscal"]
    uma = Decimal(str(payload.get("uma_diaria", UMA_DEFAULT)))
    smg = Decimal(str(payload.get("smg_diario", SMG_DEFAULT)))
    tabla_isr = payload.get("tabla_isr_art96", TABLA_ISR_DEFAULT)
    tabla_vac = payload.get("tabla_vacaciones_lft")
    
    cfg = db.query(models.ConfiguracionFiscal).filter(models.ConfiguracionFiscal.ejercicio_fiscal == ejercicio).first()
    if not cfg:
        cfg = models.ConfiguracionFiscal(
            ejercicio_fiscal=ejercicio,
            uma_diaria=uma,
            smg_diario=smg,
            tabla_isr_art96=tabla_isr,
            tabla_vacaciones_lft=tabla_vac or TABLA_VACACIONES_DEFAULT
        )
        db.add(cfg)
    else:
        cfg.uma_diaria = uma
        cfg.smg_diario = smg
        cfg.tabla_isr_art96 = tabla_isr
        if tabla_vac is not None:
            cfg.tabla_vacaciones_lft = tabla_vac
        
    db.commit()
    registrar_evento_auditoria(db, current_user.id, current_user.correo, "CONFIGURACION_ACTUALIZADA", "CONFIGURACION", f"Ejercicio fiscal {ejercicio}, UMA: {uma}, SMG: {smg}")
    return {"ok": True, "message": f"Configuración fiscal {ejercicio} guardada correctamente"}

# -------------------------------------------------------------
# ENDPOINT: Cálculo de Finiquito en Tiempo Real
# -------------------------------------------------------------
def calcular_solicitud(req, db):
    cfg = db.query(models.ConfiguracionFiscal).filter_by(ejercicio_fiscal=req.fecha_baja.year).first()
    if cfg is None:
        raise HTTPException(400, "No hay configuración fiscal para el año de baja")
    campos = ["fecha_ingreso", "fecha_baja", "tipo_trabajador", "dias_trabajados_anio",
              "aguinaldo_disfrutado", "prima_vacacional_disfrutada", "aplica_indemnizacion",
              "dias_indemnizacion", "incluye_20_dias_anio", "incluye_prima_antiguedad"]
    kwargs = {k: getattr(req, k) for k in campos}
    for k in ["ingreso_bruto_mensual", "dias_vacaciones_disfrutados", "dias_vacaciones_periodo_anterior",
              "dias_aguinaldo_disfrutados", "dias_prima_vacacional_disfrutados", "viaticos_no_comprobados",
              "quincenas_no_devengadas", "pension_alimenticia", "otros_descuentos"]:
        kwargs[k] = Decimal(str(getattr(req, k)))
    try:
        return calcular_finiquito(**kwargs, uma_diaria=cfg.uma_diaria, smg_diario=cfg.smg_diario,
            tabla_isr=cfg.tabla_isr_art96, tabla_vacaciones=cfg.tabla_vacaciones_lft)
    except (ValueError, ArithmeticError) as exc:
        raise HTTPException(400, str(exc)) from exc


def guardar_finiquito(req, resultado, db, user, fin=None):
    if not (req.nombre_completo or "").strip():
        raise HTTPException(422, "El nombre del empleado es obligatorio para guardar")
    for value in resultado["totales"].values():
        if isinstance(value, (int, float)) and abs(value) >= 100000000:
            raise HTTPException(422, "El resultado excede el importe máximo permitido")
    try:
        if fin is not None:
            # Preserve the previous document before replacing any values.
            anterior = obtener_finiquito_detalle(fin.id, db, user)
            db.add(models.FiniquitoVersion(finiquito_id=fin.id, creado_por=user.id,
                datos=json.loads(json.dumps(anterior, default=str))))
            emp = db.get(models.Empleado, fin.empleado_id)
        else:
            emp = db.get(models.Empleado, req.empleado_id) if req.empleado_id else None
            if req.empleado_id and emp is None:
                raise HTTPException(404, "Empleado no encontrado")
            coincidencias = []
            for campo in ("rfc", "curp"):
                valor = getattr(req, campo)
                if valor:
                    coincidencias.extend(db.query(models.Empleado).filter(getattr(models.Empleado, campo) == valor).all())
            ids = {e.id for e in coincidencias}
            if len(ids) > 1 or (emp and ids and ids != {emp.id}):
                raise HTTPException(409, "RFC y CURP corresponden a empleados diferentes o duplicados")
            if emp is None and coincidencias:
                emp = coincidencias[0]
        if emp is None:
            emp = models.Empleado()
            db.add(emp)
        for campo in ("rfc", "curp"):
            valor = getattr(req, campo)
            if valor and db.query(models.Empleado).filter(getattr(models.Empleado, campo) == valor, models.Empleado.id != emp.id).first():
                raise HTTPException(409, "La identidad pertenece a otro empleado")
        for campo in ("nombre_completo", "rfc", "curp", "organismo", "centro_trabajo", "puesto", "clave_plaza", "tipo_trabajador"):
            setattr(emp, campo, getattr(req, campo))
        db.flush()
        nuevo = fin is None
        if nuevo:
            fin = models.Finiquito(folio=f"FIN-{datetime.now():%Y%m%d}-{uuid.uuid4().hex.upper()}",
                empleado_id=emp.id, creado_por=user.id, estado="CALCULADO")
            db.add(fin)
        for campo in ("fecha_ingreso", "fecha_baja", "dias_indemnizacion"):
            setattr(fin, campo, getattr(req, campo))
        fin.aplica_indemnizacion = int(req.aplica_indemnizacion)
        for campo in ("ingreso_bruto_mensual", "sueldo_diario", "salario_diario_integrado"):
            setattr(fin, campo, Decimal(str(resultado["sueldos"][campo])))
        for campo in ("subtotal_percepciones", "subtotal_exento", "subtotal_gravado", "total_isr_retencion", "total_descuentos", "neto_pagar"):
            setattr(fin, campo, Decimal(str(resultado["totales"][campo])))
        fin.neto_letras = resultado["totales"]["neto_letras"]
        fin.parametros_calculo = {**req.model_dump(mode="json"), "_calculo": resultado}
        db.flush()
        db.query(models.FiniquitoDetalle).filter_by(finiquito_id=fin.id).delete()
        for item in resultado["detalles"]:
            db.add(models.FiniquitoDetalle(finiquito_id=fin.id, concepto=item["concepto"], tipo=item["tipo"],
                importe_bruto=Decimal(str(item["bruto"])), importe_exento=Decimal(str(item["exento"])),
                importe_gravado=Decimal(str(item["gravado"]))))
        db.add(models.LogAuditoria(usuario_id=user.id, usuario_correo=user.correo,
            accion="CALCULO_REALIZADO" if nuevo else "FINIQUITO_ACTUALIZADO", modulo="CALCULADORA",
            ip_origen=request_ip.get(), detalles=f"Folio: {fin.folio}; Neto: {fin.neto_pagar}"))
        db.commit()
        return {"ok": True, "finiquito_id": fin.id, "folio": fin.folio, "calculo": resultado}
    except Exception:
        db.rollback()
        raise


@app.post("/api/calculo")
def realizar_calculo_finiquito(req: schemas.CalculoRequest, db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(get_current_user)):
    if req.guardar_historial:
        require_permission("finiquitos:calcular")(current_user)
    elif current_user.rol != "ADMIN" and not {"finiquitos:calcular", "finiquitos:editar"}.intersection(current_user.permisos or []):
        raise HTTPException(403, "No tiene permiso para calcular ni editar")
    resultado = calcular_solicitud(req, db)
    if req.guardar_historial:
        return guardar_finiquito(req, resultado, db, current_user)
    return {"ok": True, "finiquito_id": None, "folio": None, "calculo": resultado}

# -------------------------------------------------------------
# ENDPOINT: Cuadre Automático a Monto Deseado (Cálculo Inverso)
# -------------------------------------------------------------
@app.post("/api/cuadrar-monto")
def api_cuadrar_monto(
    req: schemas.CuadreRequest,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:calcular"))
):
    cfg = db.query(models.ConfiguracionFiscal).filter_by(ejercicio_fiscal=req.fecha_baja.year).first()
    if not cfg:
        raise HTTPException(400, "No hay configuración fiscal para el año de baja")
    uma_activa = Decimal(str(cfg.uma_diaria)) if cfg and cfg.uma_diaria else UMA_DEFAULT
    smg_activo = Decimal(str(cfg.smg_diario)) if cfg and cfg.smg_diario else SMG_DEFAULT
    tabla_isr_activa = cfg.tabla_isr_art96 if cfg and cfg.tabla_isr_art96 else TABLA_ISR_DEFAULT
    tabla_vac_activa = cfg.tabla_vacaciones_lft if cfg and cfg.tabla_vacaciones_lft else TABLA_VACACIONES_DEFAULT

    try:
        res = cuadrar_monto_deseado(
            monto_objetivo=Decimal(str(req.monto_objetivo)),
            tipo_objetivo=req.tipo_objetivo or "NETO",
            fecha_ingreso=req.fecha_ingreso,
            fecha_baja=req.fecha_baja,
            ingreso_bruto_mensual=Decimal(str(req.ingreso_bruto_mensual)),
            tipo_trabajador=req.tipo_trabajador or "EVENTUAL",
            dias_trabajados_anio=req.dias_trabajados_anio,
            dias_aguinaldo_disfrutados=Decimal(str(req.dias_aguinaldo_disfrutados)),
            aguinaldo_disfrutado=req.aguinaldo_disfrutado,
            dias_prima_vacacional_disfrutados=Decimal(str(req.dias_prima_vacacional_disfrutados)),
            prima_vacacional_disfrutada=req.prima_vacacional_disfrutada,
            aplica_indemnizacion=req.aplica_indemnizacion,
            dias_indemnizacion=req.dias_indemnizacion,
            incluye_20_dias_anio=req.incluye_20_dias_anio,
            incluye_prima_antiguedad=req.incluye_prima_antiguedad,
            viaticos_no_comprobados=Decimal(str(req.viaticos_no_comprobados)),
            quincenas_no_devengadas=Decimal(str(req.quincenas_no_devengadas)),
            pension_alimenticia=Decimal(str(req.pension_alimenticia)),
            otros_descuentos=Decimal(str(req.otros_descuentos)),
            uma_diaria=uma_activa,
            smg_diario=smg_activo,
            tabla_isr=tabla_isr_activa,
            tabla_vacaciones=tabla_vac_activa
        )
        return {"ok": True, **res}
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error al cuadrar monto: {str(e)}")

# -------------------------------------------------------------
# ENDPOINTS: Empleados
# -------------------------------------------------------------
@app.get("/api/empleados", response_model=List[schemas.EmpleadoOut])
def listar_empleados(
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(get_current_user)
):
    return db.query(models.Empleado).order_by(models.Empleado.id.desc()).all()

@app.post("/api/empleados", response_model=schemas.EmpleadoOut)
def crear_empleado(
    emp: schemas.EmpleadoCreate,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:calcular"))
):
    nuevo = models.Empleado(**emp.dict())
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return nuevo

# -------------------------------------------------------------
# ENDPOINTS: Historial de Finiquitos
# -------------------------------------------------------------
@app.get("/api/finiquitos")
def listar_finiquitos(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    q: str = Query("", max_length=200),
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:historial:ver"))
):
    query = db.query(models.Finiquito, models.Empleado).outerjoin(models.Empleado, models.Empleado.id == models.Finiquito.empleado_id).filter(or_(models.Finiquito.estado.is_(None), models.Finiquito.estado != "ELIMINADO"))
    if q.strip():
        term = "%" + q.strip() + "%"
        query = query.filter(or_(models.Finiquito.folio.ilike(term), models.Empleado.nombre_completo.ilike(term), models.Empleado.rfc.ilike(term)))
    finiquitos = query.order_by(models.Finiquito.id.desc()).offset(offset).limit(limit).all()
    resultado = []
    for f, emp in finiquitos:
        resultado.append({
            "id": f.id,
            "folio": f.folio,
            "empleado_id": f.empleado_id,
            "empleado_nombre": emp.nombre_completo if emp else "N/A",
            "rfc": emp.rfc if emp else "",
            "curp": emp.curp if emp else "",
            "fecha_ingreso": str(f.fecha_ingreso),
            "fecha_baja": str(f.fecha_baja),
            "neto_pagar": float(f.neto_pagar) if f.neto_pagar else 0.0,
            "neto_letras": f.neto_letras,
            "estado": f.estado,
            "creado_en": f.creado_en.isoformat() if f.creado_en else ""
        })
    return resultado

@app.get("/api/finiquitos/{finiquito_id}")
def obtener_finiquito_detalle(
    finiquito_id: int,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:historial:ver"))
):
    f = db.query(models.Finiquito).filter(models.Finiquito.id == finiquito_id).first()
    if not f or f.estado == "ELIMINADO":
        raise HTTPException(status_code=404, detail="Finiquito no encontrado")
        
    emp = db.query(models.Empleado).filter(models.Empleado.id == f.empleado_id).first()
    detalles = db.query(models.FiniquitoDetalle).filter(models.FiniquitoDetalle.finiquito_id == finiquito_id).all()
    
    # Reconstrucción defensiva de parametros de cálculo si es un registro previo sin json
    parametros = dict(f.parametros_calculo or {})
    calculo_guardado = parametros.pop("_calculo", None)
    if not parametros:
        viaticos = 0.0
        quincenas = 0.0
        pension = 0.0
        otros = 0.0
        incluye_prima = False
        incluye_20dias = False
        for d in detalles:
            c_upper = (d.concepto or "").upper()
            if "VIATICOS" in c_upper:
                viaticos = float(d.importe_bruto or 0.0)
            elif "QUINCENAS" in c_upper:
                quincenas = float(d.importe_bruto or 0.0)
            elif "PENSION" in c_upper:
                pension = float(d.importe_bruto or 0.0)
            elif "OTROS DESCUENTOS" in c_upper or "DEDUCCION ADICIONAL" in c_upper:
                otros = float(d.importe_bruto or 0.0)
            elif "PRIMA DE ANTIGÜEDAD" in c_upper or "PRIMA DE ANTIGUEDAD" in c_upper:
                incluye_prima = True
            elif "20 DIAS" in c_upper:
                incluye_20dias = True

        inicio_anio_baja = date(f.fecha_baja.year, 1, 1)
        inicio_calc_anio = f.fecha_ingreso if f.fecha_ingreso > inicio_anio_baja else inicio_anio_baja
        dias_trabajados_anio_calc = (f.fecha_baja - inicio_calc_anio).days + 1

        parametros = {
            "empleado_id": f.empleado_id,
            "nombre_completo": emp.nombre_completo if emp else "",
            "rfc": emp.rfc if emp else "",
            "curp": emp.curp if emp else "",
            "organismo": emp.organismo if emp else "",
            "centro_trabajo": emp.centro_trabajo if emp else "",
            "puesto": emp.puesto if emp else "",
            "clave_plaza": emp.clave_plaza if emp else "",
            "tipo_trabajador": emp.tipo_trabajador if emp else "EVENTUAL",
            "fecha_ingreso": str(f.fecha_ingreso),
            "fecha_baja": str(f.fecha_baja),
            "ingreso_bruto_mensual": float(f.ingreso_bruto_mensual or 0.0),
            "dias_trabajados_anio": dias_trabajados_anio_calc,
            "dias_aguinaldo_disfrutados": 0.0,
            "aguinaldo_disfrutado": False,
            "dias_prima_vacacional_disfrutados": 0.0,
            "prima_vacacional_disfrutada": False,
            "aplica_indemnizacion": bool(f.aplica_indemnizacion),
            "dias_indemnizacion": f.dias_indemnizacion if f.dias_indemnizacion is not None else 30,
            "incluye_20_dias_anio": incluye_20dias,
            "incluye_prima_antiguedad": incluye_prima,
            "viaticos_no_comprobados": viaticos,
            "quincenas_no_devengadas": quincenas,
            "pension_alimenticia": pension,
            "otros_descuentos": otros
        }

    return {
        "id": f.id,
        "folio": f.folio,
        "fecha_ingreso": str(f.fecha_ingreso),
        "fecha_baja": str(f.fecha_baja),
        "ingreso_bruto_mensual": float(f.ingreso_bruto_mensual) if f.ingreso_bruto_mensual else 0.0,
        "sueldo_diario": float(f.sueldo_diario) if f.sueldo_diario else 0.0,
        "salario_diario_integrado": float(f.salario_diario_integrado) if f.salario_diario_integrado else 0.0,
        "aplica_indemnizacion": bool(f.aplica_indemnizacion),
        "dias_indemnizacion": f.dias_indemnizacion if f.dias_indemnizacion is not None else 30,
        "subtotal_percepciones": float(f.subtotal_percepciones) if f.subtotal_percepciones else 0.0,
        "subtotal_exento": float(f.subtotal_exento) if f.subtotal_exento else 0.0,
        "subtotal_gravado": float(f.subtotal_gravado) if f.subtotal_gravado else 0.0,
        "total_isr_retencion": float(f.total_isr_retencion) if f.total_isr_retencion else 0.0,
        "total_descuentos": float(f.total_descuentos) if f.total_descuentos else 0.0,
        "neto_pagar": float(f.neto_pagar) if f.neto_pagar else 0.0,
        "neto_letras": f.neto_letras,
        "estado": f.estado,
        "creado_en": f.creado_en.isoformat() if f.creado_en else "",
        "parametros_calculo": parametros,
        "calculo": calculo_guardado,
        "documento_legacy": calculo_guardado is None,
        "empleado": {
            "id": emp.id if emp else None,
            "nombre_completo": emp.nombre_completo if emp else "",
            "rfc": emp.rfc if emp else "",
            "curp": emp.curp if emp else "",
            "clave_plaza": emp.clave_plaza if emp else "",
            "puesto": emp.puesto if emp else "",
            "organismo": emp.organismo if emp else "",
            "centro_trabajo": emp.centro_trabajo if emp else "",
            "tipo_trabajador": emp.tipo_trabajador if emp else ""
        },
        "detalles": [
            {
                "id": d.id,
                "concepto": d.concepto,
                "importe_bruto": float(d.importe_bruto) if d.importe_bruto else 0.0,
                "importe_exento": float(d.importe_exento) if d.importe_exento else 0.0,
                "importe_gravado": float(d.importe_gravado) if d.importe_gravado else 0.0,
                "tipo": d.tipo
            } for d in detalles
        ]
    }

@app.put("/api/finiquitos/{finiquito_id}")
def actualizar_finiquito(finiquito_id: int, req: schemas.CalculoRequest, db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:editar"))):
    fin = db.query(models.Finiquito).filter_by(id=finiquito_id).with_for_update().first()
    if not fin or fin.estado == "ELIMINADO":
        raise HTTPException(404, "Finiquito no encontrado")
    return guardar_finiquito(req, calcular_solicitud(req, db), db, current_user, fin)


@app.get("/api/finiquitos/{finiquito_id}/versiones")
def listar_versiones(finiquito_id: int, db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:historial:ver"))):
    return [{"id": v.id, "creado_en": v.creado_en, "datos": v.datos} for v in
        db.query(models.FiniquitoVersion).filter_by(finiquito_id=finiquito_id).order_by(models.FiniquitoVersion.id.desc()).all()]

@app.delete("/api/finiquitos/{finiquito_id}")
def eliminar_finiquito(
    finiquito_id: int,
    db: Session = Depends(get_db),
    current_user: models.Usuario = Depends(require_permission("finiquitos:historial:eliminar"))
):
    f = db.query(models.Finiquito).filter(models.Finiquito.id == finiquito_id).first()
    if not f or f.estado == "ELIMINADO":
        raise HTTPException(status_code=404, detail="Finiquito no encontrado")
        
    folio_elim = f.folio
    f.estado = "ELIMINADO"
    db.add(models.LogAuditoria(usuario_id=current_user.id, usuario_correo=current_user.correo,
        accion="FINIQUITO_ELIMINADO", modulo="HISTORIAL", ip_origen=request_ip.get(), detalles=f"Folio: {folio_elim}"))
    db.commit()
    

    return {"ok": True, "message": "Finiquito eliminado correctamente"}


def validar_permisos(permisos):
    if permisos is not None and set(permisos) - {p["clave"] for p in CATALOGO_PERMISOS}:
        raise HTTPException(422, "Permiso desconocido")


def proteger_ultimo_admin(db, usuario):
    if usuario.rol == "ADMIN" and usuario.activo == 1 and db.query(models.Usuario).filter_by(rol="ADMIN", activo=1).count() <= 1:
        raise HTTPException(409, "Debe permanecer al menos un administrador activo")
