import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def c():
    with TestClient(app) as client:
        yield client


def test_health(c):
    assert c.get("/health").json() == {"status": "ok", "modelos_cargados": 5}


def test_modelos_y_metadata(c):
    r = c.get("/api/modelos").json()
    assert len(r["modelos"]) == 5
    for m in r["modelos"]:
        assert "train" in m and "test" in m and m["brecha"]["estado"] in ("ok", "atencion", "sobreajuste")
    assert c.get("/api/modelos/no_existe").status_code == 404
    assert "importancias" in c.get("/api/modelos/regresor_precio").json()


def test_precio_coherente(c):
    base = dict(marca="Toyota", modelo="Corolla", anio=2024, km=10000, combustible="Gasolina", transmision="Automática")
    nuevo = c.post("/api/predict/precio", json=base).json()["precio_estimado_usd"]
    viejo = c.post("/api/predict/precio", json={**base, "anio": 2014, "km": 150000}).json()["precio_estimado_usd"]
    assert nuevo > viejo * 2 and 10000 < nuevo < 40000


def test_credito_apto_y_no_apto(c):
    bueno = dict(edad=40, tipo_empleo="Dependiente", ingreso_mensual=6000, antiguedad_laboral_anios=8, deuda_mensual=200,
                 score_crediticio=760, moras_ultimos_2_anios=0, precio_vehiculo=20000, cuota_inicial_pct=30, plazo_meses=48)
    malo = {**bueno, "ingreso_mensual": 1300, "score_crediticio": 480, "moras_ultimos_2_anios": 4, "deuda_mensual": 600, "cuota_inicial_pct": 0}
    assert c.post("/api/predict/credito", json=bueno).json()["apto"] is True
    r = c.post("/api/predict/credito", json=malo).json()
    assert r["apto"] is False and r["factores"]


def test_rotacion_intencion_segmento(c):
    r = c.post("/api/predict/rotacion", json=dict(marca="Toyota", modelo="Yaris", anio=2023, km=20000, precio_usd=14000,
               descuento_pct=10, propietarios=1, combustible="Gasolina", transmision="Mecánica", sede="Lima Norte"))
    assert 0 <= r.json()["probabilidad_rapida"] <= 1
    r = c.post("/api/predict/intencion", json=dict(edad=35, ingreso_mensual=5000, visitas_web=9, test_drives=2, cotizaciones=3,
               dias_desde_primer_contacto=5, canal="Referido", tiene_vehiculo_actual=1, presupuesto_usd=35000)).json()
    assert r["prioridad"] in ("Alta", "Media", "Baja")
    r = c.post("/api/predict/segmento", json=dict(edad=52, compras_totales=7, gasto_total_usd=190000, meses_desde_ultima_compra=10,
               visitas_taller_anio=3, gasto_taller_usd=600, antiguedad_cliente_anios=9)).json()
    assert r["segmento"] == "Premium / coleccionista"


def test_validacion_422(c):
    assert c.post("/api/predict/precio", json=dict(marca="Toyota", modelo="Corolla", anio=1990, km=1, combustible="Gasolina", transmision="Automática")).status_code == 422
    assert c.post("/api/predict/precio", json=dict(marca="X", modelo="Y", anio=2020, km=1, combustible="Gasolina", transmision="Automática")).status_code == 422


def test_asistente_dataset_resumen_cors(c):
    assert c.post("/api/asistente", json={"pregunta": "¿Qué modelo es más fiable?"}).json()["ir_a"] == "/fiabilidad"
    assert len(c.get("/api/datasets/vehiculos?limite=5").json()["muestra"]) == 5
    assert c.get("/api/resumen").json()["registros_totales"] > 40000
    assert c.options("/api/modelos", headers={"Origin": "https://x.vercel.app", "Access-Control-Request-Method": "GET"}).status_code == 200
