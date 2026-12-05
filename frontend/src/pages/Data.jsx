import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useData } from "../data.jsx";

const TABS = [["vehiculos", "Inventario"], ["creditos", "Solicitudes de crédito"], ["leads", "Prospectos"], ["clientes", "Clientes"]];

export default function Data() {
  const { resumen } = useData();
  const [tab, setTab] = useState("vehiculos");
  const [ds, setDs] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { setDs(null); setErr(""); api(`/api/datasets/${tab}?limite=15`).then(setDs).catch((e) => setErr(e.message)); }, [tab]);
  return (
    <main className="page">
      <header className="page-head">
        <h1>Base de datos</h1>
        <p>Cuatro tablas ficticias de AutoPrime Perú con {resumen.registros_totales.toLocaleString("es-PE")} registros. Con ellas se entrenaron los modelos.</p>
      </header>
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <div className="panel table-wrap">
        {err && <p className="error">{err}</p>}
        {!ds && !err && <p className="empty">Cargando…</p>}
        {ds && (<>
          <p className="hint">{ds.filas.toLocaleString("es-PE")} filas · mostrando las primeras {ds.muestra.length}</p>
          <table className="metrics data">
            <thead><tr>{ds.columnas.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{ds.muestra.map((row, i) => <tr key={i}>{ds.columnas.map((c) => <td key={c}>{row[c] ?? "—"}</td>)}</tr>)}</tbody>
          </table></>)}
      </div>
    </main>
  );
}
