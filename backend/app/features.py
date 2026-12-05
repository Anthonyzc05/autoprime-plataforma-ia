"""Ingeniería de variables compartida por train.py y la API (evita desajustes train/serving)."""
import numpy as np
import pandas as pd

TASA_MENSUAL = 0.011  # ~14% anual, supuesto fijo del negocio


def add_credit_features(df: pd.DataFrame) -> pd.DataFrame:
    d = df.copy()
    monto = d["precio_vehiculo"] * (1 - d["cuota_inicial_pct"] / 100.0)
    r = TASA_MENSUAL
    d["monto_financiado"] = monto
    d["cuota_estimada"] = monto * r / (1 - (1 + r) ** (-d["plazo_meses"]))
    d["ratio_cuota_ingreso"] = (d["deuda_mensual"] + d["cuota_estimada"]) / d["ingreso_mensual"].clip(lower=1)
    return d
