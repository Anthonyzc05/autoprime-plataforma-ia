import { NavLink, Route, Routes, Link } from "react-router-dom";
import { useData } from "./data.jsx";
import { API_URL } from "./api.js";
import Home from "./pages/Home.jsx";
import ModelPage from "./pages/ModelPage.jsx";
import Reliability from "./pages/Reliability.jsx";
import Data from "./pages/Data.jsx";
import Assistant from "./pages/Assistant.jsx";
import { useState } from "react";
import Auth from "./pages/Auth.jsx";

const LINKS = [["/", "Inicio", true], ["/modelos/precio", "Valuador"], ["/modelos/credito", "Crédito"], ["/modelos/rotacion", "Rotación"],
  ["/modelos/intencion", "Intención"], ["/modelos/segmentos", "Segmentos"], ["/fiabilidad", "Fiabilidad"], ["/datos", "Datos"], ["/asistente", "Asistente"]];

export default function App() {
  const { status, error, reload } = useData();
  const [user, setUser] = useState(() => localStorage.getItem("ap_user"));

function handleLogin(username, token) {
  localStorage.setItem("ap_user", username);
  localStorage.setItem("ap_token", token);
  setUser(username);
}

function handleLogout() {
  localStorage.removeItem("ap_user");
  localStorage.removeItem("ap_token");
  setUser(null);
}
  return (
    <>
      <div className="strip">AutoPrime Perú · Concesionaria ficticia · Proyecto académico CERTUS</div>
      <header className="topbar">
        <Link to="/" className="brand" aria-label="AutoPrime Perú, inicio"><span className="plate">AUTOPRIME</span></Link>
        <nav aria-label="Principal">
          {LINKS.map(([to, label, end]) => <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? "on" : "")}>{label}</NavLink>)}
        </nav>
        <div className="topright">
  {user ? (
    <>
      <span className="topuser">Hola, {user}</span>
      <button type="button" className="topcta" onClick={handleLogout}>Cerrar sesión</button>
    </>
  ) : (
    <Link to="/acceso" className="topcta">Ingresar</Link>
  )}
  <Link to="/modelos/precio" className="topcta">Tasar mi auto</Link>
</div>
      </header>
      
      {status === "loading" && (
        <main className="page status"><div className="spinner" aria-hidden="true" /><h1>Conectando con la API…</h1>
          <p>Si el servidor estaba dormido (plan gratuito de Render), puede tardar cerca de un minuto en despertar.</p></main>)}
      {status === "error" && (
        <main className="page status"><h1>No se pudo cargar la plataforma</h1><p className="error">{error}</p>
          <p className="hint">API configurada: {API_URL}</p><button className="btn primary" onClick={reload}>Reintentar</button></main>)}
      {status === "ready" && (
        <Routes>
          <Route path="/acceso" element={<Auth onLogin={handleLogin} />} />
          <Route path="/" element={<Home />} />
          <Route path="/modelos/:ruta" element={<ModelPage />} />
          <Route path="/fiabilidad" element={<Reliability />} />
          <Route path="/datos" element={<Data />} />
          <Route path="/asistente" element={<Assistant />} />
          <Route path="*" element={<main className="page status"><h1>Página no encontrada</h1><Link className="btn primary" to="/">Volver al inicio</Link></main>} />
        </Routes>)}
      <footer className="footer">
        <div className="footer-in">
          <span className="plate">AUTOPRIME</span>
          <p>Datos 100% ficticios generados por computadora. Diseño de Soluciones de IA · CERTUS.</p>
          <nav aria-label="Pie"><Link to="/fiabilidad">Fiabilidad</Link><Link to="/datos">Datos</Link><Link to="/asistente">Asistente</Link></nav>
        </div>
      </footer>
    </>
  );
}
