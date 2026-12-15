// RELOJES DEL CLIMA: brújula de viento, presión, temperatura, humedad, curva de 24 h y lluvia.
// La lectura actual llega desde clima.js (evento "djl:clima"); mínimas, máximas, tendencia
// y curva salen del historial propio (Worker djl-historia, promedios por hora).
(function () {
  const caja = document.getElementById("relojesClima");
  if (!caja) return;
  const URL_HIST = "https://djl-historia.djmunozl.workers.dev/";
  const TZ = "America/Santiago";
  const svgNS = "http://www.w3.org/2000/svg";
  const ARCO = 270;               // los relojes abren hacia abajo
  let actual = null, hist = null;

  const num = (v, d) => v == null || isNaN(v) ? "—" : Number(v).toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: false });
  const kmh = (ms) => ms == null || ms === "" ? null : Math.round(ms * 36) / 10;
  const dia = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
  const PUNTOS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
  const cardinal = (g) => g == null || isNaN(g) ? "—" : PUNTOS[Math.round(((Number(g) % 360) + 360) % 360 / 22.5) % 16];
  const texto = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };

  // ---------- dibujo de un reloj (arco de 270°) ----------
  function punto(cx, cy, r, ang) { const a = (ang - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }
  function arco(cx, cy, r, a1, a2) {
    const [x1, y1] = punto(cx, cy, r, a1), [x2, y2] = punto(cx, cy, r, a2);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }
  function reloj(id, valor, min, max, dec) {
    const svg = document.getElementById(id);
    if (!svg) return;
    const n = svg.querySelector(".cifra .n");
    if (n) n.textContent = valor == null || isNaN(valor) ? "--" : num(valor, dec);
    const ini = -ARCO / 2, fin = ARCO / 2;
    svg.querySelector(".pista").setAttribute("d", arco(60, 58, 46, ini, fin));
    const v = svg.querySelector(".valor");
    if (valor == null || isNaN(valor)) { v.setAttribute("d", ""); return; }
    const f = Math.max(0.001, Math.min(1, (valor - min) / (max - min)));
    v.setAttribute("d", arco(60, 58, 46, ini, ini + ARCO * f));
  }

  // ---------- brújula ----------
  function brujula(grados) {
    const aguja = document.getElementById("rAguja");
    if (!aguja) return;
    if (grados == null || isNaN(grados)) { aguja.setAttribute("hidden", ""); return; }
    aguja.removeAttribute("hidden");
    // La aguja apunta hacia donde va el viento; su cola marca de dónde viene
    aguja.setAttribute("transform", `rotate(${(Number(grados) + 180) % 360} 60 60)`);
  }

  // ---------- curva de temperatura de 24 h ----------
  function curva(puntos) {
    const svg = document.getElementById("rCurva");
    if (!svg) return;
    const linea = svg.querySelector(".linea"), fin = svg.querySelector(".fin");
    const vacio = document.getElementById("rCurvaVacia");
    if (vacio) { vacio.hidden = puntos.length >= 2; if (hist) vacio.textContent = "Aún no hay lecturas de las últimas 24 horas."; }
    if (puntos.length < 2) { linea.setAttribute("d", ""); fin.setAttribute("r", 0); return; }
    const W = 300, H = 60, m = 4;
    const t0 = puntos[0].ms, t1 = puntos[puntos.length - 1].ms;
    const vs = puntos.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rango = hi - lo || 1;
    const x = (ms) => m + (W - 2 * m) * (ms - t0) / ((t1 - t0) || 1);
    const y = (v) => H - m - (H - 2 * m) * (v - lo) / rango;
    linea.setAttribute("d", puntos.map((p, i) => (i ? "L" : "M") + x(p.ms).toFixed(1) + " " + y(p.v).toFixed(1)).join(" "));
    const u = puntos[puntos.length - 1];
    fin.setAttribute("cx", x(u.ms).toFixed(1)); fin.setAttribute("cy", y(u.v).toFixed(1)); fin.setAttribute("r", 3);
    texto("rCurvaRango", "mín " + num(lo, 1) + "° · máx " + num(hi, 1) + "°");
  }

  // ---------- combinar lectura actual + historial ----------
  function pintar() {
    const d = actual || {};
    const temp = d.temp != null ? Number(d.temp) : null;
    const bar = d.bar != null ? Number(d.bar) : null;

    reloj("rTemp", temp, -5, 40, 1);
    reloj("rBar", bar, 970, 1050, 1);
    reloj("rHum", d.hum != null ? Number(d.hum) : null, 0, 100, 0);
    brujula(d.wdir);
    const v = kmh(d.wspd);
    texto("rVientoTxt", num(v, 1) + " km/h · " + cardinal(d.wdir));
    texto("rRafaga", "ráfaga " + num(kmh(d.wspdhi), 1) + " km/h");
    texto("rRocio", "punto de rocío " + num(d.dew, 1) + "°");

    if (!hist) return;
    const ahora = Date.now(), hoy = dia(ahora);
    const propios = hist.filter((p) => !p.d);   // solo historial propio (no promedios diarios antiguos)

    // Mínima y máxima de hoy
    const deHoy = propios.filter((p) => dia(p.ms) === hoy);
    const mins = deHoy.map((p) => p.temp_min ?? p.temp).filter((v) => v != null);
    const maxs = deHoy.map((p) => p.temp_max ?? p.temp).filter((v) => v != null);
    if (temp != null) { mins.push(temp); maxs.push(temp); }
    texto("rTempMinMax", mins.length ? "hoy mín " + num(Math.min(...mins), 1) + "° · máx " + num(Math.max(...maxs), 1) + "°" : "");

    // Tendencia de la presión en 3 horas
    const hace3 = ahora - 3 * 3600e3;
    let ref = null;
    for (const p of propios) if (p.bar != null && Math.abs(p.ms - hace3) < 5400e3 && (!ref || Math.abs(p.ms - hace3) < Math.abs(ref.ms - hace3))) ref = p;
    const tend = document.getElementById("rBarTend");
    if (tend) {
      if (bar != null && ref) {
        const dif = bar - ref.bar;
        tend.textContent = (Math.abs(dif) < 0.5 ? "● estable" : (dif > 0 ? "▲ +" : "▼ ") + num(dif, 1)) + " en 3 h";
        tend.dataset.sentido = Math.abs(dif) < 0.5 ? "estable" : dif > 0 ? "sube" : "baja";
      } else tend.textContent = "";
    }

    // Curva de las últimas 24 horas
    const pts = propios.filter((p) => p.temp != null && p.ms >= ahora - 24 * 3600e3).map((p) => ({ ms: p.ms, v: p.temp }));
    if (temp != null && d.epoch) pts.push({ ms: d.epoch * 1000, v: temp });
    pts.sort((a, b) => a.ms - b.ms);
    curva(pts);

    // Lluvia: el pluviómetro acumula por día; se toma el máximo de cada día
    const porDia = {};
    for (const p of propios) if (p.rain != null) { const k = dia(p.ms); porDia[k] = Math.max(porDia[k] ?? 0, Number(p.rain)); }
    if (d.rain != null) porDia[hoy] = Math.max(porDia[hoy] ?? 0, Number(d.rain));
    const semana = Object.keys(porDia).sort().slice(-7).reduce((a, k) => a + porDia[k], 0);
    texto("rLluviaHoy", num(porDia[hoy] ?? d.rain, 1));
    texto("rLluvia7", num(semana, 1) + " mm en los últimos 7 días");
  }

  document.addEventListener("djl:clima", (e) => { actual = e.detail; pintar(); });

  async function cargarHistorial() {
    try {
      const r = await fetch(URL_HIST + "?dias=7", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const datos = await r.json();
      hist = (datos.puntos || []).map((p) => ({ ...p, ms: p.t * 1000 })).sort((a, b) => a.ms - b.ms);
      pintar();
    } catch (e) {
      // sin historial: los relojes muestran solo la lectura actual
      if (!hist) texto("rCurvaVacia", "Historial no disponible por ahora.");
    }
  }
  pintar();
  cargarHistorial();
  setInterval(cargarHistorial, 600000);
})();
