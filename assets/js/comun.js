// FUNCIONES COMUNES A TODAS LAS PÁGINAS: relojes, cabecera, menú y estado de los servicios

// RELOJES: UTC (referencia en radioafición) y hora de Chile
(function () {
  const utc = document.getElementById("clockUtc");
  const chile = document.getElementById("clock");
  function actualizar() {
    const ahora = new Date();
    if (utc) utc.textContent = ahora.toLocaleTimeString("es-CL", { hour12: false, timeZone: "UTC" });
    if (chile) chile.textContent = ahora.toLocaleTimeString("es-CL", { hour12: false, timeZone: "America/Santiago" });
  }
  actualizar();
  setInterval(actualizar, 1000);
  const anio = document.getElementById("year");
  if (anio) anio.textContent = new Date().getFullYear();
})();

// CABECERA: se compacta al bajar
(function () {
  const cabecera = document.getElementById("cabecera");
  if (!cabecera) return;
  const revisar = () => cabecera.classList.toggle("compacta", window.scrollY > 40);
  window.addEventListener("scroll", revisar, { passive: true });
  revisar();
})();

// SUBMENÚ "RADIOAFICIÓN" EN ESCRITORIO
(function () {
  const boton = document.getElementById("menuRadio");
  const lista = document.getElementById("submenuRadio");
  if (!boton || !lista) return;
  function abrir(si) {
    lista.hidden = !si;
    boton.setAttribute("aria-expanded", si ? "true" : "false");
  }
  boton.addEventListener("click", (e) => { e.stopPropagation(); abrir(lista.hidden); });
  document.addEventListener("click", (e) => { if (!lista.hidden && !lista.contains(e.target)) abrir(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lista.hidden) { abrir(false); boton.focus(); } });
})();

// MENÚ LATERAL EN CELULAR
(function () {
  const cajon = document.getElementById("cajon");
  const velo = document.getElementById("velo");
  const abrirMenu = document.getElementById("abrirMenu");
  const cerrarMenu = document.getElementById("cerrarMenu");
  if (!cajon || !abrirMenu) return;

  function menu(abierto) {
    cajon.classList.toggle("abierto", abierto);
    velo.classList.toggle("visible", abierto);
    document.body.classList.toggle("menu-abierto", abierto);
    cajon.setAttribute("aria-hidden", abierto ? "false" : "true");
    abrirMenu.setAttribute("aria-expanded", abierto ? "true" : "false");
    if (abierto) cerrarMenu.focus();
  }
  abrirMenu.addEventListener("click", () => menu(true));
  cerrarMenu.addEventListener("click", () => { menu(false); abrirMenu.focus(); });
  velo.addEventListener("click", () => menu(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && cajon.classList.contains("abierto")) { menu(false); abrirMenu.focus(); }
  });
})();

// ESTADO DEL RECEPTOR SDR: cualquier elemento con data-sdr cambia cuando sdr.djl.cl responde
(function () {
  const marcas = document.querySelectorAll("[data-sdr]");
  if (!marcas.length) return;
  fetch("https://sdr.djl.cl/", { mode: "no-cors", cache: "no-store" }).then(() => {
    marcas.forEach((m) => {
      if (m.dataset.sdr === "estado") m.textContent = "En línea · 40 m";
      if (m.dataset.sdr === "insignia") { m.textContent = "EN LÍNEA"; m.className = "insignia vivo"; }
      if (m.dataset.sdr === "boton") m.hidden = false;
      if (m.dataset.sdr === "fuera") m.hidden = true;
    });
  }).catch(() => {
    marcas.forEach((m) => { if (m.dataset.sdr === "estado") m.textContent = "Fuera de línea por ahora"; });
  });
})();
