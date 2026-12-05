import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

const SUGERENCIAS = ["¿Qué modelo es más fiable?", "¿Cómo estimo el precio de un auto?", "¿Cómo decide si un cliente es apto?", "¿Qué segmentos de clientes hay?"];

export default function Assistant() {
  const [msgs, setMsgs] = useState([{ from: "bot", text: "Hola, soy el asistente de AutoPrime. Puedo explicarte qué hace cada modelo y qué tan confiable es." }]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs]);

  const ask = async (text) => {
    const t = text.trim(); if (!t || busy) return;
    setMsgs((m) => [...m, { from: "me", text: t }]); setQ(""); setBusy(true);
    try { const r = await api("/api/asistente", { pregunta: t }); setMsgs((m) => [...m, { from: "bot", text: r.respuesta, to: r.ir_a }]); }
    catch (e) { setMsgs((m) => [...m, { from: "bot", text: e.message, error: true }]); }
    finally { setBusy(false); }
  };
  return (
    <main className="page narrow">
      <header className="page-head"><h1>Asistente</h1><p>Responde con reglas sobre los metadatos de los modelos. No usa un LLM externo, así que no necesita clave de API.</p></header>
      <div className="panel chat">
        <div className="chat-log" role="log" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`bubble ${m.from} ${m.error ? "error" : ""}`}>
              <p>{m.text}</p>
              {m.to && <Link to={m.to} className="bubble-link">Abrir sección</Link>}
            </div>
          ))}
          <div ref={end} />
        </div>
        <div className="suggest">{SUGERENCIAS.map((s) => <button key={s} className="chip btn-chip" onClick={() => ask(s)}>{s}</button>)}</div>
        <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Tu pregunta" maxLength={300} />
          <button className="btn primary" disabled={busy}>Enviar</button>
        </form>
      </div>
    </main>
  );
}
