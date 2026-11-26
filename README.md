# SCF

Sistema de cálculo y gestión de finiquitos. Backend FastAPI/SQLAlchemy; frontend React/Vite.

## Configuración

1. Instalar Python 3.11+ y Node.js. Ejecutar `python -m pip install -r backend/requirements.txt` y `npm ci` dentro de `frontend`.
2. Copiar `backend/.env.example` a `backend/.env` en instalaciones nuevas. Configurar la base MySQL y una `SECRET_KEY` aleatoria de al menos 32 caracteres. No utilizar la antigua clave incluida en el código.
3. Crear la base y asignar un usuario con permisos sobre ella. El sistema ya no crea bases ni cambia a SQLite si MySQL falla. SQLite requiere una `DATABASE_URL` explícita con ruta absoluta.
4. En una base sin usuarios, configurar `INITIAL_ADMIN_EMAIL` y `INITIAL_ADMIN_PASSWORD` (mínimo 12 caracteres). Retirarlas después del primer arranque. No se crean cuentas ni empleados de demostración.
5. Desde `backend`, iniciar con `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`. Desde `frontend`, ejecutar `npm run dev`.

Para despliegue, copiar `frontend/.env.example` a `frontend/.env` para configurar las variables opcionales de Vite (`VITE_API_URL` y los datos de firmantes `VITE_FIRMANTE_*` en los formatos imprimibles), ejecutar `npm run build` en `frontend` y servir `frontend/dist`. Configurar en Apache el proxy `/api` al backend o definir `VITE_API_URL` antes de compilar. Si son orígenes distintos, incluir el origen real del frontend en `CORS_ORIGINS`. Los cambios de variables Vite requieren nueva compilación.

## Actualización

Respaldar la base antes de reiniciar con esta versión. El arranque crea `finiquito_versiones`, agrega las columnas JSON faltantes y los índices únicos de correo, folio y ejercicio fiscal. En MySQL adapta los días de indemnización enteros a decimales y el antiguo enum de roles. Las migraciones son idempotentes y no borran registros. Si hay claves duplicadas, se detienen con un error: conciliar esos registros explícitamente y reintentar.

La tabla ISR existente ya no se sustituye al arrancar. Cada cálculo utiliza el ejercicio de la fecha de baja; debe existir su configuración. Los cambios fiscales afectan cálculos nuevos y ediciones explícitas, nunca reimpresiones guardadas.

Cambiar la clave de firma invalida las sesiones previas al reiniciar. Las contraseñas en texto plano ya no se aceptan. Cambiar desde una cuenta administrativa cualquier contraseña inicial conocida que siga en uso; las contraseñas de usuarios existentes no se sustituyen automáticamente.

## Guardado e historial

- Una creación genera un folio nuevo, aunque existan documentos del empleado.
- La edición usa el ID, exige permiso de edición y conserva la versión anterior. Se consulta mediante `GET /api/finiquitos/{id}/versiones`, con permiso de historial.
- Cabecera, detalles, empleado, versión y auditoría se guardan en una transacción. El borrado de finiquitos es lógico.
- Los recibos nuevos conservan el cálculo completo y sus parámetros. Los anteriores sin esa copia muestran únicamente los importes históricos disponibles; no reconstruyen una memoria fiscal con valores actuales.
- El historial acepta `limit` (1–200), `offset` y `q`; la interfaz pagina y busca en el servidor.
- El cuadre rechaza objetivos fuera de rango o diferencias superiores a $0.10. Devuelve monto obtenido, diferencia y convergencia; conserva el comportamiento existente de ajustar días de vacaciones.

## Verificación

Instalar `backend/requirements-dev.txt` y ejecutar desde la raíz:

```powershell
python backend/tests/test_regresiones.py -q
```

La suite usa una base SQLite temporal independiente y prueba los siete casos anteriores del motor, permisos, conservación histórica, creación/edición, transacciones, configuración, validaciones, paginación y borrado lógico. No modifica los datos de la instalación. Verificar el frontend con `npm run build` dentro de `frontend`.

Las pruebas técnicas no sustituyen la aprobación de las reglas por los responsables del sistema. No se modificaron tasas ni criterios laborales.

## Respaldo y recuperación

Programar respaldos MySQL consistentes (por ejemplo, `mysqldump --single-transaction`, sin contraseñas en la línea de comandos) y probar su restauración en otra base. En SQLite, utilizar la API de respaldo o detener las escrituras antes de copiar el archivo. Conservar la versión del código y las variables de conexión mediante un medio privado. Para recuperar, restaurar la base elegida y configurar su conexión antes de arrancar; no hay conmutación automática de almacenamiento.
