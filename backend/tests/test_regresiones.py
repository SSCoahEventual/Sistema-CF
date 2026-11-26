"""Integration tests use an isolated temporary database, never the configured database."""
import contextlib
import io
import os
from pathlib import Path
import runpy
import secrets
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
_temporary = tempfile.TemporaryDirectory(prefix="scf-tests-")
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(_temporary.name) / "tests.db").replace("\\", "/")
os.environ["SECRET_KEY"] = secrets.token_urlsafe(48)
os.environ["INITIAL_ADMIN_EMAIL"] = "test@example.org"
os.environ["INITIAL_ADMIN_PASSWORD"] = "test-password-123456"

from fastapi.testclient import TestClient
from sqlalchemy import event
from app import main, models
from app.database import engine, SessionLocal
from app.auth import create_access_token, verify_password

if str(engine.url) != os.environ["DATABASE_URL"]:
    raise RuntimeError("Las pruebas requieren exclusivamente su base temporal; ejecución cancelada")


class RegressionTests(unittest.TestCase):
    def setUp(self):
        models.Base.metadata.drop_all(engine)
        models.Base.metadata.create_all(engine)
        self.client = TestClient(main.app, raise_server_exceptions=False)
        self.client.__enter__()
        response = self.client.post("/api/auth/login", json={"correo": "test@example.org", "password": "test-password-123456"})
        self.assertEqual(response.status_code, 200, response.text)
        self.headers = {"Authorization": "Bearer " + response.json()["access_token"]}
        self.payload = dict(nombre_completo="PRUEBA", rfc="TEST010101ABC", curp="TEST010101HCLXXX01",
            fecha_ingreso="2023-09-18", fecha_baja="2026-06-01", ingreso_bruto_mensual=13628.20,
            dias_trabajados_anio=180, dias_vacaciones_disfrutados=2, dias_vacaciones_periodo_anterior=10)

    def tearDown(self):
        self.client.__exit__(None, None, None)

    def create(self, **updates):
        response = self.client.post("/api/calculo", json={**self.payload, **updates}, headers=self.headers)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_existing_calculator_cases(self):
        functions = runpy.run_path(str(Path(__file__).with_name("test_calculadora.py")))
        for name, fn in functions.items():
            if name.startswith("test_") and callable(fn):
                with self.subTest(name=name), contextlib.redirect_stdout(io.StringIO()):
                    fn()

    def test_create_never_overwrites_and_edit_preserves_version(self):
        first = self.create()
        second = self.create(ingreso_bruto_mensual=15000)
        self.assertNotEqual(first["finiquito_id"], second["finiquito_id"])
        url = f'/api/finiquitos/{first["finiquito_id"]}'
        edited = self.client.put(url, json=self.payload, headers=self.headers)
        self.assertEqual(edited.status_code, 200, edited.text)
        self.assertEqual(edited.json()["calculo"], first["calculo"])
        versions = self.client.get(url + "/versiones", headers=self.headers).json()
        self.assertEqual(len(versions), 1)
        self.assertEqual(versions[0]["datos"]["calculo"], first["calculo"])

    def test_historical_snapshot_survives_fiscal_change_and_restart(self):
        saved = self.create()
        config = self.client.get("/api/configuracion", headers=self.headers).json()
        config["uma_diaria"] = 200
        config["tabla_isr_art96"][0]["cuota_fija"] = "1.00"
        self.assertEqual(self.client.post("/api/configuracion", json=config, headers=self.headers).status_code, 200)
        main.startup_db_seed()
        self.assertEqual(self.client.get("/api/configuracion", headers=self.headers).json()["tabla_isr_art96"][0]["cuota_fija"], "1.00")
        detail = self.client.get(f'/api/finiquitos/{saved["finiquito_id"]}', headers=self.headers).json()
        self.assertEqual(detail["calculo"], saved["calculo"])

    def test_calculator_permission_does_not_allow_edits(self):
        saved = self.create()
        with SessionLocal() as db:
            db.add(models.Usuario(correo="calculator@example.org", rol="CALCULADOR", activo=1, permisos=["finiquitos:calcular"]))
            db.commit()
        headers = {"Authorization": "Bearer " + create_access_token({"sub": "calculator@example.org"})}
        result = self.client.put(f'/api/finiquitos/{saved["finiquito_id"]}', json=self.payload, headers=headers)
        self.assertEqual(result.status_code, 403)
        result = self.client.post("/api/calculo", json=self.payload, headers=headers)
        self.assertEqual(result.status_code, 200)
        self.assertNotEqual(saved["finiquito_id"], result.json()["finiquito_id"])

    def test_invalid_inputs_and_unreachable_target(self):
        for changes in ({"ingreso_bruto_mensual": -1}, {"fecha_baja": "2020-01-01"},
                        {"otros_descuentos": -5}, {"dias_trabajados_anio": 367}):
            with self.subTest(changes=changes):
                response = self.client.post("/api/calculo", json={**self.payload, **changes}, headers=self.headers)
                self.assertEqual(response.status_code, 422)
        response = self.client.post("/api/cuadrar-monto", json={**self.payload, "monto_objetivo": 1}, headers=self.headers)
        self.assertEqual(response.status_code, 400)

    def test_missing_fiscal_year_rejected(self):
        response = self.client.post("/api/calculo", json={**self.payload, "fecha_baja": "2025-06-01"}, headers=self.headers)
        self.assertEqual(response.status_code, 400)

    def test_atomic_creation_rolls_back_employee_and_header(self):
        def fail(*args):
            raise RuntimeError("Simulated detail write failure")
        event.listen(models.FiniquitoDetalle, "before_insert", fail)
        try:
            response = self.client.post("/api/calculo", json=self.payload, headers=self.headers)
            self.assertEqual(response.status_code, 500)
        finally:
            event.remove(models.FiniquitoDetalle, "before_insert", fail)
        with SessionLocal() as db:
            self.assertEqual(db.query(models.Finiquito).count(), 0)
            self.assertEqual(db.query(models.Empleado).count(), 0)
            self.assertEqual(db.query(models.FiniquitoDetalle).count(), 0)

    def test_pagination_search_and_soft_delete(self):
        first = self.create()
        self.create()
        self.assertEqual(len(self.client.get("/api/finiquitos?limit=1", headers=self.headers).json()), 1)
        self.assertEqual(self.client.get("/api/finiquitos?q=absent", headers=self.headers).json(), [])
        self.assertEqual(self.client.delete(f'/api/finiquitos/{first["finiquito_id"]}', headers=self.headers).status_code, 200)
        self.assertEqual(len(self.client.get("/api/finiquitos", headers=self.headers).json()), 1)
        with SessionLocal() as db:
            self.assertEqual(db.query(models.Finiquito).count(), 2)

    def test_no_plaintext_passwords_and_last_admin_protected(self):
        self.assertFalse(verify_password("password", "password"))
        response = self.client.put("/api/usuarios/1", json={"activo": 0}, headers=self.headers)
        self.assertEqual(response.status_code, 409)

    def test_fiscal_tables_reject_overlaps(self):
        config = self.client.get("/api/configuracion", headers=self.headers).json()
        config["tabla_isr_art96"][1]["limite_inferior"] = "1"
        self.assertEqual(self.client.post("/api/configuracion", json=config, headers=self.headers).status_code, 422)

    def test_atomic_edit_preserves_original_on_failure(self):
        first = self.create()
        url = f'/api/finiquitos/{first["finiquito_id"]}'
        def fail(*args):
            raise RuntimeError("Simulated detail write failure")
        event.listen(models.FiniquitoDetalle, "before_insert", fail)
        try:
            result = self.client.put(url, json={**self.payload, "ingreso_bruto_mensual": 20000}, headers=self.headers)
            self.assertEqual(result.status_code, 500)
        finally:
            event.remove(models.FiniquitoDetalle, "before_insert", fail)
        self.assertEqual(self.client.get(url, headers=self.headers).json()["calculo"], first["calculo"])
        self.assertEqual(self.client.get(url + "/versiones", headers=self.headers).json(), [])

    def test_historical_reader_needs_no_calculate_permission(self):
        saved = self.create()
        with SessionLocal() as db:
            db.add(models.Usuario(correo="reader@example.org", rol="AUDITOR", activo=1, permisos=["finiquitos:historial:ver"]))
            db.commit()
        headers = {"Authorization": "Bearer " + create_access_token({"sub": "reader@example.org"})}
        detail = self.client.get(f'/api/finiquitos/{saved["finiquito_id"]}', headers=headers)
        self.assertEqual(detail.status_code, 200, detail.text)
        self.assertEqual(detail.json()["calculo"], saved["calculo"])

    def test_tax_bracket_rounds_subcent_input(self):
        from app.services.calculadora import calcular_isr_art96_detalle
        from decimal import Decimal
        result = calcular_isr_art96_detalle(Decimal("844.595"))
        self.assertEqual(result["limite_inferior"], 844.60)
        self.assertEqual(result["isr"], 16.22)

    def test_legacy_document_keeps_saved_values(self):
        saved = self.create()
        with SessionLocal() as db:
            fin = db.get(models.Finiquito, saved["finiquito_id"])
            fin.parametros_calculo = {k: v for k, v in fin.parametros_calculo.items() if k != "_calculo"}
            db.commit()
        detail = self.client.get(f'/api/finiquitos/{saved["finiquito_id"]}', headers=self.headers).json()
        self.assertTrue(detail["documento_legacy"])
        self.assertIsNone(detail["calculo"])
        self.assertEqual(detail["neto_pagar"], saved["calculo"]["totales"]["neto_pagar"])


if __name__ == "__main__":
    try:
        unittest.main()
    finally:
        engine.dispose()
        _temporary.cleanup()
