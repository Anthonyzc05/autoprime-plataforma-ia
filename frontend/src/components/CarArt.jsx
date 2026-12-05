// Siluetas genéricas de carrocerías (diseño propio) usadas cuando aún no hay foto.
const BODY = {
  Hatchback: "M26 88 L34 68 Q44 60 70 56 L96 38 Q130 30 168 36 L196 52 Q236 56 262 70 L272 90 Q272 96 266 96 L32 96 Q24 96 26 88Z",
  "Sedán": "M20 88 L30 70 Q46 62 76 58 L106 40 Q150 30 196 40 L226 58 Q262 62 276 78 L284 90 Q284 96 276 96 L26 96 Q18 96 20 88Z",
  SUV: "M22 90 L30 66 Q40 56 70 52 L92 30 Q140 24 196 30 L232 52 Q266 56 276 74 L282 90 Q282 96 276 96 L28 96 Q20 96 22 90Z",
  Pickup: "M14 90 L22 66 Q32 58 60 56 L86 34 Q116 28 142 32 L148 56 L262 56 Q276 58 282 72 L286 90 Q286 96 280 96 L20 96 Q12 96 14 90Z",
};

export default function CarArt({ tipo }) {
  return (
    <svg viewBox="0 0 300 120" className="carart" role="img" aria-label={`Silueta de ${tipo}`}>
      <ellipse cx="150" cy="104" rx="120" ry="5" fill="#14181D" opacity=".12" />
      <path d={BODY[tipo] || BODY["Sedán"]} fill="#14181D" />
      <path d="M96 42 L108 56 L150 56 L150 36 Q124 34 96 42Z M158 36 L158 56 L206 56 L186 40 Q172 36 158 36Z" fill="#E8EBEC" opacity=".85" />
      <rect x="22" y="80" width="262" height="3" fill="#FFC72C" opacity=".9" />
      {[78, 226].map((x) => (<g key={x}><circle cx={x} cy="96" r="17" fill="#14181D" stroke="#fff" strokeWidth="3" /><circle cx={x} cy="96" r="7" fill="#C9CFD3" /></g>))}
    </svg>
  );
}
