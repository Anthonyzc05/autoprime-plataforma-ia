"""API de AutoPrime Perú: sirve 5 modelos de scikit-learn y su metadata (errores train/test, fiabilidad)."""
import json
import os
import unicodedata
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.catalogo import CATALOGO, COLORES, SEDES
from app.features import add_credit_features

BASE = Path(__file__).resolve().parent.parent
MODELS, DATA = BASE / "models", BASE / "data"
CAT = {(m, mo): dict(segmento=s, precio_nuevo=p, cilindrada_cc=cc) for m, mo, s, p, cc, _ in CATALOGO}
State: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    State["meta"] = json.loads((MODELS / "metadata.json").read_text(encoding="utf-8"))
    State["precio"] = joblib.load(MODELS / "regresor_precio.joblib")
    State["credito"] = joblib.load(MODELS / "clasificador_credito.joblib")
    State["arbol"] = joblib.load(MODELS / "arbol_rotacion.joblib")
    State["svm"] = joblib.load(MODELS / "svm_intencion.joblib")
    State["seg"] = joblib.load(MODELS / "kmeans_segmentos.joblib")
    yield
    State.clear()


app = FastAPI(title="AutoPrime Perú · API de modelos", version="1.0.0", lifespan=lifespan,
              description="Plataforma ficticia de una concesionaria grande: valuación, crédito, rotación, intención de compra y segmentación.")
origins = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"])

Combustible = Literal["Gasolina", "Diésel", "Híbrido", "GLP", "Eléctrico"]
Transmision = Literal["Automática", "Mecánica"]


def _vehiculo(marca: str, modelo: str) -> dict:
    if (marca, modelo) not in CAT:
        raise HTTPException(422, f"Modelo no está en el catálogo: {marca} {modelo}")
    return CAT[(marca, modelo)]


# ------------------------------------------------------------------ esquemas
class PrecioIn(BaseModel):
    marca: str; modelo: str
    anio: int = Field(ge=2008, le=2026)
    km: int = Field(ge=0, le=400000)
    combustible: Combustible; transmision: Transmision
    traccion: Literal["4x2", "4x4"] = "4x2"
    color: str = "Blanco"
    propietarios: int = Field(1, ge=1, le=6)


class CreditoIn(BaseModel):
    edad: int = Field(ge=18, le=80)
    tipo_empleo: Literal["Dependiente", "Independiente", "Empresario", "Jubilado"]
    ingreso_mensual: float = Field(gt=0, le=200000)
    antiguedad_laboral_anios: float = Field(ge=0, le=60)
    deuda_mensual: float = Field(ge=0, le=200000)
    score_crediticio: int = Field(ge=300, le=850)
    moras_ultimos_2_anios: int = Field(ge=0, le=20)
    precio_vehiculo: float = Field(gt=3000, le=300000)
    cuota_inicial_pct: float = Field(ge=0, le=90)
    plazo_meses: int = Field(ge=12, le=96)


class RotacionIn(BaseModel):
    marca: str; modelo: str
    anio: int = Field(ge=2008, le=2026)
    km: int = Field(ge=0, le=400000)
    precio_usd: float = Field(gt=2000, le=300000)
    descuento_pct: float = Field(ge=-10, le=40)
    propietarios: int = Field(1, ge=1, le=6)
    combustible: Combustible; transmision: Transmision
    sede: str = "Lima Centro"


class IntencionIn(BaseModel):
    edad: int = Field(ge=18, le=80)
    ingreso_mensual: float = Field(gt=0, le=200000)
    visitas_web: int = Field(ge=0, le=200)
    test_drives: int = Field(ge=0, le=20)
    cotizaciones: int = Field(ge=0, le=30)
    dias_desde_primer_contacto: int = Field(ge=0, le=365)
    canal: Literal["Web", "Redes sociales", "Referido", "Showroom", "Llamada"]
    tiene_vehiculo_actual: Literal[0, 1]
    presupuesto_usd: float = Field(gt=0, le=300000)


class SegmentoIn(BaseModel):
    edad: int = Field(ge=18, le=90)
    compras_totales: int = Field(ge=0, le=50)
    gasto_total_usd: float = Field(ge=0, le=5_000_000)
    meses_desde_ultima_compra: float = Field(ge=0, le=300)
    visitas_taller_anio: int = Field(ge=0, le=60)
    gasto_taller_usd: float = Field(ge=0, le=200000)
    antiguedad_cliente_anios: float = Field(ge=0, le=60)


class AsistenteIn(BaseModel):
    pregunta: str = Field(min_length=2, max_length=300)


# ------------------------------------------------------------------ endpoints básicos
@app.get("/health")
def health():
    return {"status": "ok", "modelos_cargados": sum(k in State for k in ("precio", "credito", "arbol", "svm", "seg"))}


@app.get("/api/catalogo")
def catalogo():
    marcas: dict = {}
    for (marca, modelo), d in CAT.items():
        marcas.setdefault(marca, []).append({"modelo": modelo, **d})
    return {"marcas": marcas, "sedes": SEDES, "colores": COLORES}


@app.get("/api/modelos")
def modelos():
    out = []
    for m in State["meta"]["modelos"].values():
        out.append({k: m[k] for k in ("id", "nombre", "tipo", "algoritmo", "objetivo", "metrica_principal", "train", "test", "cv", "brecha", "dataset")})
    return {"generado": State["meta"]["generado"], "entorno": State["meta"]["entorno"], "modelos": out}


@app.get("/api/modelos/{modelo_id}")
def modelo(modelo_id: str):
    m = State["meta"]["modelos"].get(modelo_id)
    if not m:
        raise HTTPException(404, "Modelo no encontrado")
    return m


@app.get("/api/resumen")
def resumen():
    v = pd.read_csv(DATA / "vehiculos.csv"); c = pd.read_csv(DATA / "creditos.csv")
    le = pd.read_csv(DATA / "leads.csv"); k = pd.read_csv(DATA / "clientes.csv")
    return {"vehiculos": len(v), "creditos": len(c), "leads": len(le), "clientes": len(k),
            "registros_totales": len(v) + len(c) + len(le) + len(k), "sedes": len(SEDES),
            "precio_medio_usd": round(float(v.precio_usd.mean())), "tasa_apto": round(float(c.apto.mean()) * 100, 1),
            "tasa_conversion": round(float(le.compra.mean()) * 100, 1), "dias_stock_mediana": int(v.dias_en_stock.median()),
            "ventas_por_marca": v.marca.value_counts().head(8).to_dict(), "stock_por_segmento": v.segmento.value_counts().to_dict()}


@app.get("/api/datasets/{nombre}")
def dataset(nombre: Literal["vehiculos", "creditos", "leads", "clientes"], limite: int = 15):
    df = pd.read_csv(DATA / f"{nombre}.csv")
    return {"nombre": nombre, "filas": len(df), "columnas": list(df.columns),
            "muestra": json.loads(df.head(min(max(limite, 1), 50)).to_json(orient="records"))}


# ------------------------------------------------------------------ predicciones
@app.post("/api/predict/precio")
def predict_precio(x: PrecioIn):
    info = _vehiculo(x.marca, x.modelo)
    row = pd.DataFrame([{**x.model_dump(), "segmento": info["segmento"], "cilindrada_cc": info["cilindrada_cc"]}])
    precio = float(State["precio"].predict(row)[0])
    mae = State["meta"]["modelos"]["regresor_precio"]["test"]["mae"]
    return {"precio_estimado_usd": round(precio, -1), "rango_usd": [round(precio - mae, -1), round(precio + mae, -1)],
            "nota": f"Rango = ± error medio (MAE) medido en test: US$ {mae:,.0f}."}


@app.post("/api/predict/credito")
def predict_credito(x: CreditoIn):
    row = add_credit_features(pd.DataFrame([x.model_dump()]))
    p = float(State["credito"]["model"].predict_proba(row)[0, 1]); thr = State["credito"]["umbral"]
    r = row.iloc[0]
    motivos = []
    if r.ratio_cuota_ingreso > 0.45: motivos.append(f"La deuda + cuota ocupa {r.ratio_cuota_ingreso*100:.0f}% del ingreso (lo sano es < 45%).")
    if x.score_crediticio < 600: motivos.append(f"Score crediticio bajo ({x.score_crediticio}).")
    if x.moras_ultimos_2_anios >= 1: motivos.append(f"Registra {x.moras_ultimos_2_anios} mora(s) en los últimos 2 años.")
    if x.cuota_inicial_pct < 10: motivos.append("Cuota inicial menor al 10%.")
    apto = p >= thr
    if apto and not motivos: motivos.append("Perfil de pago sólido: score, ingreso y nivel de deuda dentro de lo esperado.")
    return {"apto": bool(apto), "probabilidad_apto": round(p, 4), "umbral": thr, "cuota_estimada_usd": round(float(r.cuota_estimada), 2),
            "ratio_cuota_ingreso": round(float(r.ratio_cuota_ingreso), 3), "factores": motivos}


@app.post("/api/predict/rotacion")
def predict_rotacion(x: RotacionIn):
    info = _vehiculo(x.marca, x.modelo)
    row = pd.DataFrame([{**x.model_dump(), "segmento": info["segmento"]}])
    p = float(State["arbol"].predict_proba(row)[0, 1])
    consejo = ("Buen candidato: debería venderse en menos de 45 días." if p >= .5
               else "Rotación lenta probable: considera subir el descuento o reubicarlo en otra sede.")
    return {"rotacion_rapida": p >= .5, "probabilidad_rapida": round(p, 4), "consejo": consejo}


@app.post("/api/predict/intencion")
def predict_intencion(x: IntencionIn):
    p = float(State["svm"].predict_proba(pd.DataFrame([x.model_dump()]))[0, 1])
    nivel = "Alta" if p >= .65 else ("Media" if p >= .35 else "Baja")
    acc = {"Alta": "Llamar hoy y ofrecer prueba de manejo/cierre.", "Media": "Enviar cotización y seguimiento en 48 h.", "Baja": "Mantener en remarketing automático."}[nivel]
    return {"compra": p >= .5, "probabilidad_compra": round(p, 4), "prioridad": nivel, "accion": acc}


@app.post("/api/predict/segmento")
def predict_segmento(x: SegmentoIn):
    s = State["seg"]
    z = s["scaler"].transform(pd.DataFrame([x.model_dump()])[s["columnas"]])
    c = int(s["kmeans"].predict(z)[0]); nombre = s["nombres"][c]
    perf = next(p for p in State["meta"]["modelos"]["kmeans_segmentos"]["perfiles"] if p["cluster"] == c)
    return {"cluster": c, "segmento": nombre, "accion": perf["accion"], "porcentaje_clientes": perf["porcentaje"]}


# ------------------------------------------------------------------ asistente (reglas sobre la metadata; sin LLM ni API key)
def _norm(t: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(ch) != "Mn")


@app.post("/api/asistente")
def asistente(q: AsistenteIn):
    t = _norm(q.pregunta); M = State["meta"]["modelos"]
    def has(*w): return any(x in t for x in w)
    if has("fiable", "confiable", "mejor modelo", "precis", "error", "overfit", "sobreajuste"):
        mejor = max(M.values(), key=lambda m: 0 if m["tipo"] == "Clustering" else m["test"].get("auc", m["test"].get("r2", 0)))
        lineas = [f"• {m['nombre']}: {m['metrica_principal'].upper()} test = {m['test'][m['metrica_principal']]} (brecha train-test {m['brecha']['valor']} → {m['brecha']['estado']})" for m in M.values()]
        return {"respuesta": "Fiabilidad medida en datos de test que el modelo no vio al entrenar:\n" + "\n".join(lineas) + f"\nEl de mejor desempeño es «{mejor['nombre']}». Ojo: los datos son sintéticos, en producción real los resultados serían menores.", "ir_a": "/fiabilidad"}
    if has("precio", "cuesta", "vale", "valor", "tasar", "valuar"):
        m = M["regresor_precio"]; return {"respuesta": f"El valuador de precios (Gradient Boosting) tiene un error medio de US$ {m['test']['mae']:,.0f} en test (R² {m['test']['r2']}). Pruébalo con tus datos en la sección Valuador.", "ir_a": "/modelos/precio"}
    if has("credito", "financ", "apto", "prestamo"):
        m = M["clasificador_credito"]; return {"respuesta": f"El evaluador de crédito (Regresión Logística) usa umbral {m['hiperparametros']['umbral_decision']} y logra AUC {m['test']['auc']} en test. Decide APTO / NO APTO y explica los factores.", "ir_a": "/modelos/credito"}
    if has("rotacion", "inventario", "stock", "arbol"):
        m = M["arbol_rotacion"]; return {"respuesta": f"El árbol de decisión predice si un auto se vende en ≤ 45 días (accuracy test {m['test']['accuracy']}). Es interpretable: puedes leer sus reglas.", "ir_a": "/modelos/rotacion"}
    if has("lead", "prospecto", "intencion", "svm", "compra"):
        m = M["svm_intencion"]; return {"respuesta": f"La SVM prioriza prospectos: AUC {m['test']['auc']} en test. Úsala para decidir a quién llamar primero.", "ir_a": "/modelos/intencion"}
    if has("segment", "cluster", "grupo", "fideliz"):
        m = M["kmeans_segmentos"]; return {"respuesta": f"K-Means separa a los clientes en 4 segmentos (silhouette {m['test']['silhouette']}): " + ", ".join(p['nombre'] for p in m['perfiles']) + ".", "ir_a": "/modelos/segmentos"}
    if has("langchain", "llm", "ia generativa"):
        return {"respuesta": "Este asistente responde con reglas sobre la metadata de los modelos. Para un asistente con LLM real se integraría LangChain con una API key (p. ej. de Anthropic), usando estos mismos endpoints como herramientas.", "ir_a": None}
    return {"respuesta": "Puedo contarte sobre: precios, crédito (apto/no apto), rotación de inventario, intención de compra, segmentos de clientes o la fiabilidad de los modelos. ¿Qué te interesa?", "ir_a": None}
from app.auth import router as auth_router
app.include_router(auth_router)