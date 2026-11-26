# Guía de Inicio Rápido (Quickstart Local) — SCF

Guía paso a paso para levantar el **Sistema de Cálculo de Finiquitos (SCF)** en un entorno de desarrollo local.

---

## 1. Requisitos previos

- **Python 3.11+**
- **Node.js 18+** y `npm`
- **Base de datos:** MySQL 8+ (recomendado / producción) o **SQLite** (opción rápida para pruebas locales sin servidor MySQL).

---

## 2. Configurar y arrancar el Backend (`FastAPI`)

Abre una terminal en la raíz del proyecto (`SCF/`):

### 2.1 Crear entorno virtual e instalar dependencias

**Windows (PowerShell):**
```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
```

**Linux / macOS:**
```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r backend/requirements.txt
```

### 2.2 Crear `backend/.env`

Copia la plantilla de ejemplo:

**Windows (PowerShell):**
```powershell
Copy-Item backend\.env.example backend\.env
```

**Linux / macOS:**
```bash
cp backend/.env.example backend/.env
```

Genera una clave aleatoria para `SECRET_KEY` (mínimo 32 caracteres):

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Edita `backend/.env` y configura:

1. **`SECRET_KEY`**: pega el valor generado en el paso anterior.
2. **Base de datos** (elige una opción):
   - **Opción A — MySQL local:** crea la base de datos `finiquitos_db` (o ejecuta `backend/database/schema.sql` si deseas precargar las tablas manualmente) y configura `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`.
   - **Opción B — SQLite para desarrollo local rápido:** descomenta `DATABASE_URL` usando una **ruta absoluta**:
     - Windows: `DATABASE_URL=sqlite:///C:/ruta/a/tu/carpeta/finiquitos_dev.db`
     - Linux/macOS: `DATABASE_URL=sqlite:////ruta/a/tu/carpeta/finiquitos_dev.db`
3. **Usuario administrador inicial** (solo necesario cuando la tabla `usuarios` está vacía):
   - Define `INITIAL_ADMIN_EMAIL` (por ejemplo, `admin@ejemplo.gob.mx`) e `INITIAL_ADMIN_PASSWORD` (mínimo **12 caracteres**).
   - **Importante:** una vez creado el usuario tras el primer arranque, elimina o deja vacías ambas variables en `backend/.env`.

### 2.3 Iniciar el servidor Backend

Con el entorno virtual activo:

```powershell
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API disponible en: `http://127.0.0.1:8000`
- Documentación interactiva (Swagger): `http://127.0.0.1:8000/docs`

---

## 3. Configurar y arrancar el Frontend (`React + Vite`)

Abre una **segunda terminal** en la raíz del proyecto (`SCF/frontend`):

### 3.1 Instalar dependencias

```powershell
cd frontend
npm ci
```

### 3.2 Variables de entorno opcionales (`frontend/.env`)

En desarrollo local no es necesario definir `VITE_API_URL`, ya que `vite.config.js` redirige automáticamente `/api` hacia `http://localhost:8000`.

Si deseas preconfigurar los nombres y cargos de firmantes en los formatos imprimibles, copia la plantilla:

```powershell
Copy-Item .env.example .env   # Linux/macOS: cp .env.example .env
```

Y completa `VITE_FIRMANTE_ELABORO_NOMBRE` y `VITE_FIRMANTE_AUTORIZO_NOMBRE`.

### 3.3 Iniciar el servidor Frontend

```powershell
npm run dev
```

- Aplicación disponible en: `http://localhost:3000`
- Inicia sesión con el correo y contraseña que configuraste en `INITIAL_ADMIN_EMAIL` e `INITIAL_ADMIN_PASSWORD`.

---

## 4. Verificación (Pruebas y Build)

### Pruebas de regresión del Backend (usan una BD SQLite temporal aislada)

```powershell
python -m pip install -r backend\requirements-dev.txt
python backend\tests\test_regresiones.py -q
```

### Compilación de producción del Frontend

```powershell
cd frontend
npm run build
```

---

## 5. Solución de problemas frecuentes

| Error al arrancar | Causa | Solución |
| :--- | :--- | :--- |
| `Configure SECRET_KEY con un secreto aleatorio propio de al menos 32 caracteres` | `SECRET_KEY` vacío, muy corto o bloqueado en `backend/.env`. | Genera uno nuevo con `secrets.token_urlsafe(48)` y guárdalo en `backend/.env`. |
| `Configure INITIAL_ADMIN_EMAIL e INITIAL_ADMIN_PASSWORD (mínimo 12 caracteres)` | La tabla `usuarios` está vacía en el primer arranque. | Define ambas variables en `backend/.env` con una contraseña de al menos 12 caracteres y reinicia. |
| Error de conexión MySQL / PyMySQL | El servicio MySQL no está corriendo o las credenciales en `backend/.env` son incorrectas. | Verifica `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`, o usa temporalmente `DATABASE_URL` con SQLite. |
| El frontend no conecta con `/api` | El backend no está corriendo en el puerto `8000`. | Asegúrate de tener activo `uvicorn app.main:app` en `127.0.0.1:8000`. |
