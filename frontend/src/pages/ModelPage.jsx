import { useEffect, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { api } from "../api.js";
import { useData } from "../data.jsx";
import { MODELS } from "../models.jsx";
import Form from "../components/Form.jsx";
import ModelSheet, { GapBadge } from "../components/ModelSheet.jsx";

const NUMERIC = (cfg, v) => Object.fromEntries(Object.entries(v).map(([k, val]) => {
  const f = cfg.fields.find((x) => x.name === k);
  const isNum = f && (f.type === "number" || (f.type === "select" && typeof f.options[0] !== "string"));
  return [k, isNum ? Number(val) : val];
}));

export default function ModelPage() {
  const { ruta } = useParams();
  const cfg = MODELS[ruta];
  if (!cfg) return <Navigate to="/" replace />;
  return <Inner key={ruta} cfg={cfg} />;
}

function Inner({ cfg }) {
  const { modelos } = useData();
  const meta = modelos.modelos.find((m) => m.id === cfg.id);
  const [full, setFull] = useState(null);
  const [values, setValues] = useState(cfg.defaults);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // la ficha completa (con importancias, matriz, etc.) se pide una sola vez
  useEffect(() => { api(`/api/modelos/${cfg.id}`).then(setFull).catch(() => {}); }, [cfg.id]);

  const run = async () => {
    setBusy(true); setErr("");
    try { setRes(await api(cfg.endpoint, NUMERIC(cfg, values))); }
    catch (e) { setErr(e.message); setRes(null); }
    finally { setBusy(false); }
  };

  return (
    <main className="page">
      <header className="page-head">
        <h1>{cfg.titulo}</h1>
        <p>{cfg.lead}</p>
        <p className="head-meta"><span className="chip">{meta.tipo}</span> <span className="chip">{meta.algoritmo}</span> <GapBadge estado={meta.brecha.estado} /></p>
      </header>
      <div className="workbench">
        <div className="panel">
          <Form fields={cfg.fields} values={values} setValues={setValues} onSubmit={run} busy={busy} label={cfg.boton} />
        </div>
        <div className="panel result" aria-live="polite">
          <h3>Resultado</h3>
          {err && <p className="error" role="alert">{err}</p>}
          {!err && !res && <p className="empty">Completa los datos y pulsa «{cfg.boton}» para ver la respuesta del modelo.</p>}
          {res && cfg.result(res)}
        </div>
      </div>
      {full ? <ModelSheet m={full} /> : <p className="empty">Cargando ficha técnica…</p>}
    </main>
  );
}
