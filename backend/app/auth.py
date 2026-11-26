import hashlib
import hmac
import base64
import json
import time
import secrets
from typing import Optional, Dict, Any
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app import models

security = HTTPBearer(auto_error=False)

# -------------------------------------------------------------
# HASHING DE CONTRASEÑAS (PBKDF2-HMAC-SHA256 con 100,000 iteraciones)
# -------------------------------------------------------------
def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    salt_hex = salt.hex()
    iterations = 100000
    derived = hashlib.pbkdf2_hmac(
        'sha256',
        password.encode('utf-8'),
        salt,
        iterations
    )
    hash_hex = derived.hex()
    return f"pbkdf2:sha256:{iterations}${salt_hex}${hash_hex}"

def verify_password(plain_password: str, hashed_password: str) -> bool:
    if not hashed_password or not plain_password:
        return False
    try:
        if hashed_password.startswith("pbkdf2:sha256:"):
            parts = hashed_password.split("$")
            if len(parts) != 3:
                return False
            iterations = int(parts[0].split(":")[2])
            salt = bytes.fromhex(parts[1])
            expected_hash = parts[2]
            
            derived = hashlib.pbkdf2_hmac(
                'sha256',
                plain_password.encode('utf-8'),
                salt,
                iterations
            )
            return hmac.compare_digest(derived.hex(), expected_hash)
        return False
    except Exception:
        return False

# -------------------------------------------------------------
# FIRMA Y VERIFICACIÓN JWT (HS256)
# -------------------------------------------------------------
def _b64_url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('utf-8')

def _b64_url_decode(data_str: str) -> bytes:
    padding = 4 - (len(data_str) % 4)
    if padding != 4:
        data_str += '=' * padding
    return base64.urlsafe_b64decode(data_str.encode('utf-8'))

def create_access_token(data: dict, expires_seconds: int = 28800) -> str:
    validate_secret()
    header = {"alg": "HS256", "typ": "JWT"}
    payload = data.copy()
    now = int(time.time())
    payload["iat"] = now
    payload["exp"] = now + expires_seconds
    
    header_b64 = _b64_url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))
    payload_b64 = _b64_url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))
    
    signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
    secret_bytes = settings.SECRET_KEY.encode('utf-8')
    signature = hmac.new(secret_bytes, signing_input, hashlib.sha256).digest()
    sig_b64 = _b64_url_encode(signature)
    
    return f"{header_b64}.{payload_b64}.{sig_b64}"

def decode_access_token(token: str) -> Optional[dict]:
    try:
        validate_secret()
        parts = token.split(".")
        if len(parts) != 3:
            return None
        header_b64, payload_b64, sig_b64 = parts
        if json.loads(_b64_url_decode(header_b64)).get("alg") != "HS256":
            return None
        
        signing_input = f"{header_b64}.{payload_b64}".encode('utf-8')
        secret_bytes = settings.SECRET_KEY.encode('utf-8')
        expected_sig = hmac.new(secret_bytes, signing_input, hashlib.sha256).digest()
        actual_sig = _b64_url_decode(sig_b64)
        
        if not hmac.compare_digest(expected_sig, actual_sig):
            return None
            
        payload_bytes = _b64_url_decode(payload_b64)
        payload = json.loads(payload_bytes.decode('utf-8'))
        
        if payload.get("exp", 0) <= int(time.time()):
            return None
            
        return payload
    except Exception:
        return None

CATALOGO_PERMISOS = [
    {"clave": "finiquitos:calcular", "nombre": "Realizar Cálculos de Finiquito", "modulo": "Calculadora"},
    {"clave": "finiquitos:editar", "nombre": "Re-editar Finiquitos Creados", "modulo": "Calculadora"},
    {"clave": "finiquitos:historial:ver", "nombre": "Ver Historial y Recibos", "modulo": "Historial"},
    {"clave": "finiquitos:historial:eliminar", "nombre": "Eliminar Finiquitos de Historial", "modulo": "Historial"},
    {"clave": "fiscal:ver", "nombre": "Ver Parámetros Fiscales", "modulo": "Parámetros Fiscales"},
    {"clave": "fiscal:editar", "nombre": "Editar Parámetros Fiscales e ISR", "modulo": "Parámetros Fiscales"},
    {"clave": "usuarios:gestionar", "nombre": "Administrar Cuentas y Permisos", "modulo": "Usuarios"},
    {"clave": "bitacora:ver", "nombre": "Ver Bitácora de Auditoría", "modulo": "Bitácora"},
]

DEFAULT_ROLE_PERMISSIONS = {
    "ADMIN": [p["clave"] for p in CATALOGO_PERMISOS],
    "AUDITOR": ["finiquitos:historial:ver", "bitacora:ver", "fiscal:ver"],
    "CALCULADOR": [
        "finiquitos:calcular",
        "finiquitos:editar",
        "finiquitos:historial:ver",
        "fiscal:ver"
    ]
}

def obtener_permisos_usuario(user: models.Usuario) -> list:
    if user.permisos is not None:
        return user.permisos
    return DEFAULT_ROLE_PERMISSIONS.get(user.rol or "CALCULADOR", [])

def get_current_user(
    auth: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db)
) -> models.Usuario:
    if not auth or not auth.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No se proporcionó un token de autorización válido",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    payload = decode_access_token(auth.credentials)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expirado o inválido",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    correo = payload.get("sub")
    if not correo:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token no contiene un identificador válido",
        )
        
    user = db.query(models.Usuario).filter(models.Usuario.correo == correo, models.Usuario.activo == 1).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario inactivo o no existe",
        )
        
    # Asegurar que el objeto de usuario tenga la propiedad permisos calculada
    if user.permisos is None:
        user.permisos = DEFAULT_ROLE_PERMISSIONS.get(user.rol or "CALCULADOR", [])
        
    return user


def require_role(allowed_roles: list):
    """Dependencia para restringir acceso a endpoints por rol (ej: require_role(["ADMIN"]))"""
    def role_checker(current_user: models.Usuario = Depends(get_current_user)) -> models.Usuario:
        if current_user.rol not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No tiene permisos suficientes para realizar esta acción"
            )
        return current_user
    return role_checker


def require_permission(permission_code: str):
    """Dependencia para restringir acceso por permiso granular dinámico"""
    def permission_checker(current_user: models.Usuario = Depends(get_current_user)) -> models.Usuario:
        if current_user.rol == "ADMIN":
            return current_user
        
        user_perms = obtener_permisos_usuario(current_user)
        if permission_code not in user_perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"No cuenta con el permiso '{permission_code}' necesario para esta acción."
            )
        return current_user
    return permission_checker




_BLOCKED_SECRET_HASHES = {
    "0bbd8264aca4d134cad66ed08b33eca27d5034fa2ef9ca18895963ef3a1a9d9a",
}


def validate_secret():
    key = settings.SECRET_KEY
    if len(key) < 32 or hashlib.sha256(key.encode("utf-8")).hexdigest() in _BLOCKED_SECRET_HASHES:
        raise RuntimeError("Configure SECRET_KEY con un secreto aleatorio propio de al menos 32 caracteres")
