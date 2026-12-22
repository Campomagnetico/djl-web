// GALERÍA DE ASTROFOTOGRAFÍA: visor a pantalla completa (con flechas) y fila de capturas recientes
(function () {
  const enlaces = [...document.querySelectorAll("a[data-foto]")];
  if (!enlaces.length) return;
  // Una entrada por foto, en orden (la destacada y la fila pueden repetir la misma imagen)
  const fotos = [];
  enlaces.forEach((a) => { if (!fotos.some((x) => x.src === a.getAttribute("href"))) fotos.push({ src: a.getAttribute("href"), titulo: a.dataset.titulo || "", sub: a.dataset.sub || "" }); });

  // ---------- Visor ----------
  const visor = document.createElement("dialog");
  visor.className = "astro-visor";
  visor.setAttribute("aria-label", "Foto ampliada");
  visor.innerHTML = '<figure><img alt=""><figcaption><b></b><small></small></figcaption></figure>' +
    '<button type="button" class="astro-visor-cerrar" aria-label="Cerrar">✕</button>' +
    '<button type="button" class="astro-visor-flecha anterior" aria-label="Foto anterior">‹</button>' +
    '<button type="button" class="astro-visor-flecha siguiente" aria-label="Foto siguiente">›</button>';
  document.body.appendChild(visor);
  const img = visor.querySelector("img"), tit = visor.querySelector("b"), sub = visor.querySelector("small");
  const ant = visor.querySelector(".anterior"), sig = visor.querySelector(".siguiente");
  let actual = 0;
  function mostrar(i) {
    actual = (i + fotos.length) % fotos.length;
    const f = fotos[actual];
    img.src = f.src; img.alt = f.titulo; tit.textContent = f.titulo; sub.textContent = f.sub;
    const varias = fotos.length > 1; ant.hidden = !varias; sig.hidden = !varias;
  }
  function abrir(src) { mostrar(Math.max(0, fotos.findIndex((f) => f.src === src))); if (!visor.open) visor.showModal(); }
  enlaces.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); abrir(a.getAttribute("href")); }));
  document.querySelectorAll("[data-abrir]").forEach((b) => b.addEventListener("click", () => abrir(b.dataset.abrir)));
  visor.querySelector(".astro-visor-cerrar").addEventListener("click", () => visor.close());
  ant.addEventListener("click", () => mostrar(actual - 1));
  sig.addEventListener("click", () => mostrar(actual + 1));
  visor.addEventListener("click", (e) => { if (e.target === visor) visor.close(); });     // clic fuera de la foto
  visor.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") mostrar(actual - 1);
    if (e.key === "ArrowRight") mostrar(actual + 1);
  });
  let x0 = null;                                                                            // deslizar con el dedo
  visor.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  visor.addEventListener("touchend", (e) => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1));
  });

  // ---------- Fila de capturas recientes ----------
  const tira = document.getElementById("astroTira");
  if (tira) {
    const flechas = document.querySelectorAll("[data-tira]");
    const paso = () => (tira.querySelector(".astro-foto")?.getBoundingClientRect().width || 240) + 14;
    flechas.forEach((b) => b.addEventListener("click", () => tira.scrollBy({ left: paso() * Number(b.dataset.tira), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })));
    const revisar = () => {
      const max = tira.scrollWidth - tira.clientWidth - 2;
      flechas.forEach((b) => { b.hidden = max <= 0; b.disabled = Number(b.dataset.tira) < 0 ? tira.scrollLeft <= 2 : tira.scrollLeft >= max; });
    };
    tira.addEventListener("scroll", revisar, { passive: true });
    window.addEventListener("resize", revisar);
    revisar();
  }
})();
