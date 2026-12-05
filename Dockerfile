# ---------- Etapa 1: entrena los modelos dentro de la imagen ----------
FROM python:3.12-slim AS trainer
ENV LOKY_MAX_CPU_COUNT=1
WORKDIR /app/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ .
RUN python generate_data.py && python train.py

# ---------- Etapa 2: imagen final ----------
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app/backend
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=trainer /app/backend/app ./app
COPY --from=trainer /app/backend/data ./data
COPY --from=trainer /app/backend/models ./models
RUN useradd -m appuser && chown -R appuser /app
USER appuser
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,os;urllib.request.urlopen('http://localhost:'+os.getenv('PORT','8000')+'/health')"
CMD ["sh","-c","uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]