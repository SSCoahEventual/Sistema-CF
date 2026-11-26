-- SCF: esquema para instalaciones nuevas. Migraciones existentes: app/migrations.py.

CREATE TABLE IF NOT EXISTS configuracion_fiscal (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	ejercicio_fiscal INTEGER, 
	uma_diaria NUMERIC(10, 4), 
	smg_diario NUMERIC(10, 4), 
	tabla_isr_art96 JSON, 
	tabla_vacaciones_lft JSON, 
	creado_en DATETIME, 
	PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_configuracion_fiscal_ejercicio_fiscal ON configuracion_fiscal (ejercicio_fiscal);

CREATE INDEX ix_configuracion_fiscal_id ON configuracion_fiscal (id);

CREATE TABLE IF NOT EXISTS empleados (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	curp VARCHAR(18), 
	rfc VARCHAR(13), 
	nombre_completo VARCHAR(200), 
	clave_plaza VARCHAR(50), 
	puesto VARCHAR(150), 
	organismo VARCHAR(200), 
	centro_trabajo VARCHAR(200), 
	tipo_trabajador VARCHAR(100), 
	creado_en DATETIME, 
	PRIMARY KEY (id)
);

CREATE INDEX ix_empleados_curp ON empleados (curp);

CREATE INDEX ix_empleados_id ON empleados (id);

CREATE INDEX ix_empleados_nombre_completo ON empleados (nombre_completo);

CREATE INDEX ix_empleados_rfc ON empleados (rfc);

CREATE TABLE IF NOT EXISTS finiquito_detalles (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	finiquito_id INTEGER, 
	concepto VARCHAR(150), 
	importe_bruto NUMERIC(12, 4), 
	importe_exento NUMERIC(12, 4), 
	importe_gravado NUMERIC(12, 4), 
	tipo VARCHAR(20), 
	creado_en DATETIME, 
	PRIMARY KEY (id)
);

CREATE INDEX idx_detalles_finiquito_tipo ON finiquito_detalles (finiquito_id, tipo);

CREATE INDEX ix_finiquito_detalles_finiquito_id ON finiquito_detalles (finiquito_id);

CREATE INDEX ix_finiquito_detalles_id ON finiquito_detalles (id);

CREATE INDEX ix_finiquito_detalles_tipo ON finiquito_detalles (tipo);

CREATE TABLE IF NOT EXISTS finiquito_versiones (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	finiquito_id INTEGER NOT NULL, 
	datos JSON NOT NULL, 
	creado_por INTEGER NOT NULL, 
	creado_en DATETIME NOT NULL, 
	PRIMARY KEY (id)
);

CREATE INDEX ix_finiquito_versiones_finiquito_id ON finiquito_versiones (finiquito_id);

CREATE TABLE IF NOT EXISTS finiquitos (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	folio VARCHAR(50), 
	empleado_id INTEGER, 
	fecha_ingreso DATE, 
	fecha_baja DATE, 
	ingreso_bruto_mensual NUMERIC(12, 4), 
	sueldo_diario NUMERIC(12, 4), 
	salario_diario_integrado NUMERIC(12, 4), 
	aplica_indemnizacion INTEGER, 
	dias_indemnizacion NUMERIC(10, 4), 
	subtotal_percepciones NUMERIC(12, 4), 
	subtotal_exento NUMERIC(12, 4), 
	subtotal_gravado NUMERIC(12, 4), 
	total_isr_retencion NUMERIC(12, 4), 
	total_descuentos NUMERIC(12, 4), 
	neto_pagar NUMERIC(12, 4), 
	neto_letras VARCHAR(255), 
	estado VARCHAR(50), 
	creado_por INTEGER, 
	parametros_calculo JSON, 
	creado_en DATETIME, 
	PRIMARY KEY (id)
);

CREATE INDEX idx_finiquitos_emp_estado ON finiquitos (empleado_id, estado);

CREATE INDEX ix_finiquitos_creado_en ON finiquitos (creado_en);

CREATE INDEX ix_finiquitos_creado_por ON finiquitos (creado_por);

CREATE INDEX ix_finiquitos_empleado_id ON finiquitos (empleado_id);

CREATE INDEX ix_finiquitos_estado ON finiquitos (estado);

CREATE UNIQUE INDEX ix_finiquitos_folio ON finiquitos (folio);

CREATE INDEX ix_finiquitos_id ON finiquitos (id);

CREATE TABLE IF NOT EXISTS log_auditoria (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	usuario_id INTEGER, 
	usuario_correo VARCHAR(150), 
	accion VARCHAR(100), 
	modulo VARCHAR(50), 
	detalles TEXT, 
	ip_origen VARCHAR(50), 
	creado_en DATETIME, 
	PRIMARY KEY (id)
);

CREATE INDEX idx_audit_usr_accion ON log_auditoria (usuario_id, accion);

CREATE INDEX ix_log_auditoria_accion ON log_auditoria (accion);

CREATE INDEX ix_log_auditoria_creado_en ON log_auditoria (creado_en);

CREATE INDEX ix_log_auditoria_id ON log_auditoria (id);

CREATE INDEX ix_log_auditoria_modulo ON log_auditoria (modulo);

CREATE INDEX ix_log_auditoria_usuario_correo ON log_auditoria (usuario_correo);

CREATE INDEX ix_log_auditoria_usuario_id ON log_auditoria (usuario_id);

CREATE TABLE IF NOT EXISTS usuarios (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	nombre VARCHAR(150), 
	correo VARCHAR(150), 
	password_hash VARCHAR(255), 
	rol VARCHAR(50), 
	permisos JSON, 
	activo INTEGER, 
	creado_en DATETIME, 
	PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_usuarios_correo ON usuarios (correo);

CREATE INDEX ix_usuarios_id ON usuarios (id);

CREATE INDEX ix_usuarios_rol ON usuarios (rol);
