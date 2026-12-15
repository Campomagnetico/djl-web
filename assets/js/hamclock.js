// HAMCLOCK EN VIVO: la Raspberry Pi lo publica en hamclock.djl.cl con un túnel de Cloudflare
(function () {
  const HAMCLOCK = "https://hamclock.djl.cl/live.html";
  const marco = document.getElementById("hamclockMarco");
  if (!marco) return;

  // Se muestra solo cuando hamclock.djl.cl responde, y solo cuando el recuadro está por verse
  function mostrarHamclock() {
    fetch(HAMCLOCK, { mode: "no-cors", cache: "no-store" }).then(() => {
      const f = document.createElement("iframe");
      f.src = HAMCLOCK;
      f.title = "HamClock de la estación CE3DJL en vivo";
      f.loading = "lazy";
      f.setAttribute("tabindex", "-1");
      marco.replaceChildren(f);
      const sello = document.getElementById("hamclockSello");
      if (sello) sello.hidden = false;
    }).catch(() => {});
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((e, o) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); mostrarHamclock(); } }, { rootMargin: "400px" }).observe(marco);
  } else mostrarHamclock();

  // Pantalla completa (si el navegador lo permite)
  const ampliar = document.getElementById("hamclockAmpliar");
  if (ampliar && marco.requestFullscreen) {
    ampliar.hidden = false;
    ampliar.addEventListener("click", () => marco.requestFullscreen().catch(() => {}));
  }
})();
