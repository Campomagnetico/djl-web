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

  function actualizar() {
    const ahora = new Date(), s = sol(ahora, -0.833), noche = sol(ahora, -18), l = luna(ahora);
    poner("solSale", hora(s && s.sale));
    poner("solPone", hora(s && s.pone));
    if (s) { const h = (s.pone - s.sale) / 36e5; poner("solDura", `${Math.floor(h)} h ${Math.round((h % 1) * 60)} min`); }
    poner("nocheDesde", hora(noche && noche.pone));
    poner("lunaFase", `${l.nombre} · ${Math.round(l.luz * 100)} %`);
    poner("lunaLlena", dia(l.llena));
    poner("lunaNueva", dia(l.nueva));
    document.getElementById("lunaDibujo").innerHTML = dibujo(l.edad, l.luz);
  }
  actualizar();
  setInterval(actualizar, 10 * 60 * 1000);
})();
