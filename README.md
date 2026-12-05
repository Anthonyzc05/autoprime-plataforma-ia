# AutoPrime Perú · Plataforma de modelos de IA

Concesionaria **ficticia** de gran tamaño (6 sedes). Evidencia 3 · Parte III — Diseño de Soluciones de IA (CERTUS).
Frontend en **React + Vite (Vercel)** y API **FastAPI + scikit-learn (Render, Docker)**.

## Modelos (5)
| Modelo | Algoritmo | Pregunta de negocio |
|---|---|---|
| Valuador de precios | Gradient Boosting (regresión) | ¿Cuánto vale este auto usado? |
| Evaluador de crédito | Regresión logística | ¿Cliente apto o no apto? |
| Rotación de inventario | Árbol de decisión | ¿Se venderá en ≤ 45 días? |
| Intención de compra | SVM (RBF) | ¿Qué prospecto llamar primero? |
| Segmentación | K-Means | ¿A qué grupo pertenece el cliente? |

Errores de entrenamiento vs. test, validación cruzada, brecha (sobreajuste), variables, hiperparámetros e importancias se guardan en
`backend/models/metadata.json` y se muestran en la plataforma (menú **Fiabilidad** y la ficha de cada modelo).

## Ejecutar en local
```bash
cd backend
pip install -r requirements.txt -r requirements-dev.txt
python generate_data.py && python train.py     # genera data/*.csv y models/*
python -m pytest -q
uvicorn app.main:app --reload                  # http://localhost:8000/docs

cd ../frontend
cp .env.example .env                           # VITE_API_URL=http://localhost:8000
npm install && npm run dev                     # http://localhost:5173
```

## Docker (API)
```bash
docker build -t autoprime-api .
docker run -p 8000:8000 autoprime-api
```

## Despliegue
1. **Render** → New Web Service → este repo → Language **Docker** → Health Check Path `/health`.
   Variable opcional `CORS_ORIGINS=https://TU-APP.vercel.app` (por defecto acepta cualquier origen).
2. **Vercel** → Import repo → **Root Directory `frontend`** → Framework Vite → variable `VITE_API_URL=https://TU-API.onrender.com` (sin `/` final).

> Datos sintéticos con patrones limpios: las métricas salen altas y no representan el desempeño con datos reales.
> Ver `CREDITOS.md`.
