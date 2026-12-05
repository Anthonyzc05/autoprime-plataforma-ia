import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useData } from "../data.jsx";
import { GapBadge } from "../components/ModelSheet.jsx";
import Photo from "../components/Photo.jsx";
import CarArt from "../components/CarArt.jsx";

const nf = (n) => n.toLocaleString("es-PE");

function Tasador() {
  const { catalogo } = useData();
  const marcas = Object.keys(catalogo.marcas);
  const [v, setV] = useState({ marca: "Toyota", modelo: "Corolla", anio: 2021, km: 38000 });
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const modelos = catalogo.marcas[v.marca];

  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      setRes(await api("/api/predict/precio", { ...v, anio: Number(v.anio), km: Number(v.km), combustible: "Gasolina", transmision: "Automática", traccion: "4x2", color: "Blanco", propietarios: 1 }));
    } catch (x) { setErr(x.message); setRes(null); } finally { setBusy(false); }
  };

  return (
    <form className="tasador" onSubmit={go}>
      <h2>Tasa tu auto ahora</h2>
      <p>Una estimación en segundos, hecha por nuestro modelo de precios.</p>
      <div className="tasador-grid">
        <label>Marca
          <select value={v.marca} onChange={(e) => setV({ ...v, marca: e.target.value, modelo: catalogo.marcas[e.target.value][0].modelo })}>
            {marcas.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>Modelo
          <select value={v.modelo} onChange={(e) => setV({ ...v, modelo: e.target.value })}>
            {modelos.map((m) => <option key={m.modelo}>{m.modelo}</option>)}</select></label>
        <label>Año
          <input type="number" min="2008" max="2026" required value={v.anio} onChange={(e) => setV({ ...v, anio: e.target.value })} /></label>
        <label>Kilometraje
          <input type="number" min="0" max="400000" required value={v.km} onChange={(e) => setV({ ...v, km: e.target.value })} /></label>
      </div>
      <button className="btn primary block" disabled={busy}>{busy ? "Calculando…" : "Ver precio estimado"}</button>
      <div className="tasador-out" aria-live="polite">
        {err && <p className="error">{err}</p>}
        {res && (<>
          <strong>US$ {nf(res.precio_estimado_usd)}</strong>
          <span>entre US$ {nf(res.rango_usd[0])} y {nf(res.rango_usd[1])}</span>
          <Link to="/modelos/precio">Ajustar más datos</Link></>)}
      </div>
    </form>
  );
}

const FLOTA = [
  { tipo: "Hatchback", foto: "flota-hatchback.png", ej: "Toyota Yaris o similar" },
  { tipo: "Sedán", foto: "flota-sedan.png", ej: "Toyota Corolla o similar" },
  { tipo: "SUV", foto: "flota-suv.png", ej: "Hyundai Tucson o similar" },
  { tipo: "Pickup", foto: "flota-pickup.png", ej: "Toyota Hilux o similar" },
];

const SERVICIOS = [
  { ruta: "/modelos/precio", foto: "tasacion.jpg", id: "regresor_precio", t: "Tasación de vehículos", d: "Conoce el valor de mercado de un auto usado según año, kilometraje y equipamiento." },
  { ruta: "/modelos/credito", foto: "credito.jpg", id: "clasificador_credito", t: "Crédito vehicular", d: "Revisa en minutos si un cliente es apto para financiar y qué factores pesan en la decisión." },
  { ruta: "/modelos/rotacion", foto: "inventario.jpg", id: "arbol_rotacion", t: "Rotación de inventario", d: "Anticipa qué autos se venderán en menos de 45 días y cuáles necesitan un descuento." },
  { ruta: "/modelos/intencion", foto: "ventas.jpg", id: "svm_intencion", t: "Intención de compra", d: "Prioriza a los prospectos con más probabilidad de comprar para que el equipo llame primero a ellos." },
];

function Servicio({ s }) {
  const { modelos } = useData();
  const m = modelos.modelos.find((x) => x.id === s.id);
  const main = m.metrica_principal;
  return (
    <Link to={s.ruta} className="svc">
      <Photo name={s.foto} alt="" className="svc-photo" />
      <div className="svc-body">
        <h3>{s.t}</h3>
        <p>{s.d}</p>
        <div className="svc-foot">
          <span><b>{m.test[main]}</b> {main.toUpperCase()} en test</span>
          <GapBadge estado={m.brecha.estado} />
        </div>
      </div>
    </Link>
  );
}

export default function Home() {
  const { resumen: r, modelos, catalogo } = useData();
  return (
    <div className="home">
      <section className="hero-photo">
        <Photo name="hero.jpg" alt="" className="hero-bg" />
        <div className="hero-shade" />
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <h1>Tu próximo auto, con precio justo y crédito claro</h1>
            <p>AutoPrime Perú reúne {nf(r.vehiculos)} vehículos en {r.sedes} sedes. Nuestros modelos de inteligencia artificial ayudan a tasar, aprobar créditos y atender a cada cliente con datos.</p>
            <div className="hero-actions">
              <Link className="btn primary" to="/modelos/credito">Evaluar un crédito</Link>
              <Link className="btn light" to="/fiabilidad">Ver qué tan confiables son</Link>
            </div>
          </div>
          <Tasador />
        </div>
      </section>

      <section className="statband">
        <div className="wrap">
          <dl>
            <div><dt>Vehículos en inventario</dt><dd>{nf(r.vehiculos)}</dd></div>
            <div><dt>Clientes registrados</dt><dd>{nf(r.clientes)}</dd></div>
            <div><dt>Precio medio de venta</dt><dd>US$ {nf(r.precio_medio_usd)}</dd></div>
            <div><dt>Mediana en stock</dt><dd>{r.dias_stock_mediana} días</dd></div>
          </dl>
        </div>
      </section>

      <section className="wrap block-section flota">
        <h2 className="center-title">Nuestra flota</h2>
        <p className="center-lead">Sedanes, SUV, hatchbacks y pickups en {r.sedes} sedes. Todos los vehículos pasan por inspección antes de salir a la venta.</p>
        <div className="flota-grid">
          {FLOTA.map((f) => (
            <Link to="/modelos/precio" key={f.tipo} className="flota-card">
              <Photo name={f.foto} alt={f.tipo} className="flota-photo" fallback={<CarArt tipo={f.tipo} />} />
              <h3>{f.tipo}</h3>
              <p>{f.ej}</p>
              <span className="muted-s">{nf(r.stock_por_segmento[f.tipo] || 0)} unidades en stock</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap block-section">
        <div className="section-head">
          <h2>Servicios para cada etapa de la venta</h2>
          <p>Cada servicio funciona con un modelo entrenado. Entra, prueba un caso y revisa su ficha técnica.</p>
        </div>
        <div className="svc-grid">{SERVICIOS.map((s) => <Servicio key={s.id} s={s} />)}</div>
      </section>

      <section className="wrap block-section">
        <div className="mosaic">
          <div className="mosaic-text">
            <h2>Así trabajamos en AutoPrime</h2>
            <p>Cada vehículo se evalúa con datos: su precio, su rotación y el perfil de quien lo compra. Conoce cómo lo hacemos.</p>
            <Link className="btn dark" to="/fiabilidad">Ver metodología</Link>
          </div>
          <Photo name="galeria1.jpg" alt="" className="m1" />
          <Photo name="galeria2.jpg" alt="" className="m2" />
          <Photo name="galeria3.jpg" alt="" className="m3" />
          <Photo name="galeria4.jpg" alt="" className="m4" />
        </div>
      </section>

      <section className="wrap block-section">
        <div className="team">
          <div className="team-intro">
            <h2>Herramientas para el equipo comercial</h2>
            <p>Para quienes deciden campañas y atención: segmentos de clientes y un asistente que explica los modelos.</p>
          </div>
          <Link to="/modelos/segmentos" className="team-row">
            <div><h3>Segmentación de clientes</h3><p>{modelos.modelos.find((m) => m.id === "kmeans_segmentos").objetivo}</p></div>
            <span className="go">Abrir</span>
          </Link>
          <Link to="/asistente" className="team-row">
            <div><h3>Asistente</h3><p>Pregunta por los errores, la fiabilidad o el uso de cada modelo.</p></div>
            <span className="go">Abrir</span>
          </Link>
          <Link to="/datos" className="team-row">
            <div><h3>Base de datos</h3><p>{nf(r.registros_totales)} registros ficticios en 4 tablas con los que se entrenó todo.</p></div>
            <span className="go">Abrir</span>
          </Link>
        </div>
      </section>

      <section className="reliab">
        <div className="wrap reliab-grid">
          <div>
            <h2>Medimos cada modelo con datos que nunca vio</h2>
            <p>Entrenamos con el 80% de los datos y evaluamos con el 20% restante. Si el error de test se parece al de entrenamiento, el modelo generaliza.</p>
            <Link className="btn primary" to="/fiabilidad">Ver fiabilidad completa</Link>
          </div>
          <table className="mini-table">
            <thead><tr><th>Modelo</th><th>Test</th><th>Estado</th></tr></thead>
            <tbody>
              {modelos.modelos.map((m) => (
                <tr key={m.id}><td>{m.nombre}</td><td>{m.metrica_principal.toUpperCase()} {m.test[m.metrica_principal]}</td><td><GapBadge estado={m.brecha.estado} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sedes">
        <Photo name="sedes.jpg" alt="" className="sedes-bg" />
        <div className="hero-shade" />
        <div className="wrap sedes-inner">
          <h2>{catalogo.sedes.length} sedes en Perú</h2>
          <ul>{catalogo.sedes.map((s) => <li key={s}>{s}</li>)}</ul>
        </div>
      </section>
    </div>
  );
}
