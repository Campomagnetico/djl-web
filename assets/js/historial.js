// HISTORIAL DEL CLIMA (Worker djl-historia: una lectura cada 10 minutos en Cloudflare D1)
(function () {
  const URL_HIST = "https://djl-historia.djmunozl.workers.dev/";
  const TZ = "America/Santiago";
  const C1 = "#14a3c2", C2 = "#d4842f";   // validados para fondo oscuro (separables con daltonismo)
  const caja = document.getElementById("histGrafico");
  if (!caja) return;

  const kmh = (v) => (v == null ? null : Math.round(v * 36) / 10);
  const VARS = {
    temp:   { unidad: "°C",  dec: 1, series: [{ k: "temp", n: "Promedio por hora", c: C1 }], franja: ["temp_min", "temp_max"] },
    hum:    { unidad: "%",   dec: 0, series: [{ k: "hum", n: "Humedad", c: C1 }], max: 100 },
    bar:    { unidad: "hPa", dec: 1, series: [{ k: "bar", n: "Presión", c: C1 }] },
    viento: { unidad: "km/h", dec: 1, desde0: true, series: [
              { k: "wspd", n: "Promedio", c: C1, f: kmh }, { k: "wspdhi", n: "Ráfaga máxima", c: C2, f: kmh }] },
    lluvia: { unidad: "mm",  dec: 1, desde0: true, barras: true }
  };
  const estado = { dias: 7, v: "temp" };
  const memo = {};
  let ultimo = null; // { datos, puntos } del último dibujo, para el hover

  // ---------- fechas en hora de Chile ----------
  const fmt = (opc) => new Intl.DateTimeFormat("es-CL", { timeZone: TZ, ...opc });
  const fDia = fmt({ weekday: "short", day: "numeric" });
  const fFecha = fmt({ weekday: "short", day: "numeric", month: "short" });
  const fHora = fmt({ hour: "2-digit", minute: "2-digit", hour12: false });
  const claveDia = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
  function desfase(ms) {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(ms).map((x) => [x.type, x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  }
  function medianoche(clave) { const g = Date.parse(clave + "T00:00:00Z"); return g - desfase(g); }

  // ---------- utilidades ----------
  const svgNS = "http://www.w3.org/2000/svg";
  function el(tag, attrs, padre) {
    const e = document.createElementNS(svgNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v);
    if (padre) padre.appendChild(e);
    return e;
  }
  function pasoBonito(rango, n) {
    const bruto = rango / n, mag = Math.pow(10, Math.floor(Math.log10(bruto))), r = bruto / mag;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
  }
  const num = (v, d) => v == null ? "—" : Number(v).toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
  function aviso(texto) {
    caja.replaceChildren();
    const s = document.createElement("span"); s.className = "historial-aviso"; s.textContent = texto;
    caja.appendChild(s);
  }

  // ---------- preparar datos ----------
  function preparar(datos) {
    const cfg = VARS[estado.v];
    const pts = (datos.puntos || []).map((p) => ({ ...p, ms: p.t * 1000 }));
    if (cfg.barras) {
      const dias = {};
      for (const p of pts) { const k = claveDia(p.ms); dias[k] = Math.max(dias[k] ?? 0, p.rain ?? 0); }
      return Object.keys(dias).sort().map((k) => ({ clave: k, ms: medianoche(k), lluvia: Math.round(dias[k] * 10) / 10 }));
    }
    return pts.map((p) => {
      const o = { ms: p.ms, d: p.d === 1 };
      for (const s of cfg.series) o[s.k] = s.f ? s.f(p[s.k]) : p[s.k];
      if (cfg.franja) { o.min = p[cfg.franja[0]]; o.max = p[cfg.franja[1]]; }
      return o;
    });
  }

  // ---------- dibujar ----------
  function dibujar(datos) {
    const cfg = VARS[estado.v];
    const puntos = preparar(datos);
    resumen(datos, puntos);
    leyenda();
    tabla(puntos);
    nota(datos);
    if (!puntos.length) { ultimo = null; return aviso("Aún no hay lecturas guardadas. El historial se llena con una lectura cada 10 minutos."); }

    const W = caja.clientWidth, H = caja.clientHeight;
    const m = { l: 46, r: 12, t: 12, b: 28 };
    const ahora = Date.now(), x0 = ahora - estado.dias * 86400000;
    const X = (ms) => m.l + (ms - x0) / (ahora - x0) * (W - m.l - m.r);

    // eje Y
    const vals = [];
    for (const p of puntos) {
      if (cfg.barras) vals.push(p.lluvia);
      else { for (const s of cfg.series) if (p[s.k] != null) vals.push(p[s.k]); if (cfg.franja && p.min != null) vals.push(p.min, p.max); }
    }
    let lo = Math.min(...vals.filter((v) => v != null)), hi = Math.max(...vals.filter((v) => v != null));
    if (cfg.desde0) lo = 0;
    if (hi - lo < 1) { hi += 0.5; lo = cfg.desde0 ? 0 : lo - 0.5; }
    const paso = pasoBonito(hi - lo, 4);
    lo = Math.floor(lo / paso) * paso; hi = Math.ceil(hi / paso) * paso;
    if (cfg.max != null) hi = Math.min(hi, cfg.max);
    const Y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);

    caja.replaceChildren();
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Gráfico del historial" }, caja);
    const eje = el("g", { class: "hist-eje" }, svg);
    for (let v = lo; v <= hi + paso / 2; v += paso) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, eje);
      const t = el("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end" }, eje);
      t.textContent = num(v, paso < 1 ? 1 : 0);
    }
    // eje X: un rótulo por día (o cada 2 / 5 días)
    const pxDia = (W - m.l - m.r) / estado.dias;
    const cada = [1, 2, 5, 7, 10].find((n) => n * pxDia >= 52) || 10;   // rótulos sin amontonarse
    let k = claveDia(x0), i = 0;
    for (let ms = medianoche(k); ms <= ahora; i++) {
      if (ms >= x0 && i % cada === 0) {
        const t = el("text", { x: X(ms) + 3, y: H - 8 }, eje);
        t.textContent = fDia.format(ms);
        el("line", { x1: X(ms), x2: X(ms), y1: m.t, y2: H - m.b }, eje);
      }
      ms = medianoche(claveDia(ms + 36 * 3600000)); // día siguiente (tolera cambio de hora)
    }

    const pasoMs = (datos.paso_segundos || 3600) * 1000;
    if (cfg.barras) {
      const ancho = Math.max(3, (X(x0 + 86400000) - X(x0)) * 0.6);
      for (const p of puntos) {
        const xc = X(p.ms + 43200000);
        if (p.lluvia > 0) {
          const y = Y(p.lluvia), h = Y(0) - y;
          el("path", { d: `M${xc - ancho / 2},${Y(0)} V${y + Math.min(4, h)} Q${xc - ancho / 2},${y} ${xc - ancho / 2 + Math.min(4, h)},${y} H${xc + ancho / 2 - Math.min(4, h)} Q${xc + ancho / 2},${y} ${xc + ancho / 2},${y + Math.min(4, h)} V${Y(0)} Z`, fill: C1 }, svg);
        }
        p.x = xc;
      }
      el("line", { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), stroke: "rgba(255,255,255,.25)" }, svg);
    } else {
      // tramos continuos: se corta la línea si faltan lecturas
      const tramos = [];
      let actual = [];
      for (const p of puntos) {
        const prev = actual[actual.length - 1];
        const limite = prev && (prev.d || p.d) ? 1.6 * 86400000 : pasoMs * 2.5;
        if (prev && p.ms - prev.ms > limite) { tramos.push(actual); actual = []; }
        actual.push(p);
      }
      if (actual.length) tramos.push(actual);
      for (const tr of tramos) {
        if (cfg.franja) {
          let run = [];
          const cerrar = () => {
            if (run.length > 1) {
              const arriba = run.map((p) => `${X(p.ms)},${Y(p.max)}`), abajo = run.slice().reverse().map((p) => `${X(p.ms)},${Y(p.min)}`);
              el("polygon", { points: arriba.concat(abajo).join(" "), fill: C1, "fill-opacity": .18 }, svg);
            }
            run = [];
          };
          for (const p of tr) { if (p.min != null && p.max != null) run.push(p); else cerrar(); }
          cerrar();
        }
        for (const s of cfg.series.slice().reverse()) {
          const v = tr.filter((p) => p[s.k] != null);
          if (v.length > 1) el("path", { d: "M" + v.map((p) => `${X(p.ms)},${Y(p[s.k])}`).join(" L"), fill: "none", stroke: s.c, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
          else if (v.length === 1) el("circle", { cx: X(v[0].ms), cy: Y(v[0][s.k]), r: 4, fill: s.c, stroke: "var(--panel)", "stroke-width": 2 }, svg);
          for (const p of v) if (p.d) el("circle", { cx: X(p.ms), cy: Y(p[s.k]), r: 3.5, fill: s.c, stroke: "var(--panel)", "stroke-width": 1.5 }, svg);
        }
      }
      for (const p of puntos) p.x = X(p.ms);
    }

    // capa de hover: línea vertical + puntos + tarjeta
    const guia = el("line", { y1: m.t, y2: H - m.b, stroke: "rgba(255,255,255,.35)", "stroke-width": 1, visibility: "hidden" }, svg);
    const marcas = (cfg.barras ? [] : cfg.series).map((s) => el("circle", { r: 4.5, fill: s.c, stroke: "var(--panel)", "stroke-width": 2, visibility: "hidden" }, svg));
    const tip = document.createElement("div"); tip.className = "hist-tip"; tip.hidden = true; caja.appendChild(tip);
    ultimo = { puntos, cfg, guia, marcas, tip, Y, W, m };
  }

  function mostrarPunto(idx) {
    if (!ultimo) return;
    const { puntos, cfg, guia, marcas, tip, Y, W } = ultimo;
    const p = puntos[Math.max(0, Math.min(puntos.length - 1, idx))];
    ultimo.idx = puntos.indexOf(p);
    guia.setAttribute("x1", p.x); guia.setAttribute("x2", p.x); guia.setAttribute("visibility", "visible");
    tip.replaceChildren();
    if (cfg.barras) {
      const b = document.createElement("b"); b.textContent = num(p.lluvia, 1) + " mm"; tip.appendChild(b);
      tip.appendChild(document.createTextNode("Lluvia del " + fFecha.format(p.ms)));
    } else {
      const principal = cfg.series[0];
      const b = document.createElement("b"); b.textContent = num(p[principal.k], cfg.dec) + " " + cfg.unidad; tip.appendChild(b);
      tip.appendChild(document.createTextNode(p.d ? fFecha.format(p.ms) + " · promedio del día (Weathercloud)" : fFecha.format(p.ms) + " · " + fHora.format(p.ms)));
      cfg.series.forEach((s, i) => {
        if (p[s.k] != null) { marcas[i].setAttribute("cx", p.x); marcas[i].setAttribute("cy", Y(p[s.k])); marcas[i].setAttribute("visibility", "visible"); }
        if (cfg.series.length > 1 || (cfg.franja && !p.d)) {
          const f = document.createElement("div"); f.className = "fila";
          const ic = document.createElement("i"); ic.style.setProperty("--c", s.c);
          const nombre = p.d && s.k === "wspd" ? "Promedio del día" : s.n;
          f.append(ic, document.createTextNode(nombre + ": " + num(p[s.k], cfg.dec) + " " + cfg.unidad));
          tip.appendChild(f);
        }
      });
      if (cfg.franja && p.min != null) {
        const f = document.createElement("div"); f.className = "fila";
        f.textContent = "Mín " + num(p.min, 1) + " · Máx " + num(p.max, 1) + " °C";
        tip.appendChild(f);
      }
    }
    tip.hidden = false;
    const ancho = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(p.x + 12, 0), W - ancho - 4) + (p.x + 12 + ancho > W ? 0 : 0) + "px";
    if (p.x + 12 + ancho > W) tip.style.left = Math.max(0, p.x - ancho - 12) + "px";
    tip.style.top = "8px";
  }
  function ocultar() {
    if (!ultimo) return;
    ultimo.guia.setAttribute("visibility", "hidden");
    ultimo.marcas.forEach((c) => c.setAttribute("visibility", "hidden"));
    ultimo.tip.hidden = true;
  }
  caja.tabIndex = 0;
  caja.addEventListener("pointermove", (e) => {
    if (!ultimo) return;
    const x = e.clientX - caja.getBoundingClientRect().left;
    let mejor = 0, dist = Infinity;
    ultimo.puntos.forEach((p, i) => { const d = Math.abs(p.x - x); if (d < dist) { dist = d; mejor = i; } });
    mostrarPunto(mejor);
  });
  caja.addEventListener("pointerleave", ocultar);
  caja.addEventListener("blur", ocultar);
  caja.addEventListener("keydown", (e) => {
    if (!ultimo || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    const i = ultimo.idx ?? ultimo.puntos.length;
    mostrarPunto(i + (e.key === "ArrowRight" ? 1 : -1));
  });

  // ---------- textos ----------
  function linea(contenedor, etiqueta, valor) {
    const s = document.createElement("span"); s.textContent = etiqueta;
    const b = document.createElement("strong"); b.textContent = valor; s.appendChild(b);
    contenedor.appendChild(s);
  }
  function resumen(datos, puntos) {
    const c = document.getElementById("histResumen"); c.replaceChildren();
    const cfg = VARS[estado.v], pts = datos.puntos || [];
    if (!pts.length) return;
    const ext = (k, f = (v) => v) => { const v = pts.map((p) => f(p[k])).filter((x) => x != null); return v.length ? { max: Math.max(...v), min: Math.min(...v), prom: v.reduce((a, b) => a + b, 0) / v.length } : null; };
    if (estado.v === "temp") {
      const altos = pts.map((p) => p.temp_max ?? p.temp).filter((x) => x != null), bajos = pts.map((p) => p.temp_min ?? p.temp).filter((x) => x != null), pr = ext("temp");
      linea(c, "Más alta", num(Math.max(...altos), 1) + " °C"); linea(c, "Más baja", num(Math.min(...bajos), 1) + " °C"); linea(c, "Promedio", num(pr.prom, 1) + " °C");
    } else if (estado.v === "viento") {
      const r = ext("wspdhi", kmh), pr = ext("wspd", kmh);
      linea(c, "Ráfaga máxima", num(r.max, 1) + " km/h"); linea(c, "Promedio", num(pr.prom, 1) + " km/h");
    } else if (estado.v === "lluvia") {
      const total = puntos.reduce((a, p) => a + p.lluvia, 0), conLluvia = puntos.filter((p) => p.lluvia > 0).length;
      linea(c, "Total del período", num(total, 1) + " mm"); linea(c, "Días con lluvia", String(conLluvia));
    } else {
      const k = cfg.series[0].k, e = ext(k);
      linea(c, "Máxima", num(e.max, cfg.dec) + " " + cfg.unidad); linea(c, "Mínima", num(e.min, cfg.dec) + " " + cfg.unidad); linea(c, "Promedio", num(e.prom, cfg.dec) + " " + cfg.unidad);
    }
  }
  function leyenda() {
    const c = document.getElementById("histLeyenda"); c.replaceChildren();
    const cfg = VARS[estado.v];
    const item = (color, texto, clase) => {
      const s = document.createElement("span"); const i = document.createElement("i");
      i.style.setProperty("--c", color); if (clase) i.className = clase;
      s.append(i, document.createTextNode(texto)); c.appendChild(s);
    };
    if (cfg.barras) return item(C1, "Lluvia acumulada en el día (mm)", "barra");
    if (cfg.series.length > 1 || cfg.franja) cfg.series.forEach((s) => item(s.c, s.n));
    if (cfg.franja) item(C1, "Rango mínima – máxima", "franja");
    if ((memo[estado.dias]?.datos.puntos || []).some((p) => p.d)) item(C1, "Promedio diario (reportes de Weathercloud)", "punto");
  }
  function nota(datos) {
    const c = document.getElementById("histNota");
    const pts = datos.puntos || [];
    if (!pts.length) { c.textContent = ""; return; }
    const propios = pts.filter((p) => !p.d), diarios = pts.filter((p) => p.d);
    let t = "";
    if (diarios.length) t += "Hasta el " + fFecha.format(diarios[diarios.length - 1].t * 1000) + ": promedios diarios de los reportes de Weathercloud. ";
    if (propios.length) t += "Desde el " + fFecha.format(propios[0].t * 1000) + " a las " + fHora.format(propios[0].t * 1000) +
      ": historial propio, promedios cada " + ((datos.paso_segundos || 3600) / 3600) + " h. ";
    t += "Hora de Chile.";
    c.textContent = t;
  }
  function tabla(puntos) {
    const t = document.getElementById("histTabla"); t.replaceChildren();
    const cfg = VARS[estado.v];
    const cab = cfg.barras ? ["Día", "Lluvia (mm)"] :
      ["Fecha y hora"].concat(cfg.series.map((s) => s.n + " (" + cfg.unidad + ")"), cfg.franja ? ["Mín (°C)", "Máx (°C)"] : []);
    const th = document.createElement("thead"), tr = document.createElement("tr");
    for (const h of cab) { const c = document.createElement("th"); c.textContent = h.toUpperCase(); tr.appendChild(c); }
    th.appendChild(tr); t.appendChild(th);
    const tb = document.createElement("tbody");
    for (const p of puntos.slice().reverse()) {
      const r = document.createElement("tr");
      const celdas = cfg.barras ? [fFecha.format(p.ms), num(p.lluvia, 1)] :
        [p.d ? fFecha.format(p.ms) + " (promedio del día)" : fFecha.format(p.ms) + " " + fHora.format(p.ms)].concat(cfg.series.map((s) => num(p[s.k], cfg.dec)), cfg.franja ? [num(p.min, 1), num(p.max, 1)] : []);
      for (const v of celdas) { const td = document.createElement("td"); td.textContent = v; r.appendChild(td); }
      tb.appendChild(r);
    }
    t.appendChild(tb);
  }

  // ---------- cargar ----------
  async function cargar() {
    const dias = estado.dias;
    if (memo[dias] && Date.now() - memo[dias].en < 600000) return dibujar(memo[dias].datos);
    caja.classList.add("cargando");
    const control = new AbortController();
    const espera = setTimeout(() => control.abort(), 12000);
    try {
      const res = await fetch(URL_HIST + "?dias=" + dias, { signal: control.signal });
      if (!res.ok) throw new Error(res.status);
      const datos = await res.json();
      memo[dias] = { en: Date.now(), datos };
      if (dias === estado.dias) dibujar(datos);
    } catch (e) {
      if (!memo[dias]) aviso("No se pudo cargar el historial en este momento.");
    } finally {
      clearTimeout(espera);
      caja.classList.remove("cargando");
    }
  }

  document.querySelectorAll("#historial [data-dias]").forEach((b) => b.addEventListener("click", () => {
    estado.dias = Number(b.dataset.dias);
    document.querySelectorAll("#historial [data-dias]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    cargar();
  }));
  document.querySelectorAll("#historial [data-var]").forEach((b) => b.addEventListener("click", () => {
    estado.v = b.dataset.var;
    document.querySelectorAll("#historial [data-var]").forEach((x) => x.setAttribute("aria-pressed", x === b));
    if (memo[estado.dias]) dibujar(memo[estado.dias].datos); else cargar();
  }));
  let espera = null;
  new ResizeObserver(() => { clearTimeout(espera); espera = setTimeout(() => { if (memo[estado.dias]) dibujar(memo[estado.dias].datos); }, 150); }).observe(caja);

  // Se carga cuando el historial está por verse, y se refresca cada 10 minutos
  let iniciado = false;
  const iniciar = () => { if (iniciado) return; iniciado = true; cargar(); setInterval(() => { delete memo[estado.dias]; cargar(); }, 600000); };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((ent, obs) => { if (ent.some((x) => x.isIntersecting)) { obs.disconnect(); iniciar(); } }, { rootMargin: "300px" }).observe(caja);
  } else iniciar();
})();
