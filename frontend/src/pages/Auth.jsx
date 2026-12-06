import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api.js";

export default function Auth({ onLogin }) {
  const [modo, setModo] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const navigate = useNavigate();

  const esRegistro = modo === "registro";

  async function enviar(e) {
    e.preventDefault();
    setError("");
    if (esRegistro && password !== confirm) {
      setError("Las contraseñas no coinciden");
      return;
    }
    setCargando(true);
    try {
      const user = username.trim();
      if (esRegistro) await api("/auth/register", { username: user, password });
      const res = await api("/auth/login", { username: user, password });
      onLogin(res.username, res.access_token);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  }

  function cambiarModo() {
    setModo(esRegistro ? "login" : "registro");
    setError("");
  }

  return (
    <main className="page">
      <form className="authcard" onSubmit={enviar}>
        <h1>{esRegistro ? "Crear cuenta" : "Iniciar sesión"}</h1>

        <label>
          Usuario
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            minLength={3}
            maxLength={40}
            required
            autoComplete="username"
          />
        </label>

        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={6}
            maxLength={100}
            required
            autoComplete={esRegistro ? "new-password" : "current-password"}
          />
        </label>

        {esRegistro && (
          <label>
            Repite la contraseña
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              autoComplete="new-password"
            />
          </label>
        )}

        {error && <p className="error">{error}</p>}

        <button className="btn primary" type="submit" disabled={cargando}>
          {cargando ? "Enviando…" : esRegistro ? "Registrarme" : "Entrar"}
        </button>

        <p className="hint">
          {esRegistro ? "¿Ya tienes cuenta? " : "¿Aún no tienes cuenta? "}
          <button type="button" className="linkbtn" onClick={cambiarModo}>
            {esRegistro ? "Inicia sesión" : "Regístrate"}
          </button>
        </p>
      </form>
    </main>
  );
}