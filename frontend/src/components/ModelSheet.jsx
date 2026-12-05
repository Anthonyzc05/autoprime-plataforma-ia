import { useState } from "react";
import { Confusion, ClusterScatter, Importances, KSearch, PredVsReal } from "./Charts.jsx";

const LABELS = { mae: "MAE (US$)", rmse: "RMSE (US$)", r2: "R²", mape: "Error % (MAPE)", accuracy: "Accuracy", precision: "Precision",
  recall: "Recall", f1: "F1", auc: "AUC", silhouette: "Silhouette", davies_bouldin: "Davies-Bouldin", inercia: "Inercia" };
const ESTADO = { ok: ["Sin sobreajuste", "ok"], atencion: ["Revisar", "warn"], sobreajuste: ["Sobreajuste", "bad"] };
const fmt = (v) => (Math.abs(v) >= 100 ? v.toLocaleString("es-PE", { maximumFractionDigits: 0 }) : v.toFixed(3));

export function GapBadge({ estado }) {
  const [txt, cls] = ESTADO[estado] || ["—", ""];
  return <span className={`badge ${cls}`}>{txt}</span>;
}

export function MetricTable({ m }) {
  const keys = Object.keys(m.train);
  return (
    <table className="metrics">
      <thead><tr><th>Métrica</th><th>Entrenamiento</th><th>Test</th></tr></thead>
      <tbody>
        {keys.map((k) => {
          const tr = m.train[k], te = m.test[k];
          const bar = tr <= 1 && k !== "davies_bouldin" && k !== "mape";
          return (
            <tr key={k} className={k === m.metrica_principal ? "main" : ""}>
              <td>{LABELS[k] || k}</td>
              <td>{fmt(tr)}{bar && <span className="mini"><span style={{ width: `${Math.max(tr, 0) * 100}%` }} /></span>}</td>
              <td>{te === undefined ? "—" : fmt(te)}{bar && te !== undefined && <span className="mini t"><span style={{ width: `${Math.max(te, 0) * 100}%` }} /></span>}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Chips({ list }) {
  return <>{list.map((c) => <span className="chip" key={c}>{c}</span>)}</>;
}

export default function ModelSheet({ m }) {
  const [raw, setRaw] = useState(false);
  const blobUrl = () => URL.createObjectURL(new Blob([JSON.stringify(m, null, 2)], { type: "application/json" }));
  const seg = m.id === "kmeans_segmentos";
  const names = seg ? Object.fromEntries(m.perfiles.map((p) => [p.cluster, p.nombre])) : null;
  return (
    <section className="sheet" aria-label={`Ficha técnica de ${m.nombre}`}>
      <header className="sheet-head">
        <div>
          <h2>Ficha técnica</h2>
          <p>{m.algoritmo}</p>
        </div>
        <GapBadge estado={m.brecha.estado} />
      </header>

      <div className="sheet-grid">
        <div className="panel">
          <h3>Error de entrenamiento y de test</h3>
          <MetricTable m={m} />
          <p className="hint">
            {m.brecha.metrica}: <b>{m.brecha.valor}</b>. Una brecha pequeña indica que el modelo generaliza a datos nuevos.
            {m.cv.folds > 1 && <>Validación cruzada ({m.cv.folds} folds, {m.cv.metrica}): <b>{m.cv.media}</b> ± {m.cv.desv}.</>}
          </p>
          {m.comparativa_sin_poda && (
            <p className="hint warn">
              Prueba de sobreajuste: sin poda el árbol llega a {Math.round(m.comparativa_sin_poda.accuracy_train * 100)}% en entrenamiento
              pero cae a {Math.round(m.comparativa_sin_poda.accuracy_test * 100)}% en test (profundidad {m.comparativa_sin_poda.profundidad}). Por eso se limitó a profundidad {m.hiperparametros.max_depth}.
            </p>
          )}
        </div>

        <div className="panel">
          <h3>Datos usados</h3>
          <dl className="facts">
            <div><dt>Archivo</dt><dd>{m.dataset.archivo}</dd></div>
            <div><dt>Filas totales</dt><dd>{m.dataset.filas.toLocaleString("es-PE")}</dd></div>
            <div><dt>Entrenamiento</dt><dd>{m.dataset.n_train.toLocaleString("es-PE")}</dd></div>
            <div><dt>Test (nunca visto)</dt><dd>{m.dataset.n_test.toLocaleString("es-PE")}</dd></div>
          </dl>
          <h3>Variables del modelo</h3>
          <p className="chips"><Chips list={m.features.numericas} /><Chips list={m.features.categoricas} /></p>
          <h3>Hiperparámetros</h3>
          <p className="chips">{Object.entries(m.hiperparametros).map(([k, v]) => <span className="chip mono" key={k}>{k}={String(v)}</span>)}</p>
        </div>

        {m.importancias?.length > 0 && (
          <div className="panel">
            <h3>Variables que más pesan</h3>
            <Importances items={m.importancias} />
            <p className="hint">Importancia por permutación: cuánto empeora el modelo si se desordena esa variable.</p>
          </div>
        )}
        {m.matriz_confusion && <div className="panel"><h3>Matriz de confusión (test)</h3><Confusion data={m.matriz_confusion} />{m.nota_umbral && <p className="hint">{m.nota_umbral}</p>}</div>}
        {m.dispersion && <div className="panel"><h3>Precio real vs. estimado (150 autos de test)</h3><PredVsReal points={m.dispersion} /><p className="hint">Los puntos pegados a la diagonal son estimaciones acertadas.</p></div>}
        {seg && (
          <>
            <div className="panel"><h3>Segmentos de clientes (test)</h3><ClusterScatter points={m.proyeccion_pca.puntos} names={names} /><p className="hint">Proyección PCA ({Math.round(m.proyeccion_pca.varianza_explicada * 100)}% de la varianza).</p></div>
            <div className="panel"><h3>¿Cuántos segmentos?</h3><KSearch rows={m.busqueda_k} chosen={m.hiperparametros.n_clusters} /><p className="hint">{m.nota_k}</p></div>
          </>
        )}
        {m.reglas && <div className="panel wide"><h3>Reglas del árbol (primeros niveles)</h3><pre className="code">{m.reglas}</pre></div>}
      </div>

      <div className="sheet-foot">
        <button className="btn ghost" onClick={() => setRaw(!raw)}>{raw ? "Ocultar metadatos" : "Ver metadatos (JSON)"}</button>
        <a className="btn ghost" href={blobUrl()} download={`${m.id}_metadata.json`}>Descargar JSON</a>
      </div>
      {raw && <pre className="code tall">{JSON.stringify({ ...m, dispersion: undefined, proyeccion_pca: undefined }, null, 2)}</pre>}
    </section>
  );
}
