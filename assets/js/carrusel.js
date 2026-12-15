// CARRUSEL DE FOTOS DE LA ESTACIÓN
(function () {
  const caja = document.querySelector(".carrusel");
  if (!caja) return;
  const puntos = caja.querySelector(".carrusel-puntos");
  const SEGUNDOS = 6;
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let actual = 0, reloj = null, pausado = false;

  const diapos = () => [...caja.querySelectorAll(".diapo")];

  function pintar() {
    const lista = diapos();
    caja.classList.toggle("una-sola", lista.length < 2);
    if (actual >= lista.length) actual = 0;
    lista.forEach((d, i) => d.classList.toggle("activa", i === actual));
    puntos.replaceChildren(...lista.map((_, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Ver foto " + (i + 1));
      if (i === actual) b.setAttribute("aria-current", "true");
      b.addEventListener("click", (e) => { e.stopPropagation(); ir(i); });
      return b;
    }));
  }

  function ir(i) {
    const n = diapos().length;
    if (n === 0) return;
    actual = (i + n) % n;
    pintar();
    reiniciar();
  }

  function reiniciar() {
    clearInterval(reloj);
    if (sinMovimiento || diapos().length < 2) return;
    reloj = setInterval(() => { if (!pausado && !document.hidden) ir(actual + 1); }, SEGUNDOS * 1000);
  }

  caja.addEventListener("click", () => ir(actual + 1));
  caja.querySelector(".anterior").addEventListener("click", (e) => { e.stopPropagation(); ir(actual - 1); });
  caja.querySelector(".siguiente").addEventListener("click", (e) => { e.stopPropagation(); ir(actual + 1); });
  caja.addEventListener("mouseenter", () => pausado = true);
  caja.addEventListener("mouseleave", () => pausado = false);

  // Si una foto no existe, su diapositiva se elimina: se redibujan los puntos.
  new MutationObserver(pintar).observe(caja, { childList: true });

  pintar();
  reiniciar();
})();
