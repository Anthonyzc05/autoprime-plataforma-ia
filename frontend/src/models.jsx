// Configuración de cada modelo: formulario, endpoint y cómo se muestra el resultado.
const SI_NO = [{ v: 0, l: "No" }, { v: 1, l: "Sí" }];
const COMB = ["Gasolina", "Diésel", "Híbrido", "GLP", "Eléctrico"];
const TRANS = ["Automática", "Mecánica"];

const vehiculoBase = [
  { name: "marca", label: "Marca", type: "marca" },
  { name: "modelo", label: "Modelo", type: "modelo" },
  { name: "anio", label: "Año", type: "number", min: 2008, max: 2026, step: 1 },
  { name: "km", label: "Kilometraje", type: "number", min: 0, max: 400000, step: 500, suffix: "km" },
];
const Big = ({ children, tone }) => <div className={`big ${tone || ""}`}>{children}</div>;
const Pct = (p) => `${(p * 100).toFixed(0)}%`;

export const MODELS = {
  precio: {
    id: "regresor_precio", ruta: "precio", endpoint: "/api/predict/precio", menu: "Valuador", icono: "US$",
    titulo: "Valuador de precios", lead: "Estima cuánto vale un auto usado según su año, kilometraje y características.",
    boton: "Estimar precio",
    fields: [...vehiculoBase,
      { name: "combustible", label: "Combustible", type: "select", options: COMB },
      { name: "transmision", label: "Transmisión", type: "select", options: TRANS },
      { name: "traccion", label: "Tracción", type: "select", options: ["4x2", "4x4"] },
      { name: "color", label: "Color", type: "select", options: ["Blanco", "Negro", "Gris", "Plata", "Rojo", "Azul"] },
      { name: "propietarios", label: "Propietarios anteriores", type: "number", min: 1, max: 6, step: 1 }],
    defaults: { marca: "Toyota", modelo: "Corolla", anio: 2021, km: 38000, combustible: "Gasolina", transmision: "Automática", traccion: "4x2", color: "Blanco", propietarios: 1 },
    result: (r) => (<>
      <Big>US$ {r.precio_estimado_usd.toLocaleString("es-PE")}</Big>
      <p className="res-sub">Rango probable: US$ {r.rango_usd[0].toLocaleString("es-PE")} – {r.rango_usd[1].toLocaleString("es-PE")}</p>
      <p className="hint">{r.nota}</p></>),
  },
  credito: {
    id: "clasificador_credito", ruta: "credito", endpoint: "/api/predict/credito", menu: "Crédito", icono: "✓",
    titulo: "Evaluador de crédito", lead: "Indica si un cliente es apto o no apto para financiar su vehículo y explica por qué.",
    boton: "Evaluar cliente",
    fields: [
      { name: "edad", label: "Edad", type: "number", min: 18, max: 80, step: 1 },
      { name: "tipo_empleo", label: "Tipo de empleo", type: "select", options: ["Dependiente", "Independiente", "Empresario", "Jubilado"] },
      { name: "ingreso_mensual", label: "Ingreso mensual", type: "number", min: 1, step: 50, suffix: "US$" },
      { name: "antiguedad_laboral_anios", label: "Antigüedad laboral", type: "number", min: 0, max: 60, step: 0.5, suffix: "años" },
      { name: "deuda_mensual", label: "Deuda mensual actual", type: "number", min: 0, step: 50, suffix: "US$" },
      { name: "score_crediticio", label: "Score crediticio (300–850)", type: "number", min: 300, max: 850, step: 1 },
      { name: "moras_ultimos_2_anios", label: "Moras en 2 años", type: "number", min: 0, max: 20, step: 1 },
      { name: "precio_vehiculo", label: "Precio del vehículo", type: "number", min: 3001, step: 500, suffix: "US$" },
      { name: "cuota_inicial_pct", label: "Cuota inicial", type: "number", min: 0, max: 90, step: 1, suffix: "%" },
      { name: "plazo_meses", label: "Plazo", type: "select", options: [24, 36, 48, 60, 72] }],
    defaults: { edad: 35, tipo_empleo: "Dependiente", ingreso_mensual: 2800, antiguedad_laboral_anios: 5, deuda_mensual: 250, score_crediticio: 690, moras_ultimos_2_anios: 0, precio_vehiculo: 22000, cuota_inicial_pct: 20, plazo_meses: 48 },
    result: (r) => (<>
      <Big tone={r.apto ? "good" : "bad"}>{r.apto ? "APTO" : "NO APTO"}</Big>
      <div className="meter" role="img" aria-label={`Probabilidad de ser apto ${Pct(r.probabilidad_apto)}, umbral ${Pct(r.umbral)}`}>
        <span className="meter-fill" style={{ width: Pct(r.probabilidad_apto) }} />
        <span className="meter-mark" style={{ left: Pct(r.umbral) }} />
      </div>
      <p className="res-sub">Probabilidad de ser apto: <b>{Pct(r.probabilidad_apto)}</b> (se aprueba desde {Pct(r.umbral)})</p>
      <p className="res-sub">Cuota estimada: <b>US$ {r.cuota_estimada_usd.toLocaleString("es-PE")}</b> · Cuota + deudas = <b>{(r.ratio_cuota_ingreso * 100).toFixed(0)}%</b> del ingreso</p>
      <ul className="reasons">{r.factores.map((f) => <li key={f}>{f}</li>)}</ul></>),
  },
  rotacion: {
    id: "arbol_rotacion", ruta: "rotacion", endpoint: "/api/predict/rotacion", menu: "Rotación", icono: "⇄",
    titulo: "Rotación de inventario", lead: "Predice si un vehículo se venderá en menos de 45 días para decidir descuentos.",
    boton: "Predecir rotación",
    fields: [...vehiculoBase,
      { name: "precio_usd", label: "Precio de lista", type: "number", min: 2001, step: 100, suffix: "US$" },
      { name: "descuento_pct", label: "Descuento aplicado", type: "number", min: -10, max: 40, step: 0.5, suffix: "%" },
      { name: "propietarios", label: "Propietarios anteriores", type: "number", min: 1, max: 6, step: 1 },
      { name: "combustible", label: "Combustible", type: "select", options: COMB },
      { name: "transmision", label: "Transmisión", type: "select", options: TRANS },
      { name: "sede", label: "Sede", type: "sede" }],
    defaults: { marca: "Hyundai", modelo: "Tucson", anio: 2022, km: 25000, precio_usd: 24500, descuento_pct: 3, propietarios: 1, combustible: "Gasolina", transmision: "Automática", sede: "Lima Centro" },
    result: (r) => (<>
      <Big tone={r.rotacion_rapida ? "good" : "warn"}>{r.rotacion_rapida ? "Rotación rápida" : "Rotación lenta"}</Big>
      <p className="res-sub">Probabilidad de venderse en ≤ 45 días: <b>{Pct(r.probabilidad_rapida)}</b></p>
      <p className="hint">{r.consejo}</p></>),
  },
  intencion: {
    id: "svm_intencion", ruta: "intencion", endpoint: "/api/predict/intencion", menu: "Intención", icono: "◎",
    titulo: "Intención de compra", lead: "Ordena a los prospectos según su probabilidad de comprar para saber a quién llamar primero.",
    boton: "Calcular prioridad",
    fields: [
      { name: "edad", label: "Edad", type: "number", min: 18, max: 80, step: 1 },
      { name: "ingreso_mensual", label: "Ingreso mensual", type: "number", min: 1, step: 50, suffix: "US$" },
      { name: "visitas_web", label: "Visitas a la web", type: "number", min: 0, max: 200, step: 1 },
      { name: "test_drives", label: "Pruebas de manejo", type: "number", min: 0, max: 20, step: 1 },
      { name: "cotizaciones", label: "Cotizaciones pedidas", type: "number", min: 0, max: 30, step: 1 },
      { name: "dias_desde_primer_contacto", label: "Días desde el primer contacto", type: "number", min: 0, max: 365, step: 1 },
      { name: "canal", label: "Canal de origen", type: "select", options: ["Web", "Redes sociales", "Referido", "Showroom", "Llamada"] },
      { name: "tiene_vehiculo_actual", label: "¿Tiene vehículo actual?", type: "select", options: SI_NO },
      { name: "presupuesto_usd", label: "Presupuesto", type: "number", min: 1, step: 500, suffix: "US$" }],
    defaults: { edad: 33, ingreso_mensual: 3200, visitas_web: 7, test_drives: 1, cotizaciones: 2, dias_desde_primer_contacto: 10, canal: "Showroom", tiene_vehiculo_actual: 1, presupuesto_usd: 26000 },
    result: (r) => (<>
      <Big tone={r.prioridad === "Alta" ? "good" : r.prioridad === "Media" ? "warn" : "bad"}>Prioridad {r.prioridad.toLowerCase()}</Big>
      <p className="res-sub">Probabilidad de compra: <b>{Pct(r.probabilidad_compra)}</b></p>
      <p className="hint">{r.accion}</p></>),
  },
  segmentos: {
    id: "kmeans_segmentos", ruta: "segmentos", endpoint: "/api/predict/segmento", menu: "Segmentos", icono: "K",
    titulo: "Segmentación de clientes", lead: "Ubica a un cliente en su grupo de comportamiento y recibe la acción comercial recomendada.",
    boton: "Ubicar segmento",
    fields: [
      { name: "edad", label: "Edad", type: "number", min: 18, max: 90, step: 1 },
      { name: "compras_totales", label: "Compras totales", type: "number", min: 0, max: 50, step: 1 },
      { name: "gasto_total_usd", label: "Gasto total", type: "number", min: 0, step: 500, suffix: "US$" },
      { name: "meses_desde_ultima_compra", label: "Meses desde la última compra", type: "number", min: 0, max: 300, step: 1 },
      { name: "visitas_taller_anio", label: "Visitas al taller por año", type: "number", min: 0, max: 60, step: 1 },
      { name: "gasto_taller_usd", label: "Gasto anual en taller", type: "number", min: 0, step: 50, suffix: "US$" },
      { name: "antiguedad_cliente_anios", label: "Antigüedad como cliente", type: "number", min: 0, max: 60, step: 0.5, suffix: "años" }],
    defaults: { edad: 45, compras_totales: 3, gasto_total_usd: 45000, meses_desde_ultima_compra: 8, visitas_taller_anio: 6, gasto_taller_usd: 1300, antiguedad_cliente_anios: 6 },
    result: (r) => (<>
      <Big>{r.segmento}</Big>
      <p className="res-sub">Representa al <b>{r.porcentaje_clientes.toFixed(0)}%</b> de los clientes.</p>
      <p className="hint">Acción recomendada: {r.accion}</p></>),
  },
};
export const ORDER = ["precio", "credito", "rotacion", "intencion", "segmentos"];
