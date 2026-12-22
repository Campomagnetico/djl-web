// RADAR DE AVIONES: posiciones ADS-B cerca de Curacaví (Worker djl-aviones → adsb.lol)
(function () {
  const caja = document.getElementById("avionesMapa");
  if (!caja) return;
  const API = "https://djl-aviones.djmunozl.workers.dev/";
  const CENTRO = [-33.40, -71.13], RADIO_KM = 111;
  const CADA = 10000;                 // consulta cada 10 s mientras la página está a la vista
  const OLVIDAR = 60000;              // un avión que no aparece en 60 s se quita del mapa
  const PUNTOS_RUTA = 360;            // ~1 hora de ruta por avión

  const filas = document.getElementById("avionesFilas");
  const estado = document.getElementById("avionesEstado");
  const fHora = new Intl.DateTimeFormat("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const n0 = new Intl.NumberFormat("es-CL", { maximumFractionDigits: 0 });

  const rad = Math.PI / 180;
  function distanciaKm(a, b) {
    const dLat = (b[0] - a[0]) * rad, dLon = (b[1] - a[1]) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  const altitud = (a) => a.en_tierra ? "En tierra" : (a.altitud_ft == null ? "—" : n0.format(Math.round(a.altitud_ft * 0.3048 / 10) * 10) + " m");
  const velocidad = (a) => a.velocidad_kt == null ? "—" : n0.format(a.velocidad_kt * 1.852) + " km/h";
  const nombre = (a) => a.vuelo || a.matricula || a.hex.toUpperCase();

  function icono(rumbo, enTierra) {
    const color = enTierra ? "#A3A3A3" : "#F5F5F5";
    return L.divIcon({
      className: "avion-icono",
      iconSize: [26, 26], iconAnchor: [13, 13],
      html: `<svg viewBox="0 0 24 24" width="26" height="26" style="transform:rotate(${rumbo || 0}deg)"><path d="M12 2.5c.8 0 1.3.9 1.3 2v5.2l7.2 4.1v2l-7.2-2.2v4.6l2.2 1.6v1.7L12 20.6l-3.5.9v-1.7l2.2-1.6v-4.6l-7.2 2.2v-2l7.2-4.1V4.5c0-1.1.5-2 1.3-2z" fill="${color}" stroke="#101010" stroke-width="1"/></svg>`
    });
  }

  let mapa = null, capaRutas = null, capaAviones = null;
  const vistos = new Map();           // hex → { marca, ruta, puntos, visto }

  function iniciarMapa() {
    if (mapa || typeof L === "undefined") return !!mapa;
    caja.replaceChildren();
    mapa = L.map(caja, { scrollWheelZoom: false, maxZoom: 13 }).setView(CENTRO, 8);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 16,
      attribution: 'Mapa &copy; <a href="https://www.esri.com">Esri</a> · datos <a href="https://adsb.lol">adsb.lol</a>'
    }).addTo(mapa);
    L.circle(CENTRO, { radius: RADIO_KM * 1000, color: "#404040", weight: 1, dashArray: "4 6", fill: false, interactive: false }).addTo(mapa);
    L.circleMarker(CENTRO, { radius: 5, weight: 2, color: "#101010", fillColor: "#ff3b3b", fillOpacity: 1 })
      .bindTooltip("Curacaví", { direction: "right", offset: [6, 0], className: "aprs-etiqueta" }).addTo(mapa);
    capaRutas = L.layerGroup().addTo(mapa);
    capaAviones = L.layerGroup().addTo(mapa);
    return true;
  }

  function detalle(a, km) {
    const d = document.createElement("div");
    const b = document.createElement("b"); b.textContent = nombre(a);
    d.append(b, document.createElement("br"),
      [a.tipo, a.matricula].filter(Boolean).join(" · ") || "Sin datos del avión", document.createElement("br"),
      `${altitud(a)} · ${velocidad(a)} · a ${n0.format(km)} km`);
    return d;
  }

  function pintarMapa(lista, ahora) {
    if (!iniciarMapa()) return;
    for (const a of lista) {
      const pos = [a.lat, a.lon], km = distanciaKm(CENTRO, pos);
      let v = vistos.get(a.hex);
      if (!v) {
        v = { puntos: [pos] };
        v.ruta = L.polyline(v.puntos, { color: "#8FBBD5", weight: 2, opacity: .7, interactive: false }).addTo(capaRutas);
        v.marca = L.marker(pos, { icon: icono(a.rumbo, a.en_tierra), keyboard: false }).addTo(capaAviones);
        v.marca.bindTooltip(() => nombre(v.datos), { direction: "top", offset: [0, -12], className: "aprs-etiqueta" });
        vistos.set(a.hex, v);
      } else {
        const ult = v.puntos[v.puntos.length - 1];
        if (ult[0] !== pos[0] || ult[1] !== pos[1]) {
          v.puntos.push(pos);
          if (v.puntos.length > PUNTOS_RUTA) v.puntos.shift();
          v.ruta.setLatLngs(v.puntos);
        }
        v.marca.setLatLng(pos).setIcon(icono(a.rumbo, a.en_tierra));
      }
      v.datos = a; v.visto = ahora;
      v.marca.bindPopup(detalle(a, km));
    }
    for (const [hex, v] of vistos) {
      if (ahora - v.visto > OLVIDAR) { capaRutas.removeLayer(v.ruta); capaAviones.removeLayer(v.marca); vistos.delete(hex); }
    }
  }

  function pintarLista(lista) {
    if (!filas) return;
    filas.replaceChildren();
    if (!lista.length) {
      const tr = document.createElement("tr"), td = document.createElement("td");
      td.colSpan = 5; td.textContent = "No hay aviones en vuelo dentro de 110 km en este momento."; tr.append(td); filas.append(tr); return;
    }
    lista.map((a) => ({ a, km: distanciaKm(CENTRO, [a.lat, a.lon]) }))
      .sort((x, y) => x.km - y.km)
      .forEach(({ a, km }) => {
        const tr = document.createElement("tr");
        const td1 = document.createElement("td"), en = document.createElement("a");
        en.href = "https://globe.adsb.lol/?icao=" + encodeURIComponent(a.hex); en.target = "_blank"; en.rel = "noopener";
        en.textContent = nombre(a); td1.append(en); td1.className = "indicativo";
        const celdas = [a.tipo || "—", altitud(a), velocidad(a), n0.format(km) + " km"].map((t) => { const td = document.createElement("td"); td.textContent = t; return td; });
        tr.append(td1, ...celdas); filas.append(tr);
      });
  }

  function insignia(texto, clase) {
    document.querySelectorAll("[data-aviones-insignia]").forEach((x) => { x.textContent = texto; x.className = "insignia " + clase; });
  }

  let reloj = null;
  async function cargar() {
    try {
      const r = await fetch(API, { cache: "no-store" });
      const datos = await r.json();
      if (!r.ok || !Array.isArray(datos.aviones)) throw new Error(datos.error || r.status);
      const ahora = Date.now();
      const enVuelo = datos.aviones;
      pintarMapa(enVuelo, ahora);
      pintarLista(enVuelo.filter((a) => !a.en_tierra));
      insignia("EN VIVO", "vivo");
      const n = enVuelo.filter((a) => !a.en_tierra).length;
      if (estado) estado.textContent = `${n} ${n === 1 ? "avión" : "aviones"} en vuelo · actualizado ${fHora.format(new Date((datos.hora || ahora / 1000) * 1000))}`;
    } catch (e) {
      insignia("SIN DATOS", "preparacion");
      if (estado) estado.textContent = "Datos de aviones no disponibles por ahora";
      if (!mapa) caja.querySelector(".wspr-aviso")?.replaceChildren("Mapa no disponible por ahora.");
    }
  }

  function arrancar() { if (!reloj) { cargar(); reloj = setInterval(cargar, CADA); } }
  function detener() { clearInterval(reloj); reloj = null; }
  document.addEventListener("visibilitychange", () => (document.hidden ? detener() : arrancar()));
  arrancar();
})();
