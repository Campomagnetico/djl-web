// PROPAGACIÓN WSPR EN VIVO (datos públicos de wspr.live, sin clave)
(function () {
  const INDICATIVO = "CE3DJL";
  const CASA = [-33.40, -71.14];            // Curacaví, si la base no trae la ubicación
  const CADA_MINUTOS = 10;
  const BANDAS = {                           // MHz → [nombre, color]
    "-1": ["LF", "#a0522d"], 0: ["MF", "#d98880"], 1: ["160m", "#ff7f7f"], 3: ["80m", "#ffa500"],
    5: ["60m", "#ffd84d"], 7: ["40m", "#f2f20d"], 10: ["30m", "#b0ff4d"], 14: ["20m", "#26e026"],
    18: ["17m", "#45c48a"], 21: ["15m", "#20b2aa"], 24: ["12m", "#ff7a1a"], 28: ["10m", "#9d8cff"],
    50: ["6m", "#ff5ca8"], 144: ["2m", "#ff8cf0"]
  };
  const banda = (b) => BANDAS[b] || [b + " MHz", "#cccccc"];

  const caja = document.getElementById("wsprMapa");
  if (!caja) return;
  let mapa = null, capa = null;

  function crearMapa() {
    if (mapa || typeof L === "undefined") return !!mapa;
    caja.replaceChildren();
    mapa = L.map(caja, { worldCopyJump: true, minZoom: 1, maxZoom: 8, scrollWheelZoom: false })
      .setView([10, -75], 2);
    // Mapa base oscuro de Esri: no requiere clave
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 16,
      attribution: 'Mapa &copy; <a href="https://www.esri.com">Esri</a> · datos <a href="https://wspr.live">wspr.live</a>'
    }).addTo(mapa);
    capa = L.layerGroup().addTo(mapa);
    return true;
  }

  // Línea de círculo máximo (la ruta real de la señal), sin saltos en la línea de cambio de fecha
  function ruta(a, b, pasos = 48) {
    const r = Math.PI / 180, aLat = a[0] * r, aLon = a[1] * r, bLat = b[0] * r, bLon = b[1] * r;
    const d = 2 * Math.asin(Math.sqrt(Math.sin((bLat - aLat) / 2) ** 2 + Math.cos(aLat) * Math.cos(bLat) * Math.sin((bLon - aLon) / 2) ** 2));
    if (d === 0) return [a, b];
    const puntos = [];
    let previa = null;
    for (let i = 0; i <= pasos; i++) {
      const f = i / pasos, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      const x = A * Math.cos(aLat) * Math.cos(aLon) + B * Math.cos(bLat) * Math.cos(bLon);
      const y = A * Math.cos(aLat) * Math.sin(aLon) + B * Math.cos(bLat) * Math.sin(bLon);
      const z = A * Math.sin(aLat) + B * Math.sin(bLat);
      let lon = Math.atan2(y, x) / r;
      if (previa !== null) while (lon - previa > 180) lon -= 360;
      if (previa !== null) while (lon - previa < -180) lon += 360;
      previa = lon;
      puntos.push([Math.atan2(z, Math.sqrt(x * x + y * y)) / r, lon]);
    }
    return puntos;
  }

  function texto(id, valor) { document.getElementById(id).textContent = valor; }

  function popup(e) {
    const div = document.createElement("div");
    const t = document.createElement("b"); t.textContent = e.rx_sign; div.appendChild(t);
    const lineas = [
      "Locator " + e.rx_loc,
      Number(e.dist).toLocaleString("es-CL") + " km · mejor SNR " + e.snr + " dB",
      "Bandas: " + e.bandas.map((b) => banda(b)[0]).join(", "),
      "Último reporte: " + e.ultimo.slice(11, 16) + " UTC"
    ];
    for (const l of lineas) { div.appendChild(document.createElement("br")); div.appendChild(document.createTextNode(l)); }
    return div;
  }

  function dibujar(filas) {
    const total = filas.reduce((s, f) => s + Number(f.n), 0);
    texto("wsprSpots", total.toLocaleString("es-CL"));
    texto("wsprRx", filas.length.toLocaleString("es-CL"));
    const lejos = filas[0];
    texto("wsprLejos", lejos ? lejos.rx_sign + " · " + Number(lejos.dist).toLocaleString("es-CL") + " km" : "—");

    const conteo = {};
    for (const f of filas) for (const b of f.bandas) conteo[b] = (conteo[b] || 0) + 1;
    const usadas = Object.keys(conteo).sort((x, y) => Number(x) - Number(y));
    texto("wsprBandas", usadas.length ? usadas.map((b) => banda(b)[0]).join(" · ") : "—");
    const leyenda = document.getElementById("wsprLeyenda");
    leyenda.replaceChildren(...usadas.map((b) => {
      const s = document.createElement("span");
      s.style.setProperty("--c", banda(b)[1]);
      s.textContent = banda(b)[0] + " (" + conteo[b] + ")";
      return s;
    }));

    if (!crearMapa()) return;
    capa.clearLayers();
    const casa = filas.length && filas[0].tx_lat ? [Number(filas[0].tx_lat), Number(filas[0].tx_lon)] : CASA;
    const limites = [casa];
    for (const f of filas) {
      const destino = [Number(f.rx_lat), Number(f.rx_lon)];
      const color = banda(f.bandas[f.bandas.length - 1])[1];
      const linea = ruta(casa, destino);
      L.polyline(linea, { color, weight: 1.3, opacity: .55, interactive: false }).addTo(capa);
      const fin = linea[linea.length - 1];
      L.circleMarker(fin, { radius: 5, color: "#061321", weight: 1, fillColor: color, fillOpacity: .95 })
        .bindPopup(popup(f)).addTo(capa);
      limites.push(fin);
    }
    L.circleMarker(casa, { radius: 7, color: "#ffffff", weight: 2, fillColor: "#ff3b3b", fillOpacity: 1 })
      .bindPopup(INDICATIVO + " · Curacaví, Chile").addTo(capa);
    if (limites.length > 1) mapa.fitBounds(limites, { padding: [24, 24], maxZoom: 4 });
  }

  // ---------- Tarjetas por banda ----------
  // País según el prefijo del indicativo (asignaciones UIT; los prefijos más largos tienen prioridad)
  const PREFIJOS = (
    "K,N,W,AA,AB,AC,AD,AE,AF,AG,AI,AJ,AK,AL=Estados Unidos;KP3,KP4,NP3,NP4,WP3,WP4=Puerto Rico;" +
    "VA,VE,VO,VY,CF,CG,CH,CI,CJ,CK,CY,CZ,XJ,XK,XL,XM,XN,XO=Canadá;" +
    "XA,XB,XC,XD,XE,XF,XG,XH,XI,4A,4B,4C,6D,6E,6F,6G,6H,6I,6J=México;" +
    "PP,PQ,PR,PS,PT,PU,PV,PW,PX,PY,ZV,ZW,ZX,ZY,ZZ=Brasil;" +
    "AY,AZ,L2,L3,L4,L5,L6,L7,L8,L9,LO,LP,LQ,LR,LS,LT,LU,LV,LW=Argentina;" +
    "CA,CB,CC,CD,CE,XQ,XR,3G=Chile;CV,CW,CX=Uruguay;ZP=Paraguay;CP=Bolivia;OA,OB,OC=Perú;HC,HD=Ecuador;" +
    "HJ,HK,5J,5K=Colombia;YV,YW,YX,YY,4M=Venezuela;CM,CO,T4=Cuba;HI=República Dominicana;TI,TE=Costa Rica;" +
    "HO,HP,3E,3F=Panamá;TG,TD=Guatemala;HQ,HR=Honduras;YS,HU=El Salvador;YN,H6,H7=Nicaragua;" +
    "G,M,2,GB=Reino Unido;EI,EJ=Irlanda;F=Francia;" +
    "DA,DB,DC,DD,DE,DF,DG,DH,DI,DJ,DK,DL,DM,DN,DO,DP,DQ,DR=Alemania;PA,PB,PC,PD,PE,PF,PG,PH,PI=Países Bajos;" +
    "ON,OO,OP,OQ,OR,OS,OT=Bélgica;LX=Luxemburgo;EA,EB,EC,ED,EE,EF,EG,EH,AM,AN,AO=España;CT,CQ,CR,CS,CU=Portugal;" +
    "I=Italia;HB=Suiza;HB0=Liechtenstein;OE=Austria;OU,OV,OW,OZ,5P,5Q=Dinamarca;OX=Groenlandia;OY=Islas Feroe;" +
    "SA,SB,SC,SD,SE,SF,SG,SH,SI,SJ,SK,SL,SM,7S,8S=Suecia;LA,LB,LC,LD,LE,LF,LG,LH,LI,LJ,LK,LL,LM,LN=Noruega;" +
    "OF,OG,OH,OI,OJ=Finlandia;TF=Islandia;SN,SO,SP,SQ,SR,3Z,HF=Polonia;OK,OL=Chequia;OM=Eslovaquia;HA,HG=Hungría;" +
    "YO,YP,YQ,YR=Rumania;LZ=Bulgaria;SV,SW,SX,SY,SZ,J4=Grecia;9A=Croacia;S5=Eslovenia;YT,YU=Serbia;E7=Bosnia y Herzegovina;" +
    "Z3=Macedonia del Norte;ZA=Albania;4O=Montenegro;LY=Lituania;YL=Letonia;ES=Estonia;EU,EV,EW=Bielorrusia;" +
    "UR,US,UT,UU,UV,UW,UX,UY,UZ,EM,EN,EO=Ucrania;R,UA,UB,UC,UD,UE,UF,UG,UH,UI=Rusia;TA,TB,TC,YM=Turquía;" +
    "4X,4Z=Israel;9H=Malta;5B,C4,H2,P3=Chipre;" +
    "JA,JB,JC,JD,JE,JF,JG,JH,JI,JJ,JK,JL,JM,JN,JO,JP,JQ,JR,JS,7J,7K,7L,7M,7N,8J,8K,8L,8M,8N=Japón;" +
    "HL,DS,DT,6K,6L,6M,6N=Corea del Sur;B=China;BV,BW,BX,BM,BN,BO,BP,BQ=Taiwán;VR2=Hong Kong;VU=India;" +
    "DU,DV,DW,DX,DY,DZ,4D,4E,4F,4G,4H,4I=Filipinas;YB,YC,YD,YE,YF,YG,YH=Indonesia;9M=Malasia;9V=Singapur;HS,E2=Tailandia;" +
    "VH,VI,VJ,VK,VL,VM,VN,AX=Australia;ZL,ZM=Nueva Zelanda;" +
    "ZR,ZS,ZT,ZU=Sudáfrica;CN=Marruecos;SU=Egipto;5Z=Kenia;5N=Nigeria;7X=Argelia;3V=Túnez"
  ).split(";").reduce((m, par) => { const [ps, pais] = par.split("="); ps.split(",").forEach((p) => (m[p] = pais)); return m; }, {});

  function pais(indicativo) {
    let c = String(indicativo || "").toUpperCase().split("-")[0];        // quita sufijos como -RX888, -4, -KIWI
    if (c.startsWith("SWL")) return null;                                 // escuchas de onda corta sin indicativo
    const partes = c.split("/");
    if (partes.length > 1 && partes[0].length <= 3 && partes[1].length > partes[0].length) c = partes[0]; // EA8/DF4UE → EA8
    else c = partes[0];                                                   // G6MC/K, LA3FY/2 → indicativo base
    if (!/[0-9]/.test(c)) return null;                                     // sin números no es un indicativo (ej. WESSEX)
    for (let n = Math.min(4, c.length); n > 0; n--) if (PREFIJOS[c.slice(0, n)]) return PREFIJOS[c.slice(0, n)];
    return null;
  }

  function continente(lat, lon) {
    lat = Number(lat); lon = Number(lon);
    if (lat < -60) return "Antártida";
    if (lon < -140 || lon > 170) return "Oceanía";
    if (lon < -30) return lat > 7 ? "Norteamérica" : "Sudamérica";
    if (lon < 60) {
      if (lat > 35 || (lat > 34 && lon < 45)) return "Europa";
      if (lon > 35 && lat > 12) return "Asia";
      return "África";
    }
    if (lat < -10 && lon > 110) return "Oceanía";
    return "Asia";
  }

  async function porBanda(filas) {
    const cont = document.getElementById("wsprPorBanda");
    if (!cont) return;
    const base = "FROM wspr.rx WHERE tx_sign = '" + INDICATIVO + "' AND time > now() - INTERVAL 24 HOUR ";
    const q1 = "SELECT band, count() AS n, uniqExact(rx_sign) AS rx, max(distance) AS dmax, argMax(rx_sign, distance) AS dcall, argMax(power, distance) AS dpow, " +
      "max(snr) AS smax, argMax(rx_sign, snr) AS scall, toUnixTimestamp(max(time)) AS ultimo " + base + "GROUP BY band ORDER BY band FORMAT JSON";
    const q2 = "SELECT band, toUnixTimestamp(toStartOfHour(time)) AS h, count() AS n " + base + "GROUP BY band, h ORDER BY band, h FORMAT JSON";
    const pedir = async (q) => { const r = await fetch("https://db1.wspr.live/?query=" + encodeURIComponent(q)); if (!r.ok) throw new Error(r.status); return (await r.json()).data || []; };
    const [totales, horas] = await Promise.all([pedir(q1), pedir(q2)]);

    // Países (por prefijo) y continentes (por ubicación) de las estaciones que escucharon cada banda
    const paises = {}, continentes = {}, swl = {};
    for (const f of filas) for (const b of f.bandas) {
      const p = pais(f.rx_sign);
      if (p) (paises[b] = paises[b] || {})[p] = (paises[b][p] || 0) + 1; else swl[b] = (swl[b] || 0) + 1;
      (continentes[b] = continentes[b] || new Set()).add(continente(f.rx_lat, f.rx_lon));
    }
    const WAC = ["Norteamérica", "Sudamérica", "Europa", "África", "Asia", "Oceanía"];   // orden en que se listan

    const ahoraHora = Math.floor(Date.now() / 3600000) * 3600;
    const inicio = ahoraHora - 23 * 3600;              // 24 casillas de una hora, la última es la hora actual
    const hora = (t) => new Date(t * 1000).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
    const fmt = (n) => Number(n).toLocaleString("es-CL");

    const tarjetas = totales.map((t) => {
      const [nombre, color] = banda(t.band);
      const art = document.createElement("article");
      art.className = "banda-tarjeta";
      art.style.setProperty("--c", color);

      const cab = document.createElement("div"); cab.className = "banda-cabeza";
      const ti = document.createElement("strong"); ti.textContent = nombre;
      const ul = document.createElement("small"); ul.textContent = "último reporte " + hora(t.ultimo);
      cab.append(ti, ul);

      const dl = document.createElement("dl"); dl.className = "banda-datos";
      const dato = (etq, valor, extra) => {
        const d = document.createElement("div");
        const dt = document.createElement("dt"); dt.textContent = etq;
        const dd = document.createElement("dd"); dd.textContent = valor;
        if (extra) { const sp = document.createElement("span"); sp.textContent = " " + extra; dd.appendChild(sp); }
        d.append(dt, dd); dl.appendChild(d);
      };
      dato("REPORTES", fmt(t.n));
      dato("ESTACIONES", fmt(t.rx));
      dato("MÁS LEJANA", fmt(t.dmax) + " km", t.dcall);
      dato("MEJOR SEÑAL", (t.smax > 0 ? "+" : "") + t.smax + " dB", t.scall);
      const watts = Math.pow(10, (Number(t.dpow) - 30) / 10);
      dato("KM POR WATT", fmt(Math.round(Number(t.dmax) / watts)), "(más lejana)");
      dato("POTENCIA", t.dpow + " dBm", "(" + fmt(Math.round(watts * 1000) / 1000) + " W)");

      const lista = Object.entries(paises[t.band] || {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const lp = document.createElement("p"); lp.className = "banda-destinos";
      const tp = document.createElement("span"); tp.className = "banda-etq"; tp.textContent = "PAÍSES (POR PREFIJO) · " + lista.length;
      lp.append(tp, document.createElement("br"));
      const MAX = 6;
      lista.slice(0, MAX).forEach(([c, n], i) => {
        const b = document.createElement("b"); b.textContent = c;
        lp.append(b, " " + n + (i < Math.min(lista.length, MAX) - 1 ? " · " : ""));
      });
      if (lista.length > MAX) lp.append(" · y " + (lista.length - MAX) + " más");
      if (!lista.length) lp.append("—");
      if (swl[t.band]) lp.append(" (+" + swl[t.band] + " receptor" + (swl[t.band] > 1 ? "es" : "") + " sin indicativo)");
      const lc = document.createElement("p"); lc.className = "banda-destinos";
      const conj = continentes[t.band] || new Set();
      const enWac = WAC.filter((c) => conj.has(c));
      const tc = document.createElement("span"); tc.className = "banda-etq"; tc.textContent = "CONTINENTES ALCANZADOS · " + enWac.length;
      lc.append(tc, document.createElement("br"));
      const b2 = document.createElement("b"); b2.textContent = enWac.join(" · ") || "—"; lc.appendChild(b2);


      const tt = document.createElement("div"); tt.className = "banda-horas-titulo"; tt.textContent = "HORAS CON REPORTES";
      const barra = document.createElement("div"); barra.className = "banda-horas";
      barra.setAttribute("role", "img");
      const porHora = {};
      for (const h of horas) if (h.band === t.band) porHora[h.h] = Number(h.n);
      const max = Math.max(1, ...Object.values(porHora));
      let abiertas = 0;
      for (let i = 0; i < 24; i++) {
        const h = inicio + i * 3600, n = porHora[h] || 0;
        const c = document.createElement("i");
        if (n) { c.className = "activa"; c.style.opacity = (0.35 + 0.65 * n / max).toFixed(2); abiertas++; }
        c.title = hora(h) + "–" + hora(h + 3600) + " · " + (n ? n + " reportes" : "sin reportes");
        barra.appendChild(c);
      }
      barra.setAttribute("aria-label", nombre + ": reportes en " + abiertas + " de las últimas 24 horas");
      const eje = document.createElement("div"); eje.className = "banda-horas-eje";
      for (const k of [0, 6, 12, 18]) { const sp = document.createElement("span"); sp.textContent = hora(inicio + k * 3600); eje.appendChild(sp); }
      const ah = document.createElement("span"); ah.textContent = "ahora"; eje.appendChild(ah);

      const bloque = document.createElement("div");
      bloque.append(tt, barra, eje);
      art.append(cab, dl, lp, lc, bloque);
      return art;
    });
    cont.replaceChildren(...tarjetas);
  }

  async function cargar() {
    const q = "SELECT rx_sign, any(rx_loc) AS rx_loc, any(rx_lat) AS rx_lat, any(rx_lon) AS rx_lon, " +
      "any(tx_lat) AS tx_lat, any(tx_lon) AS tx_lon, max(distance) AS dist, max(snr) AS snr, " +
      "arraySort(groupUniqArray(band)) AS bandas, toString(max(time)) AS ultimo, count() AS n " +
      "FROM wspr.rx WHERE tx_sign = '" + INDICATIVO + "' AND time > now() - INTERVAL 24 HOUR " +
      "GROUP BY rx_sign ORDER BY dist DESC LIMIT 400 FORMAT JSON";
    const control = new AbortController();
    const espera = setTimeout(() => control.abort(), 15000);
    try {
      const res = await fetch("https://db1.wspr.live/?query=" + encodeURIComponent(q), { signal: control.signal });
      if (!res.ok) throw new Error(res.status);
      const datos = await res.json();
      dibujar(datos.data || []);
      porBanda(datos.data || []).catch(() => {});
      texto("wsprEstado", "Fuente: wspr.live (datos de wsprnet.org) · actualizado " +
        new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" }) +
        ((datos.data || []).length ? "" : " · sin reportes en las últimas 24 h"));
      if (!(datos.data || []).length && !mapa) caja.querySelector(".wspr-aviso")?.replaceChildren("Sin reportes WSPR en las últimas 24 horas.");
    } catch (e) {
      texto("wsprEstado", "No se pudo cargar wspr.live en este momento. Se reintentará en " + CADA_MINUTOS + " minutos.");
      if (!mapa) caja.querySelector(".wspr-aviso")?.replaceChildren("Mapa no disponible por ahora.");
    } finally {
      clearTimeout(espera);
    }
  }

  // Carga cuando la tarjeta está por verse, para no consultar si nadie baja hasta ella
  const tarjeta = document.getElementById("wspr-vivo");
  let iniciado = false;
  const iniciar = () => { if (iniciado) return; iniciado = true; cargar(); setInterval(cargar, CADA_MINUTOS * 60000); };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((ent, obs) => { if (ent.some((x) => x.isIntersecting)) { obs.disconnect(); iniciar(); } },
      { rootMargin: "400px" }).observe(tarjeta);
  } else iniciar();
})();
