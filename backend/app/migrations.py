"""Non-destructive schema upgrades. Duplicate keys must be resolved explicitly."""
from sqlalchemy import inspect, text


def upgrade(engine):
    for table, column in [("usuarios", "permisos"), ("finiquitos", "parametros_calculo")]:
        if column not in {c["name"] for c in inspect(engine).get_columns(table)}:
            with engine.begin() as conn:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} JSON"))
    for table, column in [("usuarios", "correo"), ("finiquitos", "folio"), ("configuracion_fiscal", "ejercicio_fiscal")]:
        inspector = inspect(engine)
        indexes = [i for i in inspector.get_indexes(table) if i.get("unique")] + inspector.get_unique_constraints(table)
        if any(i.get("column_names") == [column] for i in indexes):
            continue
        with engine.begin() as conn:
            duplicates = conn.execute(text(
                f"SELECT COUNT(*) FROM (SELECT {column} FROM {table} WHERE {column} IS NOT NULL "
                f"GROUP BY {column} HAVING COUNT(*) > 1) AS duplicados"
            )).scalar()
            if duplicates:
                raise RuntimeError(f"Migración detenida: {duplicates} claves duplicadas en {table}.{column}. Respaldar y conciliar los datos antes de continuar.")
            conn.execute(text(f"CREATE UNIQUE INDEX uq_{table}_{column} ON {table} ({column})"))
    # Older MySQL schemas stored integer indemnity days and an incompatible role enum.
    if engine.dialect.name == "mysql":
        from sqlalchemy import Integer, Enum
        columns = {c["name"]: c for c in inspect(engine).get_columns("finiquitos")}
        with engine.begin() as conn:
            if isinstance(columns["dias_indemnizacion"]["type"], Integer):
                conn.execute(text("ALTER TABLE finiquitos MODIFY dias_indemnizacion DECIMAL(10,4) DEFAULT 30"))
            if isinstance(columns["estado"]["type"], Enum):
                conn.execute(text("ALTER TABLE finiquitos MODIFY estado VARCHAR(50) DEFAULT 'CALCULADO'"))
            roles = {c["name"]: c for c in inspect(engine).get_columns("usuarios")}
            if isinstance(roles["rol"]["type"], Enum):
                conn.execute(text("ALTER TABLE usuarios MODIFY rol VARCHAR(50) DEFAULT 'CALCULADOR'"))
                conn.execute(text("UPDATE usuarios SET rol='ADMIN' WHERE rol='ADMINISTRADOR'"))
