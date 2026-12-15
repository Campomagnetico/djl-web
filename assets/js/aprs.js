// APRS DE CE3DJL (Worker djl-aprs, datos de aprs.fi)
// Se usa en la portada (resumen) y en la página APRS (tarjetas y mapa).
// Según las condiciones de aprs.fi, los datos se piden solo cuando alguien mira la página:
// al cargarla y al volver a la pestaña después de 5 minutos (no se refresca en segundo plano).
(function () {
  const API = "https://djl-aprs.djmunozl.workers.dev/";
  const TZ = "America/Santiago";

  // Cómo se presenta cada indicativo (el orden de la página es este)
  const ESTACIONES = {
    // etiqueta: hacia qué lado del punto va el nombre en el mapa (para que no se tapen)
    "CE3DJL-10": { rol: "Estación principal · iGate", lugar: "Curacaví (Miraflores)", color: "#32e6a1", etiqueta: "right" },
    "CE3DJL-15": { rol: "iGate LoRa", lugar: "Apoquindo, Las Condes", color: "#00d9ff", etiqueta: "right" },
    "CE3DJL-8":  { rol: "Repetidor", lugar: null, color: "#ffb347", etiqueta: "top" },
    "CE3DJL-9":  { rol: "Móvil", lugar: "Auto", color: "#ff5ca8", etiqueta: "left" }
  };
  const ORDEN = Object.keys(ESTACIONES);

  const resumen = document.getElementById("aprsResumen");
  const tarjetas = document.getElementById("aprsTarjetas");
  const cajaMapa = document.getElementById("aprsMapa");
  if (!resumen && !tarjetas) return;

  const fHora = new Intl.DateTimeFormat("es-CL", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const fFecha = new Intl.DateTimeFormat("es-CL", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

  function hace(seg) {
    if (!seg) return "sin datos";
    const min = Math.max(0, Math.round((Date.now() / 1000 - seg) / 60));
    if (min < 1) return "hace menos de 1 min";
    if (min < 60) return "hace " + min + " min";
    const h = Math.floor(min / 60);
    if (h < 24) return "hace " + h + " h " + (min % 60) + " min";
    const d = Math.floor(h / 24);
    return "hace " + d + (d === 1 ? " día " : " días ") + (h % 24) + " h";
  }
  // Verde: escuchado en la última hora · ámbar: en el día · gris: más antiguo o sin datos
  function frescura(seg) {
    if (!seg) return "viejo";
    const min = (Date.now() / 1000 - seg) / 60;
    return min <= 60 ? "vivo" : min <= 1440 ? "hoy" : "viejo";
  }
  function entrada(e) {
    if (!e || !e.entrada || !e.entrada.via) return "—";
    const r = e.entrada;
    let t = r.via === "internet" ? "Conexión directa a Internet" + (r.servidor ? " (servidor " + r.servidor + ")" : "")
                                 : "Por radio, iGate " + (r.igate || "—");
    if (r.repetidores && r.repetidores.length) t += " · vía " + r.repetidores.join(", ");
    return t;
  }
  function el(tag, clase, texto) {
    const x = document.createElement(tag);
    if (clase) x.className = clase;
    if (texto !== undefined && texto !== null) x.textContent = texto;
    return x;
  }
  function enlaceAprsFi(nombre, texto) {
    const a = el("a", "ir", texto || "Ver en aprs.fi ↗︎");
    a.href = "https://aprs.fi/info/a/" + encodeURIComponent(nombre);
    a.target = "_blank"; a.rel = "noopener";
    return a;
  }
  function aviso(caja, texto) {
    if (!caja) return;
    caja.replaceChildren(el("p", "aprs-aviso", texto));
  }

  // ---------- Portada: una fila por indicativo ----------
  function pintarResumen(lista) {
    if (!resumen) return;
    const ul = el("ul", "aprs-filas");
    for (const e of lista) {
      const cfg = ESTACIONES[e.nombre] || {};
      const li = el("li");
      li.style.setProperty("--c", cfg.color || "var(--cyan)");
      const punto = el("span", "aprs-punto " + frescura(e.ultima)); punto.setAttribute("aria-hidden", "true");
      const nombre = el("span", "aprs-nombre");
      nombre.append(el("b", null, e.nombre), el("small", null, cfg.rol + (cfg.lugar ? " · " + cfg.lugar : "")));
      const cuando = el("span", "aprs-cuando", e.encontrado ? hace(e.ultima) : "sin datos");
      li.append(punto, nombre, cuando);
      ul.appendChild(li);
    }
    resumen.replaceChildren(ul);
  }

  // ---------- Página APRS: tarjetas ----------
  function pintarTarjetas(lista) {
    if (!tarjetas) return;
    tarjetas.replaceChildren();
    for (const e of lista) {
      const cfg = ESTACIONES[e.nombre] || {};
      const art = el("article", "tarjeta aprs-estacion");
      art.style.setProperty("--c", cfg.color || "var(--cyan)");
      const cabeza = el("div", "tarjeta-cabeza");
      const titulo = el("h2", "h3"); titulo.append(el("span", "aprs-indicativo", e.nombre));
      const insignia = el("span", "insignia aprs-rol", cfg.rol || "APRS");
      cabeza.append(titulo, insignia);

      const estado = el("p", "aprs-escuchado");
      const punto = el("span", "aprs-punto " + frescura(e.ultima)); punto.setAttribute("aria-hidden", "true");
      estado.append(punto, e.encontrado ? "Escuchado " + hace(e.ultima) : "aprs.fi no tiene posición registrada");

      const dl = el("dl", "ficha aprs-datos");
      const fila = (dt, dd) => { if (dd === null || dd === undefined || dd === "") return; const d = el("div"); d.append(el("dt", null, dt), el("dd", null, dd)); dl.appendChild(d); };
      if (e.encontrado) {
        fila("Último reporte", e.ultima ? fFecha.format(new Date(e.ultima * 1000)) : null);
        fila("Lugar", cfg.lugar);
        fila("Entró a APRS-IS", entrada(e));
        fila("Estado", e.estado);
        if (e.velocidad) fila("Velocidad", Math.round(e.velocidad) + " km/h");
      }
      const pie = el("div", "qso-pie"); pie.append(el("span"), enlaceAprsFi(e.nombre));
      art.append(cabeza, estado, dl, pie);
      tarjetas.appendChild(art);
    }
  }

  // ---------- Página APRS: mapa con las posiciones ----------
  let mapa = null, capa = null;
  function pintarMapa(lista) {
    if (!cajaMapa || typeof L === "undefined") return;
    const conPos = lista.filter((e) => e.encontrado && e.lat != null && e.lng != null);
    if (!conPos.length) { cajaMapa.querySelector(".wspr-aviso")?.replaceChildren("Sin posiciones para mostrar."); return; }
    if (!mapa) {
      cajaMapa.replaceChildren();
      // Zoom máximo 12: las posiciones llegan aproximadas (~1 km) desde el Worker
      mapa = L.map(cajaMapa, { scrollWheelZoom: false, maxZoom: 12 });
      L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 16,
        attribution: 'Mapa &copy; <a href="https://www.esri.com">Esri</a> · datos <a href="https://aprs.fi">aprs.fi</a>'
      }).addTo(mapa);
      capa = L.layerGroup().addTo(mapa);
    }
    capa.clearLayers();
    const limites = [];
    for (const e of conPos) {
      const cfg = ESTACIONES[e.nombre] || {};
      const m = L.circleMarker([e.lat, e.lng], { radius: 8, weight: 2, color: "#071321", fillColor: cfg.color || "#00d9ff", fillOpacity: 1 });
      const p = document.createElement("div");
      p.append(el("b", null, e.nombre), document.createElement("br"), (cfg.rol || "") + " · " + hace(e.ultima));
      m.bindPopup(p);
      const lado = cfg.etiqueta || "right";
      const desplaza = { right: [8, 0], left: [-8, 0], top: [0, -8], bottom: [0, 8] }[lado];
      m.bindTooltip(e.nombre, { permanent: true, direction: lado, offset: desplaza, className: "aprs-etiqueta" });
      m.addTo(capa);
      limites.push([e.lat, e.lng]);
    }
    if (limites.length > 1) mapa.fitBounds(limites, { padding: [60, 60], maxZoom: 11 });
    else mapa.setView(limites[0], 11);
  }

  // ---------- cargar ----------
  let ultimaCarga = 0;
  async function cargar() {
    ultimaCarga = Date.now();
    const estado = document.getElementById("aprsEstado");
    try {
      const r = await fetch(API, { cache: "no-store" });
      const datos = await r.json();
      if (!r.ok || !datos.estaciones) throw new Error(datos.error || r.status);
      const lista = ORDEN.map((n) => datos.estaciones.find((e) => e.nombre === n) || { nombre: n, encontrado: false });
      pintarResumen(lista);
      pintarTarjetas(lista);
      pintarMapa(lista);
      document.querySelectorAll("[data-aprs-insignia]").forEach((x) => { x.textContent = "EN VIVO"; x.className = "insignia vivo"; });
      if (estado) estado.textContent = "Consultado a las " + fHora.format(new Date((datos.consultado || Date.now() / 1000) * 1000));
    } catch (e) {
      aviso(resumen, "Datos de aprs.fi no disponibles por ahora.");
      aviso(tarjetas, "Datos de aprs.fi no disponibles por ahora.");
      if (cajaMapa) cajaMapa.querySelector(".wspr-aviso")?.replaceChildren("Mapa no disponible por ahora.");
    }
  }
  cargar();
  // Al volver a mirar la página, si pasaron más de 5 minutos, se actualiza
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - ultimaCarga > 300000) cargar();
  });
})();
