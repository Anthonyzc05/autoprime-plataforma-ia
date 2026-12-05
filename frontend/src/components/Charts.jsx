export const CLUSTER_COLORS = ["#2457C5", "#E0A100", "#1E8E5A", "#C8372D", "#7A4FBF"];

export function Importances({ items }) {
  if (!items?.length) return null;
  const max = Math.max(...items.map((i) => i.importancia), 1e-9);
  return (
    <ul className="bars">
      {items.map((i) => (
        <li key={i.variable}>
          <span className="bars-label">{i.variable}</span>
          <span className="bars-track"><span style={{ width: `${(i.importancia / max) * 100}%` }} /></span>
          <span className="bars-val">{i.importancia.toFixed(3)}</span>
        </li>
      ))}
    </ul>
  );
}

export function Confusion({ data }) {
  const [[a, b], [c, d]] = data.valores;
  const total = a + b + c + d;
  const cell = (v, ok, label) => (
    <div className={`cm-cell ${ok ? "ok" : "bad"}`}>
      <strong>{v}</strong>
      <span>{label} · {((v / total) * 100).toFixed(0)}%</span>
    </div>
  );
  return (
    <div className="cm">
      <div className="cm-axis" />
      <div className="cm-axis">Predice {data.etiquetas[0]}</div>
      <div className="cm-axis">Predice {data.etiquetas[1]}</div>
      <div className="cm-axis side">Real {data.etiquetas[0]}</div>
      {cell(a, true, "acierto")}{cell(b, false, "error")}
      <div className="cm-axis side">Real {data.etiquetas[1]}</div>
      {cell(c, false, "error")}{cell(d, true, "acierto")}
    </div>
  );
}

export function PredVsReal({ points }) {
  const W = 360, H = 300, P = 38;
  const all = points.flatMap((p) => [p.real, p.pred]);
  const lo = Math.min(...all), hi = Math.max(...all);
  const sx = (v) => P + ((v - lo) / (hi - lo)) * (W - P - 12);
  const sy = (v) => H - P - ((v - lo) / (hi - lo)) * (H - P - 12);
  const ticks = [0, 0.5, 1].map((t) => Math.round((lo + t * (hi - lo)) / 1000) * 1000);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Precio real contra precio estimado en datos de test" className="chart">
      <line x1={sx(lo)} y1={sy(lo)} x2={sx(hi)} y2={sy(hi)} stroke="#14181D" strokeDasharray="5 5" />
      {points.map((p, i) => <circle key={i} cx={sx(p.real)} cy={sy(p.pred)} r="3" fill="#2457C5" fillOpacity=".55" />)}
      {ticks.map((t) => (
        <g key={t} fontSize="10" fill="#5A636C">
          <text x={sx(t)} y={H - P + 14} textAnchor="middle">{(t / 1000).toFixed(0)}k</text>
          <text x={P - 6} y={sy(t) + 3} textAnchor="end">{(t / 1000).toFixed(0)}k</text>
        </g>
      ))}
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#14181D">Precio real (US$)</text>
      <text transform={`translate(11 ${H / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="#14181D">Precio estimado</text>
    </svg>
  );
}

export function ClusterScatter({ points, names }) {
  const W = 360, H = 280, P = 14;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = (v) => P + ((v - x0) / (x1 - x0)) * (W - 2 * P);
  const sy = (v) => H - P - ((v - y0) / (y1 - y0)) * (H - 2 * P);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Clientes de test proyectados en 2 dimensiones, coloreados por segmento" className="chart">
        {points.map((p, i) => <circle key={i} cx={sx(p.x)} cy={sy(p.y)} r="3.2" fill={CLUSTER_COLORS[p.cluster % 5]} fillOpacity=".7" />)}
      </svg>
      <ul className="legend">
        {Object.entries(names).map(([c, n]) => <li key={c}><i style={{ background: CLUSTER_COLORS[c % 5] }} />{n}</li>)}
      </ul>
    </div>
  );
}

export function KSearch({ rows, chosen }) {
  const W = 360, H = 170, P = 30;
  const max = Math.max(...rows.map((r) => r.silhouette));
  const sx = (i) => P + (i / (rows.length - 1)) * (W - P - 14);
  const sy = (v) => H - P - (v / (max * 1.15)) * (H - P - 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Silhouette según número de grupos k" className="chart">
      <polyline fill="none" stroke="#14181D" strokeWidth="2" points={rows.map((r, i) => `${sx(i)},${sy(r.silhouette)}`).join(" ")} />
      {rows.map((r, i) => (
        <g key={r.k}>
          <circle cx={sx(i)} cy={sy(r.silhouette)} r={r.k === chosen ? 6 : 3.5} fill={r.k === chosen ? "#FFC72C" : "#14181D"} stroke="#14181D" strokeWidth="1.5" />
          <text x={sx(i)} y={H - P + 14} textAnchor="middle" fontSize="10" fill="#5A636C">k={r.k}</text>
          <text x={sx(i)} y={sy(r.silhouette) - 10} textAnchor="middle" fontSize="9.5" fill="#14181D">{r.silhouette.toFixed(2)}</text>
        </g>
      ))}
    </svg>
  );
}
