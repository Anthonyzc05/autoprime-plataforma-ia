import { useData } from "../data.jsx";

export default function Form({ fields, values, setValues, onSubmit, busy, label }) {
  const { catalogo } = useData();
  const set = (name, v) => setValues((s) => ({ ...s, [name]: v }));
  const modelos = catalogo.marcas[values.marca] || [];

  const control = (f) => {
    const id = `f-${f.name}`;
    if (f.type === "marca")
      return <select id={id} value={values.marca} onChange={(e) => setValues((s) => ({ ...s, marca: e.target.value, modelo: catalogo.marcas[e.target.value][0].modelo }))}>
        {Object.keys(catalogo.marcas).map((m) => <option key={m}>{m}</option>)}</select>;
    if (f.type === "modelo")
      return <select id={id} value={values.modelo} onChange={(e) => set("modelo", e.target.value)}>{modelos.map((m) => <option key={m.modelo}>{m.modelo}</option>)}</select>;
    if (f.type === "sede")
      return <select id={id} value={values.sede} onChange={(e) => set("sede", e.target.value)}>{catalogo.sedes.map((s) => <option key={s}>{s}</option>)}</select>;
    if (f.type === "select")
      return <select id={id} value={values[f.name]} onChange={(e) => set(f.name, e.target.value)}>
        {f.options.map((o) => (typeof o === "object" ? <option key={o.v} value={o.v}>{o.l}</option> : <option key={o}>{o}</option>))}</select>;
    return (
      <span className="num">
        <input id={id} type="number" inputMode="decimal" required value={values[f.name]} min={f.min % f.step === 0 ? f.min : undefined} max={f.max} step={f.step}
          onChange={(e) => set(f.name, e.target.value)} />
        {f.suffix && <i>{f.suffix}</i>}
      </span>
    );
  };

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <div className="form-grid">
        {fields.map((f) => <div className="field" key={f.name}><label htmlFor={`f-${f.name}`}>{f.label}</label>{control(f)}</div>)}
      </div>
      <button className="btn primary" type="submit" disabled={busy}>{busy ? "Calculando…" : label}</button>
    </form>
  );
}
