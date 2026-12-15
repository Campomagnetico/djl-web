// WEBCAM DEL VALLE (Worker djl-camara + depósito R2): última foto y timelapse
(function () {
  const BASE = "https://camara.djl.cl";   // dominio propio del Worker djl-camara
  const TZ = "America/Santiago";
  const REFRESCO_MS = 5 * 60000;          // revisa si hay foto nueva cada 5 minutos
  const VIVO_MAX_MIN = 40;                // si la foto tiene más de 40 min, ya no se marca "en vivo"
  const FPS = 6;                          // cuadros por segundo del timelapse

  const caja = document.getElementById("webcam");
  if (!caja) return;
  const img = document.getElementById("webcamImg");
  const sello = document.getElementById("webcamSello");
  const btnTl = document.getElementById("webcamTimelapse");
  const panel = document.getElementById("webcamPanel");
  const btnPlay = document.getElementById("tlPlay");
  const barra = document.getElementById("tlBarra");
  const horaTl = document.getElementById("tlHora");
  const selDia = document.getElementById("tlDia");
  const btnCerrar = document.getElementById("tlCerrar");

  const fHora = new Intl.DateTimeFormat("es-CL", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const fFecha = new Intl.DateTimeFormat("es-CL", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
  let urlActual = null, modo = "vivo";

  // ---------- Última foto ----------
  async function cargarUltima() {
    if (modo !== "vivo") return;
    try {
      const r = await fetch(BASE + "/ultima.jpg?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      const tomada = r.headers.get("X-Tomada");
      const blob = await r.blob();
      const nueva = URL.createObjectURL(blob);
      img.onload = () => { if (urlActual && urlActual !== nueva) URL.revokeObjectURL(urlActual); urlActual = nueva; };
      img.src = nueva;
      caja.classList.add("con-foto");
      if (tomada) {
        const t = new Date(tomada), min = (Date.now() - t) / 60000;
        sello.replaceChildren();
        if (min <= VIVO_MAX_MIN) {
          const p = document.createElement("span"); p.className = "punto-vivo"; p.textContent = "●";
          sello.append(p, " EN VIVO · " + fHora.format(t));
        } else {
          sello.append("ÚLTIMA FOTO · " + fFecha.format(t) + " " + fHora.format(t));
        }
      }
    } catch (e) {
      // sin foto todavía o servicio no disponible: queda el recuadro "próximamente"
    }
  }

  // ---------- Timelapse ----------
  let cuadros = [], idx = 0, reloj = null;

  function mostrar(i) {
    if (!cuadros.length) return;
    idx = (i + cuadros.length) % cuadros.length;
    img.src = cuadros[idx].img.src;
    barra.value = idx;
    horaTl.textContent = cuadros[idx].hora;
  }
  function play() {
    if (cuadros.length < 2) return;
    clearInterval(reloj);
    reloj = setInterval(() => mostrar(idx + 1), 1000 / FPS);
    btnPlay.textContent = "❚❚";
    btnPlay.setAttribute("aria-label", "Pausar timelapse");
  }
  function pausa() {
    clearInterval(reloj); reloj = null;
    btnPlay.textContent = "▶︎";
    btnPlay.setAttribute("aria-label", "Reproducir timelapse");
  }

  async function cargarDia(fecha) {
    pausa();
    horaTl.textContent = "Cargando…";
    const r = await fetch(BASE + "/dia?fecha=" + fecha);
    const datos = await r.json();
    const lista = datos.fotos || [];
    if (!lista.length) { cuadros = []; horaTl.textContent = "Sin fotos ese día"; barra.max = 0; return; }
    // Precarga todas las fotos antes de reproducir
    let listas = 0;
    cuadros = lista.map((f) => {
      const im = new Image();
      im.onload = im.onerror = () => { listas++; horaTl.textContent = "Cargando " + Math.round(100 * listas / lista.length) + " %"; };
      im.src = f.url;
      return { hora: f.hora, img: im };
    });
    await Promise.all(cuadros.map((c) => c.img.decode().catch(() => {})));
    barra.max = cuadros.length - 1;
    mostrar(0);
    play();
  }

  async function abrirTimelapse() {
    modo = "timelapse";
    caja.classList.add("en-timelapse");
    sello.replaceChildren("TIMELAPSE");
    panel.hidden = false;
    btnTl.hidden = true;
    try {
      const r = await fetch(BASE + "/dias");
      const { dias = [] } = await r.json();
      selDia.replaceChildren(...dias.map((d) => {
        const o = document.createElement("option");
        o.value = d;
        o.textContent = fFecha.format(new Date(d + "T12:00:00-03:00"));
        return o;
      }));
      if (dias.length) await cargarDia(dias[0]);
      else horaTl.textContent = "Aún no hay fotos";
    } catch (e) {
      horaTl.textContent = "No se pudo cargar el timelapse";
    }
  }

  function cerrarTimelapse() {
    pausa();
    cuadros = [];
    modo = "vivo";
    caja.classList.remove("en-timelapse");
    panel.hidden = true;
    btnTl.hidden = false;
    if (urlActual) img.src = urlActual;
    cargarUltima();
  }

  btnTl.addEventListener("click", abrirTimelapse);
  btnCerrar.addEventListener("click", cerrarTimelapse);
  btnPlay.addEventListener("click", () => (reloj ? pausa() : play()));
  barra.addEventListener("input", () => { pausa(); mostrar(Number(barra.value)); });
  selDia.addEventListener("change", () => cargarDia(selDia.value));

  cargarUltima();
  setInterval(() => { if (!document.hidden) cargarUltima(); }, REFRESCO_MS);
})();
