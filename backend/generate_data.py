"""Genera la base de datos FICTICIA de AutoPrime Perú (concesionaria grande, 6 sedes).
Todo es sintético (semilla fija): no hay datos reales de personas."""
import numpy as np
import pandas as pd
from pathlib import Path

rng = np.random.default_rng(42)
OUT = Path(__file__).parent / "data"
OUT.mkdir(exist_ok=True)
ANIO_ACTUAL = 2026

from app.catalogo import CATALOGO, SEDES, COLORES, COLOR_PESOS as COLOR_W


def vehiculos(n=14000):
    rows = []
    pop = np.array([c[5] for c in CATALOGO]); pop = pop / pop.sum()
    idx = rng.choice(len(CATALOGO), n, p=pop)
    for i, k in enumerate(idx):
        marca, modelo, seg, base, cc, _ = CATALOGO[k]
        edad = int(np.clip(rng.gamma(2.2, 2.2), 0, 14))
        anio = ANIO_ACTUAL - edad
        km = max(500, int(rng.normal(11500 * max(edad, 0.4), 4500 + 600 * edad)))
        if marca == "Tesla":
            comb = "Eléctrico"
        else:
            opc, w = ["Gasolina", "Diésel", "Híbrido", "GLP"], [0.62, 0.20, 0.06, 0.12]
            if seg == "Pickup": w = [0.15, 0.85, 0.0, 0.0]
            if edad > 9: w = [0.70, 0.15, 0.0, 0.15]
            w = np.array(w) / sum(w); comb = rng.choice(opc, p=w)
        trans = rng.choice(["Automática", "Mecánica"], p=[0.62, 0.38] if seg != "Hatchback" else [0.35, 0.65])
        trac = "4x4" if (seg == "Pickup" and rng.random() < 0.7) or (seg == "SUV" and rng.random() < 0.3) else "4x2"
        prop = int(np.clip(rng.poisson(0.5 + edad * 0.12) + 1, 1, 5))
        color = rng.choice(COLORES, p=COLOR_W)
        sede = rng.choice(SEDES, p=[0.22, 0.25, 0.18, 0.14, 0.12, 0.09])
        # precio de lista
        dep = 0.89 ** edad
        f_km = np.exp(-0.0000042 * (km - 11500 * edad))
        f_comb = {"Gasolina": 1.0, "Diésel": 1.05, "Híbrido": 1.09, "GLP": 0.94, "Eléctrico": 1.10}[comb]
        f_trans = 1.05 if trans == "Automática" else 1.0
        f_trac = 1.06 if trac == "4x4" else 1.0
        f_prop = 1 - 0.025 * (prop - 1)
        f_col = 1.01 if color in ("Blanco", "Negro") else 0.99
        precio = base * dep * f_km * f_comb * f_trans * f_trac * f_prop * f_col * rng.lognormal(0, 0.045)
        precio = round(max(precio, 2500), -1)
        desc = float(np.clip(rng.normal(4, 4), -3, 15))
        # rotación (días en stock): precios altos, edad, km altos, poco descuento => más lento
        z = (3.7 + 0.045 * edad + 0.0000045 * km - 0.07 * desc
             + 0.18 * np.log(precio / 20000) - 0.25 * (pop[k] * len(CATALOGO) - 1)
             + (0.12 if trans == "Mecánica" else 0) + rng.normal(0, 0.38))
        dias = int(np.clip(np.exp(z), 3, 240))
        cc_real = cc if cc else 0
        rows.append((f"V{i+1:05d}", marca, modelo, seg, anio, km, comb, trans, trac, cc_real, color, prop, sede, precio, round(desc, 1), dias))
    df = pd.DataFrame(rows, columns=["id", "marca", "modelo", "segmento", "anio", "km", "combustible", "transmision",
                                     "traccion", "cilindrada_cc", "color", "propietarios", "sede", "precio_usd",
                                     "descuento_pct", "dias_en_stock"])
    df["rotacion_rapida"] = (df["dias_en_stock"] <= 45).astype(int)
    # algunos faltantes realistas (el pipeline los imputa)
    m = rng.random(n) < 0.015; df.loc[m, "km"] = np.nan
    m = rng.random(n) < 0.01; df.loc[m, "color"] = np.nan
    return df


def creditos(n=16000):
    edad = np.clip(rng.normal(37, 10, n), 21, 70).round().astype(int)
    tipo = rng.choice(["Dependiente", "Independiente", "Empresario", "Jubilado"], n, p=[0.58, 0.25, 0.12, 0.05])
    ingreso = np.exp(rng.normal(8.05, 0.55, n)) * np.where(tipo == "Empresario", 1.6, 1) * np.where(tipo == "Jubilado", 0.7, 1)
    ingreso = np.clip(ingreso, 1100, 40000).round(-1)
    antig = np.clip(rng.gamma(2, 3, n), 0, edad - 18).round(1)
    deuda = np.clip(ingreso * rng.beta(2, 7, n), 0, None).round(-1)
    score = np.clip(rng.normal(640, 85, n) + 0.0015 * (ingreso - 3500) + 1.2 * antig, 300, 850).round().astype(int)
    mora = np.clip(rng.poisson(np.clip((700 - score) / 90, 0.05, 4))).astype(int)
    precio = np.clip(np.exp(rng.normal(9.9, 0.45, n)), 8000, 90000).round(-2)
    inicial = np.clip(rng.normal(22, 9, n), 0, 60).round(1)
    plazo = rng.choice([24, 36, 48, 60, 72], n, p=[0.08, 0.2, 0.3, 0.3, 0.12])
    df = pd.DataFrame(dict(edad=edad, tipo_empleo=tipo, ingreso_mensual=ingreso, antiguedad_laboral_anios=antig,
                           deuda_mensual=deuda, score_crediticio=score, moras_ultimos_2_anios=mora,
                           precio_vehiculo=precio, cuota_inicial_pct=inicial, plazo_meses=plazo))
    from app.features import add_credit_features
    d = add_credit_features(df)
    z = (-1.0 + 0.018 * (score - 620) - 7.5 * (d["ratio_cuota_ingreso"] - 0.40) - 0.55 * mora
         + 0.045 * (inicial - 20) + 0.04 * np.minimum(antig, 10)
         + np.where(tipo == "Independiente", -0.35, 0) + np.where(tipo == "Jubilado", -0.5, 0)
         + np.where(plazo >= 72, -0.3, 0) + rng.normal(0, 0.7, n))
    df["apto"] = (z > 0).astype(int)
    df.insert(0, "id", [f"C{i+1:05d}" for i in range(n)])
    m = rng.random(n) < 0.02; df.loc[m, "antiguedad_laboral_anios"] = np.nan
    return df


def leads(n=9000):
    edad = np.clip(rng.normal(36, 11, n), 20, 72).round().astype(int)
    ingreso = np.clip(np.exp(rng.normal(8.0, 0.5, n)), 1100, 30000).round(-1)
    visitas = rng.poisson(4, n)
    test_drives = rng.poisson(np.clip(visitas * 0.15, 0.05, 3))
    cotiz = rng.poisson(np.clip(0.5 + 0.2 * visitas, 0.1, 5))
    dias = np.clip(rng.exponential(25, n), 0, 120).round().astype(int)
    canal = rng.choice(["Web", "Redes sociales", "Referido", "Showroom", "Llamada"], n, p=[0.28, 0.27, 0.12, 0.23, 0.10])
    tiene = rng.choice([0, 1], n, p=[0.45, 0.55])
    presupuesto = np.clip(ingreso * rng.normal(7, 2.2, n), 6000, 90000).round(-2)
    f_canal = pd.Series(canal).map({"Web": 0.0, "Redes sociales": -0.3, "Referido": 0.7, "Showroom": 0.6, "Llamada": 0.2}).values
    inter = np.minimum(test_drives, 3) * np.minimum(cotiz, 3) * 0.35          # interacción no lineal
    z = (-0.4 + 0.12 * np.minimum(visitas, 10) + 0.55 * test_drives + 0.25 * cotiz + inter
         - 0.035 * dias + f_canal + 0.35 * tiene + 0.00004 * (presupuesto - 25000)
         - 0.00015 * np.abs(presupuesto - ingreso * 8) + rng.normal(0, 0.8, n))
    df = pd.DataFrame(dict(edad=edad, ingreso_mensual=ingreso, visitas_web=visitas, test_drives=test_drives,
                           cotizaciones=cotiz, dias_desde_primer_contacto=dias, canal=canal,
                           tiene_vehiculo_actual=tiene, presupuesto_usd=presupuesto))
    df["compra"] = (z > 0).astype(int)
    df.insert(0, "id", [f"L{i+1:05d}" for i in range(n)])
    return df


def clientes(n=7000):
    seg = rng.choice(4, n, p=[0.38, 0.27, 0.22, 0.13])
    # 0 ocasional, 1 fiel taller, 2 premium coleccionista, 3 inactivo
    compras = np.select([seg == 0, seg == 1, seg == 2, seg == 3], [rng.poisson(1.1, n) + 1, rng.poisson(2.2, n) + 1, rng.poisson(4.5, n) + 2, rng.poisson(1.0, n) + 1])
    gasto = np.select([seg == 0, seg == 1, seg == 2, seg == 3], [rng.normal(17000, 5000, n), rng.normal(23000, 6000, n), rng.normal(70000, 18000, n), rng.normal(15000, 5000, n)]) * np.maximum(compras, 1) ** 0.5
    ult = np.select([seg == 0, seg == 1, seg == 2, seg == 3], [rng.gamma(4, 5, n), rng.gamma(2, 4, n), rng.gamma(2.5, 5, n), rng.gamma(9, 7, n)])
    taller = np.select([seg == 0, seg == 1, seg == 2, seg == 3], [rng.poisson(1.2, n), rng.poisson(5.5, n), rng.poisson(3, n), rng.poisson(0.4, n)])
    g_taller = taller * rng.normal(210, 45, n).clip(60)
    antig = np.clip(rng.normal(5, 3, n) + compras * 0.5, 0.2, 20)
    edad = np.clip(rng.normal(42, 11, n) + (seg == 2) * 8, 21, 78)
    df = pd.DataFrame(dict(edad=edad.round().astype(int), compras_totales=compras, gasto_total_usd=gasto.clip(5000).round(-2),
                           meses_desde_ultima_compra=ult.round(1), visitas_taller_anio=taller,
                           gasto_taller_usd=g_taller.round(0), antiguedad_cliente_anios=antig.round(1)))
    df.insert(0, "id", [f"K{i+1:05d}" for i in range(n)])
    return df


if __name__ == "__main__":
    for name, fn in [("vehiculos", vehiculos), ("creditos", creditos), ("leads", leads), ("clientes", clientes)]:
        d = fn(); d.to_csv(OUT / f"{name}.csv", index=False)
        print(name, d.shape)
