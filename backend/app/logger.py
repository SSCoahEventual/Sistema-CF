import logging
import os
import json
import time
from logging.handlers import RotatingFileHandler
from pathlib import Path
from datetime import datetime

# Crear directorio de logs si no existe
LOGS_DIR = Path(__file__).resolve().parent.parent / "logs"
LOGS_DIR.mkdir(parents=True, exist_ok=True)

# Formateador estándar estructurado
class CustomJsonFormatter(logging.Formatter):
    def format(self, record):
        log_obj = {
            "timestamp": datetime.fromtimestamp(record.created).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if hasattr(record, "extra_data"):
            log_obj["extra"] = record.extra_data
        if record.exc_info:
            log_obj["exception"] = self.formatException(record.exc_info)
        return json.dumps(log_obj, ensure_ascii=False)

# Configurar Handlers con Rotación Automática (Max 5MB por archivo, max 5 copias)
max_bytes = 5 * 1024 * 1024 # 5 MB
backup_count = 5

# Handler App General (INFO, WARNING, ERROR)
app_handler = RotatingFileHandler(
    LOGS_DIR / "app.log",
    maxBytes=max_bytes,
    backupCount=backup_count,
    encoding="utf-8"
)
app_handler.setLevel(logging.INFO)
app_handler.setFormatter(logging.Formatter('[%(asctime)s] [%(levelname)s] [%(name)s]: %(message)s'))

# Handler de Auditoría (JSON Estructurado)
audit_handler = RotatingFileHandler(
    LOGS_DIR / "audit.log",
    maxBytes=max_bytes,
    backupCount=backup_count,
    encoding="utf-8"
)
audit_handler.setLevel(logging.INFO)
audit_handler.setFormatter(CustomJsonFormatter())

# Handler de Errores (ERROR, CRITICAL)
error_handler = RotatingFileHandler(
    LOGS_DIR / "error.log",
    maxBytes=max_bytes,
    backupCount=backup_count,
    encoding="utf-8"
)
error_handler.setLevel(logging.ERROR)
error_handler.setFormatter(logging.Formatter('[%(asctime)s] [%(levelname)s] [%(name)s]: %(message)s\n%(pathname)s:%(lineno)d'))

# Configurar Logger Principal
logger = logging.getLogger("finiquitos_app")
logger.setLevel(logging.INFO)
logger.addHandler(app_handler)
logger.addHandler(error_handler)

# Logger Específico de Auditoría
audit_logger = logging.getLogger("finiquitos_audit")
audit_logger.setLevel(logging.INFO)
audit_logger.addHandler(audit_handler)

def log_audit_event(usuario_id: int, correo: str, accion: str, modulo: str, detalles: str = "", ip: str = "127.0.0.1"):
    """Registra evento de auditoría en archivo de log con formato JSON estructurado."""
    extra = {
        "usuario_id": usuario_id,
        "correo": correo,
        "accion": accion,
        "modulo": modulo,
        "ip": ip,
        "detalles": detalles
    }
    audit_logger.info(f"AUDIT_EVENT: {accion} en {modulo} por {correo}", extra={"extra_data": extra})
