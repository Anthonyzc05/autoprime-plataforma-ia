import { useState } from "react";
import { useData } from "../data.jsx";
import { api } from "../api.js";
import ModelSheet, { GapBadge } from "../components/ModelSheet.jsx";

export default function Reliability() {
  const { modelos } = useData();
  const [open, setOpen] = useState(null);
  const [full, setFull] = useState(null);
  const pick = async (id) => {
    if (open === id) { setOpen(null); return; }
    setOpen(id); setFull(null);
    try { setFull(await api(`/api/modelos/${id}`)); } catch { setFull(null); }
  };
  const e = modelos.entorno;
  return (
    <main className="page">
      <header className="page-head">
        <h1>Fiabilidad de los modelos</h1>
        <p>Cada modelo se entrena con el 80% de los datos y se evalúa con el 20% restante, que nunca vio. Si el error de test se parece al de entrenamiento, el modelo generaliza.</p>
      </header>
      <div className="panel table-wrap">
        <table className="metrics big-table">
          <thead><tr><th>Modelo</th><th>Tipo</th><th>Métrica principal</th><th>Entrenamiento</th><th>Test</th><th>Validación cruzada</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {modelos.modelos.map((m) => (
              <tr key={m.id}>
                <td><b>{m.nombre}</b></td><td>{m.tipo}</td><td>{m.metrica_principal.toUpperCase()}</td>
                <td>{m.train[m.metrica_principal]}</td><td><b>{m.test[m.metrica_principal]}</b></td>
                <td>{m.cv.media} ± {m.cv.desv}</td><td><GapBadge estado={m.brecha.estado} /></td>
                <td><button className="btn ghost sm" onClick={() => pick(m.id)} aria-expanded={open === m.id}>{open === m.id ? "Cerrar" : "Ficha"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">Los datos son sintéticos y con patrones limpios, por eso las métricas salen altas. Con datos reales de una concesionaria se esperarían resultados más modestos. Entorno: Python {e.python} · scikit-learn {e.scikit_learn} · pandas {e.pandas} · NumPy {e.numpy}.</p>
      {open && (full ? <ModelSheet m={full} /> : <p className="empty">Cargando ficha…</p>)}
    </main>
  );
}
