export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

function formatError(detail, status) {
  if (Array.isArray(detail)) return detail.map((d) => `${(d.loc || []).slice(1).join(".")}: ${d.msg}`).join(" · ");
  if (typeof detail === "string") return detail;
  return `Error ${status} del servidor`;
}

export async function api(path, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 75000); // Render gratis puede tardar ~50 s en despertar
  try {
    const res = await fetch(API_URL + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    if (!res.ok) {
      let d = null;
      try { d = (await res.json()).detail; } catch { /* sin cuerpo */ }
      throw new Error(formatError(d, res.status));
    }
    return await res.json();
  } catch (e) {
    if (e.name === "AbortError") throw new Error("El servidor tardó demasiado en responder. Inténtalo de nuevo.");
    if (e instanceof TypeError) throw new Error("No se pudo conectar con la API. Revisa VITE_API_URL y que el backend esté encendido.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
