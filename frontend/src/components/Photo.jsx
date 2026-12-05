import { useState } from "react";

// Muestra /img/<name>; si el archivo no existe, muestra `fallback` (si lo hay) o el fondo CSS de respaldo.
export default function Photo({ name, alt = "", className = "", fallback = null }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`photo ${className} ${!ok && fallback ? "has-fallback" : ""}`}>
      {ok && <img src={`/img/${name}`} alt={alt} loading="lazy" onError={() => setOk(false)} />}
      {!ok && fallback}
    </div>
  );
}
