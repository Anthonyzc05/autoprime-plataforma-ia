# 🚗 AutoPrime Perú · Plataforma de IA para una concesionaria

> Proyecto académico de **CERTUS** · UD Diseño de soluciones con Inteligencia Artificial · Evidencia 4
> Ciclo 6 · Sección 601M · Año 2026

AutoPrime Perú es una concesionaria **ficticia**. Este repositorio contiene una plataforma web de aprendizaje automático (backend en **FastAPI**, frontend en **React + Vite**) que apoya cinco decisiones del negocio.

> ⚠️ **Todos los datos son sintéticos** (generados por computadora). Los resultados son demostrativos y **no deben usarse para decisiones reales**.

## 🔗 Enlaces

| Qué es | Dirección |
|---|---|
| Frontend (Vercel) | https://autoprime-plataforma-ia.vercel.app/ |
| Backend (Render) | https://autoprime-api-bmjr.onrender.com/ |
| Documentación interactiva (Swagger) | https://autoprime-api-bmjr.onrender.com/docs |
| Estado de la API | https://autoprime-api-bmjr.onrender.com/health |
| Los 5 modelos y sus métricas | https://autoprime-api-bmjr.onrender.com/api/modelos |

> El backend usa el plan gratuito de Render: la primera petición puede tardar ~30–60 s porque el servicio se "duerme".

## 🧠 Modelos

| Modelo | Algoritmo | Pregunta de negocio | Salida |
|---|---|---|---|
| Valuador de precio | Gradient Boosting (regresión) | ¿Cuánto vale un vehículo? | Precio estimado |
| Evaluador de crédito | Regresión Logística | ¿El cliente es apto para financiar? | Apto / no apto (con umbral) |
| Rotación de inventario | Árbol de decisión | ¿Se venderá en 45 días o menos? | Sí / No |
| Intención de compra | SVM | ¿Qué prospectos conviene priorizar? | Prioridad del prospecto |
| Segmentación | K-Means | ¿Qué tipos de clientes existen? | 4 segmentos |

## 🏗️ Arquitectura (6 capas)

```
1. DATOS          generate_data.py → vehiculos.csv, clientes.csv, creditos.csv, leads.csv
2. PREPARACIÓN    features.py (variables compartidas) + división train/test
3. MODELADO       train.py → 5 modelos con scikit-learn
4. VALIDACIÓN     métricas train vs. test + brecha, pytest, joblib + metadata.json (carpeta models/)
5. SERVICIO       API FastAPI (Docker · Render) + autenticación JWT (/auth)
6. PRESENTACIÓN   Frontend React + Vite (Vercel)
```

- **Flujo de entrenamiento (capas 1–4):** se ejecuta de forma controlada y deja los artefactos en `models/`.
- **Flujo de uso (capas 5–6):** la API carga esos artefactos y los muestra al usuario en la interfaz web.

## 📦 Artefactos del modelo: `models/` y `metadata.json`

Al terminar `train.py`, la carpeta `models/` contiene:

- Los **modelos serializados** con `joblib` (`.joblib`).
- Un archivo **`metadata.json`** con la información de cada modelo: algoritmo, métricas de entrenamiento y de prueba, brecha entre ambas, umbral de decisión (en el evaluador de crédito) y demás datos de entrenamiento.

**¿Para qué sirve `metadata.json`?** Es la fuente única de verdad sobre el desempeño de los modelos. De ahí leen:

- el endpoint `GET /api/modelos`,
- la página **Fiabilidad** (métricas train/test y brecha),
- la página **Asistente**, que responde con reglas sobre la metadata real (algoritmo, métricas, umbral) sin inventar datos.

Así, si reentrenas los modelos, la plataforma se actualiza sola: **no hay que copiar métricas a mano**.

Ejemplo ilustrativo de la estructura (ajústalo a los campos reales de tu archivo):

```json
{
  "segmentacion": {
    "algoritmo": "K-Means",
    "n_segmentos": 4,
    "metricas": {
      "silhouette_train": 0.272,
      "silhouette_test": 0.2724,
      "davies_bouldin_train": 1.232,
      "davies_bouldin_test": 1.2521,
      "inercia": 18470.7074
    },
    "brecha": -0.0004
  }
}
```

> Si cambias el entrenamiento, ejecuta `python train.py` de nuevo para regenerar `models/` y `metadata.json` antes de desplegar.

## 🔍 Explicabilidad

La explicabilidad se diseñó desde el inicio. Cada modelo se explica con un mecanismo propio:

| Modelo | Mecanismo de explicación | Métrica de respaldo |
|---|---|---|
| Valuador | Importancia de variables del conjunto de árboles | Error medio en prueba |
| Crédito | Coeficientes (signo y magnitud) + umbral explícito + ratio cuota/ingreso | Métricas de clasificación y umbral |
| Rotación | Reglas "si… entonces…" del árbol e importancia de variables | Accuracy |
| Intención | Importancia por permutación (modelo menos transparente) | AUC |
| Segmentos | Centroides (perfil promedio de cada grupo) | Silhouette y Davies-Bouldin |

**Cuatro capas de explicación:** Fiabilidad (desempeño global) → Datos (transparencia) → Asistente (conversacional) → Caso individual (variables derivadas del caso).

### Fórmulas del evaluador de crédito (en `features.py`)

Tasa mensual fija `r = 0.011` (≈ 14 % anual, supuesto del negocio):

```
monto_financiado   = precio × (1 − cuota_inicial / 100)
cuota_estimada     = monto × r / (1 − (1 + r) ** (−plazo_meses))
ratio_cuota_ingreso = (deuda_mensual + cuota_estimada) / ingreso_mensual
```

Ejemplo: vehículo de 80 000, 20 % de cuota inicial, 48 meses → monto 64 000, cuota ≈ 1 723.32. Con deuda de 600 e ingreso de 5 000, el ratio es **0.46**.

`features.py` se usa **tanto en el entrenamiento como en la API**, así el modelo ve exactamente lo mismo al entrenar y al predecir.

## ✅ Validación

- Partición entrenamiento / prueba.
- Métricas según el problema: error medio (regresión); exactitud, umbral y AUC (clasificación); silhouette, Davies-Bouldin e inercia (segmentación).
- Control de sobreajuste: brecha train − test.
- Reproducibilidad: datos generados por script y versiones fijadas en `requirements.txt` (scikit-learn 1.9.1, pandas 3.0.5, numpy 2.5.3, joblib 1.6.0, entre otras).
- Pruebas automáticas con `pytest` y pruebas funcionales de la API y la interfaz.

**Ejemplo K-Means:** silhouette 0.272 (train) / 0.2724 (test); Davies-Bouldin 1.232 / 1.2521; brecha −0.0004 → segmentos estables, pero leídos como perfiles orientativos.

## 🚀 Cómo ejecutarlo en local

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python generate_data.py          # 1. genera los CSV sintéticos
python train.py                  # 2. entrena y crea models/ + metadata.json
pytest                           # 3. pruebas automáticas
uvicorn main:app --reload        # 4. API en http://localhost:8000/docs
```

### Frontend

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

> Ajusta los nombres de carpetas y del módulo de arranque (`main:app`) a los reales del repo. Define la URL de la API en un archivo `.env` (por ejemplo `VITE_API_URL=http://localhost:8000`).

## 🔐 Autenticación

La API usa JWT:

| Caso | Resultado |
|---|---|
| `POST /auth/login` con credenciales válidas | 200 + token JWT |
| Usuario inexistente o contraseña incorrecta | 401 "Usuario o contraseña incorrectos" |
| Faltan `username` o `password` | 422 con el detalle de campos faltantes |

## ⚠️ Limitaciones y uso responsable

- Los datos son ficticios: no reflejan relaciones reales del mercado.
- Importancia de variable ≠ causalidad.
- Con datos reales, variables como el ingreso podrían introducir **sesgos**; habría que auditar el modelo de crédito por grupos.
- La decisión final de un crédito o tasación debe ser **humana**.
- Los usuarios se guardan en un archivo local que **se pierde al reiniciar** el servicio gratuito de Render.

## 🛣️ Próximos pasos

- Validar con datos reales de la concesionaria.
- Incorporar validación cruzada.
- Monitorear el desempeño en el tiempo.
- Migrar usuarios a una base de datos persistente (por ejemplo PostgreSQL o Firebase).
- Ampliar el Asistente con un LLM (por ejemplo con LangChain).

## 👥 Equipo

Gabriel Tueros Cueva · Natsumi Zapata Osorio · Edgar Zuñiga Cavero · Marco Vega Prado · Piero Pelaez Tello · Wyll Achulle Subelete

**Docente:** Jeanpier Brandol Ancorij Sanchez

## 📄 Licencia

Proyecto académico. Define aquí la licencia si lo harás público (por ejemplo MIT).
