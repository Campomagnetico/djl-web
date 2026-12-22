// CIELO DE HOY EN CURACAVÍ: Sol y Luna calculados en el navegador (sin servicios externos)
(function () {
  if (!document.getElementById("cieloDatos")) return;
  const LAT = -33.40, LON = -71.13, rad = Math.PI / 180;

  // Salida y puesta del Sol (ecuación de salida del Sol); alt = altura del Sol en grados
  function sol(fecha, alt) {
    const J = fecha.getTime() / 864e5 + 2440587.5;
    const n = Math.round(J - 2451545 + 0.0008), Js = n - LON / 360;
    const M = (357.5291 + 0.98560028 * Js) % 360;
    const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    const L = (M + C + 282.9372) % 360;
    const Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    const cw = (Math.sin(alt * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec));
    if (cw < -1 || cw > 1) return null;
    const w = Math.acos(cw) / rad;
    const aFecha = (j) => new Date((j - 2440587.5) * 864e5);
    return { sale: aFecha(Jt - w / 360), pone: aFecha(Jt + w / 360) };
  }

  // Fase de la Luna: edad dentro del mes sinódico (0 = nueva, 0,5 = llena)
  function luna(fecha) {
    const J = fecha.getTime() / 864e5 + 2440587.5, sin = 29.530588853;
    const edad = (((J - 2451550.1) / sin) % 1 + 1) % 1;
    const luz = (1 - Math.cos(2 * Math.PI * edad)) / 2;
    const nombres = [[.03, "Luna nueva"], [.22, "Creciente"], [.28, "Cuarto creciente"], [.47, "Gibosa creciente"], [.53, "Luna llena"], [.72, "Gibosa menguante"], [.78, "Cuarto menguante"], [.97, "Menguante"], [1.01, "Luna nueva"]];
    const proxima = (f) => new Date(fecha.getTime() + (((f - edad) % 1 + 1) % 1) * sin * 864e5);
    return { edad, luz, nombre: nombres.find((x) => edad < x[0])[1], llena: proxima(.5), nueva: proxima(0) };
  }

  // Dibujo de la Luna vista desde el hemisferio sur (la creciente se ilumina por la izquierda)
  function dibujo(edad, luz) {
    const r = 44, crece = edad < .5, delgada = luz < .5;
    const x = (r * Math.abs(1 - 2 * luz)).toFixed(1);
    const borde = crece ? 0 : 1, linea = delgada ? (crece ? 1 : 0) : (crece ? 0 : 1);
    return `<svg viewBox="0 0 100 100" role="img" aria-label="Fase lunar vista desde Chile"><circle cx="50" cy="50" r="${r}" fill="#1b2a3c"/><path d="M50 6 A${r} ${r} 0 0 ${borde} 50 94 A${x} ${r} 0 0 ${linea} 50 6Z" fill="#e8e2c8"/></svg>`;
  }

  const hora = (f) => f ? f.toLocaleTimeString("es-CL", { timeZone: "America/Santiago", hour: "2-digit", minute: "2-digit", hour12: false }) : "—";
  const dia = (f) => f.toLocaleDateString("es-CL", { timeZone: "America/Santiago", weekday: "short", day: "numeric", month: "short" });
  const poner = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };

  // Noche cerrada de la noche en curso: desde el fin del crepúsculo astronómico de la tarde (Sol a −18°)
  // hasta el inicio del de la mañana siguiente. Entre medianoche y el amanecer se muestra la noche que ya empezó.
  const fechaChile = (f) => f.toLocaleDateString("en-CA", { timeZone: "America/Santiago" });   // AAAA-MM-DD
  const mediodia = (iso, dias) => { const f = new Date(iso + "T16:00:00Z"); f.setUTCDate(f.getUTCDate() + dias); return f; };
  function nocheCerrada(ahora) {
    const hoy = fechaChile(ahora), deHoy = sol(mediodia(hoy, 0), -18);
    const base = deHoy && ahora < deHoy.sale ? -1 : 0;
    const tarde = sol(mediodia(hoy, base), -18), manana = sol(mediodia(hoy, base + 1), -18);
    return { desde: tarde && tarde.pone, hasta: manana && manana.sale };
  }

  // ---------- Planificación de objetos de cielo profundo ----------
  // Altura de un objeto (AR/Dec J2000, grados) para una hora dada. Precesión aproximada hasta la fecha.
  const diasJ2000 = (f) => f.getTime() / 864e5 + 2440587.5 - 2451545;
  function altura(f, ra, de) {
    const d = diasJ2000(f), anos = d / 365.25;
    const ra2 = ra + (3.075 + 1.336 * Math.sin(ra * rad) * Math.tan(de * rad)) * anos / 240;
    const de2 = de + 20.04 * Math.cos(ra * rad) * anos / 3600;
    const lst = (280.46061837 + 360.98564736629 * d + LON) % 360;
    const h = (lst - ra2) * rad;
    return Math.asin(Math.sin(LAT * rad) * Math.sin(de2 * rad) + Math.cos(LAT * rad) * Math.cos(de2 * rad) * Math.cos(h)) / rad;
  }
  // Posición aproximada de la Luna (precisión ~1°, suficiente para saber si está sobre el horizonte)
  function alturaLuna(f) {
    const d = diasJ2000(f), e = 23.4397 * rad;
    const L = (218.316 + 13.176396 * d) * rad, M = (134.963 + 13.064993 * d) * rad, F = (93.272 + 13.229350 * d) * rad;
    const l = L + 6.289 * rad * Math.sin(M), b = 5.128 * rad * Math.sin(F);
    const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) / rad;
    const de = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) / rad;
    const lst = (280.46061837 + 360.98564736629 * d + LON) % 360;
    const h = (lst - ra) * rad;
    return Math.asin(Math.sin(LAT * rad) * Math.sin(de * rad) + Math.cos(LAT * rad) * Math.cos(de * rad) * Math.cos(h)) / rad;
  }
  // Ventana de una noche: tramo de la noche cerrada con el objeto sobre ALTURA_MIN grados
  const ALTURA_MIN = 30, PASO = 5 * 60000;
  function ventana(noche, obj) {
    let ini = null, fin = null, max = -90, tMax = null, conLuna = [], total = 0;
    for (let t = noche.desde.getTime(); t <= noche.hasta.getTime(); t += PASO) {
      const f = new Date(t), a = altura(f, obj.ra, obj.dec);
      if (a > max) { max = a; tMax = f; }
      if (a >= ALTURA_MIN) { if (!ini) ini = f; fin = f; total++; if (alturaLuna(f) > 0) conLuna.push(f); }
    }
    return { ini, fin, max, tMax, horas: total * PASO / 36e5, luna: conLuna, lunaFraccion: total ? conLuna.length / total : 0 };
  }
  function nocheDe(iso, dias) {
    const tarde = sol(mediodia(iso, dias), -18), manana = sol(mediodia(iso, dias + 1), -18);
    return tarde && manana ? { desde: tarde.pone, hasta: manana.sale } : null;
  }
  const M42 = { ra: 83.8221, dec: -5.3911 };
  function planificar(ahora, noche) {
    if (!document.getElementById("planVentana") || !noche.desde || !noche.hasta) return;
    const v = ventana(noche, M42);
    if (!v.ini) {
      poner("planVentana", `No sube de ${ALTURA_MIN}° en la noche cerrada`);
      poner("planAltura", `${Math.round(v.max)}° a las ${hora(v.tMax)}`);
      poner("planLuna", "—");
    } else {
      poner("planVentana", `${hora(v.ini)} – ${hora(v.fin)}`);
      poner("planAltura", `${Math.round(v.max)}° a las ${hora(v.tMax)}`);
      const luz = Math.round(luna(v.tMax).luz * 100);
      poner("planLuna", !v.luna.length ? "Bajo el horizonte" :
        v.lunaFraccion > .97 ? `Sobre el horizonte toda la ventana · ${luz} %` :
        `Sobre el horizonte de ${hora(v.luna[0])} a ${hora(v.luna[v.luna.length - 1])} · ${luz} %`);
    }
    // Próxima noche con al menos 2 h de ventana y la Luna bajo el horizonte en casi toda ella
    const hoy = fechaChile(noche.desde);
    for (let i = 0; i <= 45; i++) {
      const n = nocheDe(hoy, i); if (!n) continue;
      const w = ventana(n, M42);
      if (w.ini && w.horas >= 2 && w.lunaFraccion <= .1) { poner("planProxima", `${i === 0 ? "Esta noche" : dia(n.desde)} · ${hora(w.ini)} – ${hora(w.fin)}`); return; }
    }
    poner("planProxima", "Sin noches favorables en las próximas 6 semanas");
  }

  function actualizar() {
    const ahora = new Date(), s = sol(ahora, -0.833), noche = nocheCerrada(ahora), l = luna(ahora);
    poner("solSale", hora(s && s.sale));
    poner("solPone", hora(s && s.pone));
    if (s) { const h = (s.pone - s.sale) / 36e5; poner("solDura", `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`); }
    poner("nocheDesde", hora(noche.desde));
    poner("nocheHasta", hora(noche.hasta));
    poner("lunaFase", `${l.nombre} · ${Math.round(l.luz * 100)} %`);
    poner("lunaLlena", dia(l.llena));
    poner("lunaNueva", dia(l.nueva));
    document.getElementById("lunaDibujo").innerHTML = dibujo(l.edad, l.luz);
    planificar(ahora, noche);
  }
  actualizar();
  setInterval(actualizar, 10 * 60 * 1000);

  // Vista interactiva de M42 con Aladin Lite (se carga al aparecer la tarjeta en pantalla)
  const vista = document.getElementById("m42Vista");
  if (vista) {
    const cargarVista = () => {
      const s = document.createElement("script");
      s.src = "https://aladin.cds.unistra.fr/AladinLite/api/v3/latest/aladin.js";
      s.onload = () => A.init.then(() => {
        vista.replaceChildren();
        A.aladin(vista, {
          survey: "P/DSS2/color", fov: 1.6, target: `${M42.ra} ${M42.dec}`,
          showReticle: false, showLayersControl: false, showGotoControl: false, showFrame: false,
          showCooLocation: false, showCooGridControl: false, showSimbadPointerControl: false,
          showProjectionControl: false, showFullscreenControl: true, showZoomControl: true
        });
      }).catch(() => vista.querySelector(".wspr-aviso")?.replaceChildren("Imagen no disponible por ahora."));
      s.onerror = () => vista.querySelector(".wspr-aviso")?.replaceChildren("Imagen no disponible por ahora.");
      document.head.appendChild(s);
    };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); cargarVista(); } }, { rootMargin: "200px" });
      io.observe(vista);
    } else cargarVista();
  }
})();
