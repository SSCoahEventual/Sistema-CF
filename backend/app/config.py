import os
from pathlib import Path

# Cargar variables de entorno desde el archivo .env si existe
env_path = Path(__file__).resolve().parent.parent / ".env"
if env_path.exists():
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, val = line.split("=", 1)
                os.environ.setdefault(key.strip(), val.strip())

class Settings:
    PROJECT_NAME: str = "Sistema de Finiquitos - Servicios de Salud de Coahuila"
    VERSION: str = "1.0.0"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "")
    
    CORS_ORIGINS: list = [v.strip() for v in os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost").split(",") if v.strip()]
    ADMIN_EMAIL: str = os.getenv("INITIAL_ADMIN_EMAIL", "")
    ADMIN_PASSWORD: str = os.getenv("INITIAL_ADMIN_PASSWORD", "")

    # Credenciales MySQL desde .env
    DB_HOST: str = os.getenv("DB_HOST", "localhost")
    DB_PORT: str = os.getenv("DB_PORT", "3306")
    DB_USER: str = os.getenv("DB_USER", "scf")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")
    DB_NAME: str = os.getenv("DB_NAME", "finiquitos_db")
    
    # URL SQLAlchemy para MySQL con conector PyMySQL
    @property
    def DATABASE_URL(self) -> str:
        # Si se especifica una URL directa en el entorno, usar esa
        if os.getenv("DATABASE_URL"):
            return os.getenv("DATABASE_URL")
            
        # De lo contrario construir URL de MySQL
        from sqlalchemy.engine import URL
        return URL.create("mysql+pymysql", username=self.DB_USER, password=self.DB_PASSWORD, host=self.DB_HOST, port=int(self.DB_PORT), database=self.DB_NAME, query={"charset": "utf8mb4"})

settings = Settings()
