import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

export function DataProvider({ children }) {
  const [state, setState] = useState({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const [modelos, resumen, catalogo] = await Promise.all([api("/api/modelos"), api("/api/resumen"), api("/api/catalogo")]);
      setState({ status: "ready", modelos, resumen, catalogo });
    } catch (e) {
      setState({ status: "error", error: e.message });
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  return <Ctx.Provider value={{ ...state, reload: load }}>{children}</Ctx.Provider>;
}
