"""Entrena los 5 modelos de AutoPrime Perú y guarda: models/*.joblib + models/metadata.json
Uso:  python generate_data.py && python train.py
"""
import os
os.environ.setdefault("LOKY_MAX_CPU_COUNT", "1")
import json, platform, time, warnings
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.decomposition import PCA
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, davies_bouldin_score, f1_score, mean_absolute_error,
                             mean_squared_error, precision_score, r2_score, recall_score, roc_auc_score, silhouette_score)
from sklearn.model_selection import cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier

from app.features import add_credit_features

warnings.filterwarnings("ignore")
BASE = Path(__file__).parent
DATA, OUT = BASE / "data", BASE / "models"
OUT.mkdir(exist_ok=True)
SEED = 42
r4 = lambda x: round(float(x), 4)


def prep(num, cat):
    return ColumnTransformer([
        ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), num),
        ("cat", Pipeline([("imp", SimpleImputer(strategy="most_frequent")),
                          ("oh", OneHotEncoder(handle_unknown="ignore"))]), cat)])


def gap_flag(gap, tol_ok, tol_warn):
    return "ok" if gap <= tol_ok else ("atencion" if gap <= tol_warn else "sobreajuste")


def class_metrics(y, pred, proba):
    return dict(accuracy=r4(accuracy_score(y, pred)), precision=r4(precision_score(y, pred)),
                recall=r4(recall_score(y, pred)), f1=r4(f1_score(y, pred)), auc=r4(roc_auc_score(y, proba)))


def importances(pipe, X, y, cols, scoring):
    r = permutation_importance(pipe, X, y, n_repeats=3, random_state=SEED, scoring=scoring, n_jobs=1)
    d = sorted(zip(cols, r.importances_mean), key=lambda t: -t[1])
    return [{"variable": k, "importancia": r4(max(v, 0))} for k, v in d[:8]]


def pick_threshold(y, proba, c_fp=3, c_fn=1):
    """Umbral que minimiza costo: aprobar a un moroso (FP) cuesta 3x más que rechazar a un buen cliente (FN)."""
    best = min(np.arange(0.2, 0.81, 0.02), key=lambda t: c_fp * ((proba >= t) & (y == 0)).sum() + c_fn * ((proba < t) & (y == 1)).sum())
    return float(round(best, 2))


meta = {"proyecto": "AutoPrime Perú — plataforma de modelos de IA", "generado": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "entorno": {"python": platform.python_version(), "scikit_learn": sklearn.__version__, "pandas": pd.__version__,
                    "numpy": np.__version__}, "modelos": {}}

# ---------------------------------------------------------------- 1) REGRESOR: precio
t0 = time.time()
v = pd.read_csv(DATA / "vehiculos.csv")
num = ["anio", "km", "cilindrada_cc", "propietarios"]
cat = ["marca", "modelo", "segmento", "combustible", "transmision", "traccion", "color"]
X, y = v[num + cat], v["precio_usd"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED)
hp = dict(n_estimators=300, max_depth=3, learning_rate=0.08, subsample=0.9, random_state=SEED)
reg = Pipeline([("prep", prep(num, cat)), ("m", TransformedTargetRegressor(GradientBoostingRegressor(**hp), func=np.log1p, inverse_func=np.expm1))])
reg.fit(Xtr, ytr)
ptr, pte = reg.predict(Xtr), reg.predict(Xte)
cv = cross_val_score(reg, Xtr, ytr, cv=5, scoring="r2")
m_tr = dict(mae=r4(mean_absolute_error(ytr, ptr)), rmse=r4(mean_squared_error(ytr, ptr) ** 0.5), r2=r4(r2_score(ytr, ptr)),
            mape=r4(np.mean(np.abs((ytr - ptr) / ytr)) * 100))
m_te = dict(mae=r4(mean_absolute_error(yte, pte)), rmse=r4(mean_squared_error(yte, pte) ** 0.5), r2=r4(r2_score(yte, pte)),
            mape=r4(np.mean(np.abs((yte - pte) / yte)) * 100))
samp = Xte.assign(real=yte, pred=pte).sample(150, random_state=SEED)
joblib.dump(reg, OUT / "regresor_precio.joblib")
meta["modelos"]["regresor_precio"] = dict(
    id="regresor_precio", nombre="Valuador de precios", tipo="Regresión", algoritmo="Gradient Boosting Regressor (objetivo en log)",
    objetivo="Estimar el precio de venta (USD) de un vehículo usado a partir de sus características.",
    dataset=dict(archivo="vehiculos.csv", filas=len(v), n_train=len(Xtr), n_test=len(Xte)),
    features=dict(numericas=num, categoricas=cat), hiperparametros=hp, metrica_principal="r2",
    train=m_tr, test=m_te, cv=dict(metrica="R²", media=r4(cv.mean()), desv=r4(cv.std()), folds=5),
    brecha=dict(metrica="R² train − R² test", valor=r4(m_tr["r2"] - m_te["r2"]), estado=gap_flag(m_tr["r2"] - m_te["r2"], 0.03, 0.08)),
    importancias=importances(reg, Xte.iloc[:1500], yte.iloc[:1500], num + cat, "r2"),
    dispersion=[{"real": float(a), "pred": float(b)} for a, b in zip(samp["real"], samp["pred"])],
    segundos_entrenamiento=round(time.time() - t0, 1))

# ---------------------------------------------------------------- 2) CLASIFICADOR: crédito apto / no apto
t0 = time.time()
c = add_credit_features(pd.read_csv(DATA / "creditos.csv"))
num = ["edad", "ingreso_mensual", "antiguedad_laboral_anios", "deuda_mensual", "score_crediticio", "moras_ultimos_2_anios",
       "precio_vehiculo", "cuota_inicial_pct", "plazo_meses", "ratio_cuota_ingreso"]
cat = ["tipo_empleo"]
X, y = c[num + cat], c["apto"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED, stratify=y)
hp = dict(C=1.0, max_iter=1000)
clf = Pipeline([("prep", prep(num, cat)), ("m", LogisticRegression(**hp))]).fit(Xtr, ytr)
ptr_p, pte_p = clf.predict_proba(Xtr)[:, 1], clf.predict_proba(Xte)[:, 1]
thr = pick_threshold(ytr.values, ptr_p)
m_tr, m_te = class_metrics(ytr, ptr_p >= thr, ptr_p), class_metrics(yte, pte_p >= thr, pte_p)
cv = cross_val_score(clf, Xtr, ytr, cv=5, scoring="roc_auc")
cm = confusion_matrix(yte, pte_p >= thr)
joblib.dump(dict(model=clf, umbral=thr), OUT / "clasificador_credito.joblib")
meta["modelos"]["clasificador_credito"] = dict(
    id="clasificador_credito", nombre="Evaluador de crédito", tipo="Clasificación", algoritmo="Regresión Logística",
    objetivo="Decidir si un cliente es APTO o NO APTO para financiar un vehículo.",
    dataset=dict(archivo="creditos.csv", filas=len(c), n_train=len(Xtr), n_test=len(Xte)),
    features=dict(numericas=num, categoricas=cat), hiperparametros={**hp, "umbral_decision": thr}, metrica_principal="auc",
    train=m_tr, test=m_te, cv=dict(metrica="AUC", media=r4(cv.mean()), desv=r4(cv.std()), folds=5),
    brecha=dict(metrica="AUC train − AUC test", valor=r4(m_tr["auc"] - m_te["auc"]), estado=gap_flag(m_tr["auc"] - m_te["auc"], 0.02, 0.05)),
    matriz_confusion=dict(etiquetas=["No apto", "Apto"], valores=cm.tolist()),
    nota_umbral="Umbral elegido por costo de negocio: aprobar a un cliente que no paga cuesta 3 veces más que rechazar a uno bueno.",
    importancias=importances(clf, Xte.iloc[:1500], yte.iloc[:1500], num + cat, "roc_auc"),
    segundos_entrenamiento=round(time.time() - t0, 1))

# ---------------------------------------------------------------- 3) ÁRBOL DE DECISIÓN: rotación rápida
t0 = time.time()
num = ["anio", "km", "precio_usd", "descuento_pct", "propietarios"]
cat = ["segmento", "combustible", "transmision", "sede"]
X, y = v[num + cat], v["rotacion_rapida"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED, stratify=y)
hp = dict(max_depth=5, min_samples_leaf=40, random_state=SEED)
tree = Pipeline([("prep", prep(num, cat)), ("m", DecisionTreeClassifier(**hp))]).fit(Xtr, ytr)
ptr_p, pte_p = tree.predict_proba(Xtr)[:, 1], tree.predict_proba(Xte)[:, 1]
m_tr, m_te = class_metrics(ytr, ptr_p >= .5, ptr_p), class_metrics(yte, pte_p >= .5, pte_p)
cv = cross_val_score(tree, Xtr, ytr, cv=5, scoring="roc_auc")
cm = confusion_matrix(yte, pte_p >= .5)
# prueba de sobreajuste: mismo árbol sin límite de profundidad
deep = Pipeline([("prep", prep(num, cat)), ("m", DecisionTreeClassifier(random_state=SEED))]).fit(Xtr, ytr)
deep_tr, deep_te = accuracy_score(ytr, deep.predict(Xtr)), accuracy_score(yte, deep.predict(Xte))
# reglas legibles del árbol
from sklearn.tree import export_text
names = tree.named_steps["prep"].get_feature_names_out()
reglas = export_text(tree.named_steps["m"], feature_names=[n.split("__", 1)[1] for n in names], max_depth=3)
joblib.dump(tree, OUT / "arbol_rotacion.joblib")
meta["modelos"]["arbol_rotacion"] = dict(
    id="arbol_rotacion", nombre="Rotación de inventario", tipo="Árbol de decisión", algoritmo="DecisionTreeClassifier (poda por profundidad)",
    objetivo="Predecir si un vehículo se venderá rápido (≤ 45 días en stock) para decidir descuentos y compras.",
    dataset=dict(archivo="vehiculos.csv", filas=len(v), n_train=len(Xtr), n_test=len(Xte)),
    features=dict(numericas=num, categoricas=cat), hiperparametros=hp, metrica_principal="auc",
    train=m_tr, test=m_te, cv=dict(metrica="AUC", media=r4(cv.mean()), desv=r4(cv.std()), folds=5),
    brecha=dict(metrica="AUC train − AUC test", valor=r4(m_tr["auc"] - m_te["auc"]), estado=gap_flag(m_tr["auc"] - m_te["auc"], 0.02, 0.05)),
    comparativa_sin_poda=dict(accuracy_train=r4(deep_tr), accuracy_test=r4(deep_te), profundidad=int(deep.named_steps["m"].get_depth()),
                              lectura="Sin límite de profundidad el árbol memoriza el train (sobreajuste); por eso se limita a max_depth=5."),
    matriz_confusion=dict(etiquetas=["Lenta", "Rápida"], valores=cm.tolist()), reglas=reglas,
    importancias=importances(tree, Xte.iloc[:1500], yte.iloc[:1500], num + cat, "roc_auc"),
    segundos_entrenamiento=round(time.time() - t0, 1))

# ---------------------------------------------------------------- 4) SVM: intención de compra
t0 = time.time()
l = pd.read_csv(DATA / "leads.csv")
num = ["edad", "ingreso_mensual", "visitas_web", "test_drives", "cotizaciones", "dias_desde_primer_contacto", "tiene_vehiculo_actual", "presupuesto_usd"]
cat = ["canal"]
X, y = l[num + cat], l["compra"]
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, random_state=SEED, stratify=y)
hp = dict(kernel="rbf", C=2.0, gamma="scale", probability=True, random_state=SEED)
svm = Pipeline([("prep", prep(num, cat)), ("m", SVC(**hp))]).fit(Xtr, ytr)
ptr_p, pte_p = svm.predict_proba(Xtr)[:, 1], svm.predict_proba(Xte)[:, 1]
m_tr, m_te = class_metrics(ytr, svm.predict(Xtr), ptr_p), class_metrics(yte, svm.predict(Xte), pte_p)
cv = cross_val_score(Pipeline([("prep", prep(num, cat)), ("m", SVC(kernel="rbf", C=2.0, gamma="scale"))]), Xtr, ytr, cv=5, scoring="accuracy")
cm = confusion_matrix(yte, svm.predict(Xte))
joblib.dump(svm, OUT / "svm_intencion.joblib")
meta["modelos"]["svm_intencion"] = dict(
    id="svm_intencion", nombre="Intención de compra", tipo="SVM", algoritmo="Support Vector Machine (kernel RBF)",
    objetivo="Estimar si un prospecto (lead) terminará comprando, para priorizar al equipo comercial.",
    dataset=dict(archivo="leads.csv", filas=len(l), n_train=len(Xtr), n_test=len(Xte)),
    features=dict(numericas=num, categoricas=cat), hiperparametros={k: v_ for k, v_ in hp.items()}, metrica_principal="auc",
    train=m_tr, test=m_te, cv=dict(metrica="Accuracy", media=r4(cv.mean()), desv=r4(cv.std()), folds=5),
    brecha=dict(metrica="AUC train − AUC test", valor=r4(m_tr["auc"] - m_te["auc"]), estado=gap_flag(m_tr["auc"] - m_te["auc"], 0.03, 0.06)),
    matriz_confusion=dict(etiquetas=["No compra", "Compra"], valores=cm.tolist()),
    importancias=importances(svm, Xte.iloc[:1000], yte.iloc[:1000], num + cat, "roc_auc"),
    segundos_entrenamiento=round(time.time() - t0, 1))

# ---------------------------------------------------------------- 5) CLUSTERING: segmentos de clientes
t0 = time.time()
k_df = pd.read_csv(DATA / "clientes.csv")
num = ["edad", "compras_totales", "gasto_total_usd", "meses_desde_ultima_compra", "visitas_taller_anio", "gasto_taller_usd", "antiguedad_cliente_anios"]
Xtr, Xte = train_test_split(k_df[num], test_size=0.2, random_state=SEED)
sc = StandardScaler().fit(Xtr)
Ztr, Zte = sc.transform(Xtr), sc.transform(Xte)
busqueda = []
for k in range(2, 9):
    km_ = KMeans(n_clusters=k, n_init=10, random_state=SEED).fit(Ztr)
    busqueda.append(dict(k=k, inercia=r4(km_.inertia_), silhouette=r4(silhouette_score(Ztr, km_.labels_, sample_size=3000, random_state=SEED))))
k_best = 4  # decisión de negocio: 4 segmentos accionables (el silhouette máximo es k=3, ver busqueda_k)
km = KMeans(n_clusters=k_best, n_init=20, random_state=SEED).fit(Ztr)
ltr, lte = km.labels_, km.predict(Zte)
s_tr, s_te = silhouette_score(Ztr, ltr, sample_size=3000, random_state=SEED), silhouette_score(Zte, lte)
perfil = pd.DataFrame(Xtr.values, columns=num).assign(c=ltr).groupby("c").mean()
# nombre automático según el perfil
nombres, usados = {}, set()
def asigna(cond, nombre):
    for ci in cond:
        if ci not in nombres and nombre not in usados:
            nombres[ci] = nombre; usados.add(nombre); return
asigna(perfil["gasto_total_usd"].sort_values(ascending=False).index, "Premium / coleccionista")
asigna(perfil["meses_desde_ultima_compra"].sort_values(ascending=False).index, "En riesgo de fuga")
asigna(perfil["visitas_taller_anio"].sort_values(ascending=False).index, "Fiel de taller")
for ci in perfil.index:
    nombres.setdefault(ci, "Comprador ocasional")
acciones = {"Premium / coleccionista": "Gestor personal, preventa de lanzamientos y beneficios VIP.",
            "En riesgo de fuga": "Campaña de reactivación: bono de retoma y revisión gratuita.",
            "Fiel de taller": "Plan de mantenimiento prepagado y oferta de renovación de vehículo.",
            "Comprador ocasional": "Remarketing por correo con ofertas de acuerdo a su último modelo."}
tam = pd.Series(ltr).value_counts(normalize=True)
perf_list = [dict(cluster=int(ci), nombre=nombres[ci], porcentaje=r4(tam[ci] * 100), accion=acciones[nombres[ci]],
                  promedios={n: round(float(perfil.loc[ci, n]), 1) for n in num}) for ci in perfil.index]
proj = PCA(n_components=2, random_state=SEED).fit(Ztr)
pts = pd.DataFrame(proj.transform(Zte), columns=["x", "y"]).assign(cluster=lte).sample(400, random_state=SEED)
joblib.dump(dict(scaler=sc, kmeans=km, nombres={int(k_): v_ for k_, v_ in nombres.items()}, columnas=num), OUT / "kmeans_segmentos.joblib")
meta["modelos"]["kmeans_segmentos"] = dict(
    id="kmeans_segmentos", nombre="Segmentación de clientes", tipo="Clustering", algoritmo="K-Means (k=4) + StandardScaler",
    objetivo="Agrupar clientes en segmentos de comportamiento para campañas de fidelización.",
    dataset=dict(archivo="clientes.csv", filas=len(k_df), n_train=len(Xtr), n_test=len(Xte)),
    features=dict(numericas=num, categoricas=[]), hiperparametros=dict(n_clusters=k_best, n_init=20, random_state=SEED), metrica_principal="silhouette",
    train=dict(silhouette=r4(s_tr), davies_bouldin=r4(davies_bouldin_score(Ztr, ltr)), inercia=r4(km.inertia_)),
    test=dict(silhouette=r4(s_te), davies_bouldin=r4(davies_bouldin_score(Zte, lte))),
    cv=dict(metrica="Silhouette (test)", media=r4(s_te), desv=0.0, folds=1),
    brecha=dict(metrica="Silhouette train − test", valor=r4(s_tr - s_te), estado=gap_flag(abs(s_tr - s_te), 0.03, 0.08)),
    busqueda_k=busqueda, nota_k="Se eligió k=4 por utilidad comercial (4 acciones distintas). El silhouette es máximo en k=3 (ver tabla), así que la separación entre grupos es moderada, no perfecta.", perfiles=perf_list,
    proyeccion_pca=dict(varianza_explicada=r4(proj.explained_variance_ratio_.sum()), puntos=[{"x": r4(a), "y": r4(b), "cluster": int(c_)} for a, b, c_ in pts.values]),
    importancias=[], segundos_entrenamiento=round(time.time() - t0, 1))

(OUT / "metadata.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
print("OK ->", OUT / "metadata.json")
for k, m in meta["modelos"].items():
    print(f"{k:22s} train={m['train']}\n{'':22s} test ={m['test']}  brecha={m['brecha']['valor']} ({m['brecha']['estado']})")
