// CLIMA ACTUAL (Worker djl-weather)
const API_URL = "https://djl-weather.djmunozl.workers.dev/";
const CACHE_KEY = "djl-weather-ultima";
const TIMEOUT_MS = 8000;

function show(id, value, unit = "") {
  const el = document.getElementById(id);
  if (el && value !== undefined && value !== null && value !== "") {
    el.textContent = value + unit;
  }
}

function hora(fecha) {
  return fecha.toLocaleTimeString("es-CL", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Santiago"
  });
}

// Weathercloud entrega el viento en m/s; se muestra en km/h
function kmh(ms) {
  return (ms === undefined || ms === null || ms === "") ? ms : Math.round(ms * 36) / 10;
}

// Pinta los datos y devuelve la hora de la medición
function render(d) {
  show("temp", d.temp, " °C");
  show("hum", d.hum, " %");
  show("bar", d.bar, " hPa");
  show("wind", kmh(d.wspd), " km/h");
  show("direction", d.wdir, " °");
  show("dew", d.dew, " °C");
  show("gust", kmh(d.wspdhi), " km/h");
  show("rain", d.rain, " mm");

  const medida = d.epoch ? new Date(d.epoch * 1000) : new Date();
  // Avisa a otros scripts de la página (por ejemplo, los relojes del clima)
  document.dispatchEvent(new CustomEvent("djl:clima", { detail: d }));
  return medida;
}

function estado(texto, aviso) {
  const el = document.getElementById("weatherStatus");
  if (!el) return;
  el.textContent = texto;
  el.classList.toggle("aviso", Boolean(aviso));
}

// Muestra al instante la última lectura guardada en este navegador
function showCached() {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (saved && saved.data) {
      const medida = render(saved.data);
      estado("Última lectura guardada · medida a las " + hora(medida) + " · actualizando…");
    }
  } catch (e) { /* sin almacenamiento disponible: se espera la lectura en vivo */ }
}

async function loadWeather() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(API_URL, {
      cache: "no-store",
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error("Error HTTP " + response.status);
    }

    const result = await response.json();
    const d = result.data || result;
    const medida = render(d);

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ data: d }));
    } catch (e) { /* almacenamiento lleno o bloqueado: no es crítico */ }

    if (result.stale) {
      estado("Weathercloud no responde · mostrando la última lectura, medida a las " + hora(medida), true);
    } else {
      estado("Datos en vivo · medida a las " + hora(medida));
    }

  } catch (error) {
    const lenta = error.name === "AbortError";
    estado(lenta
      ? "La estación está tardando en responder. Se reintentará en 10 minutos."
      : "No fue posible obtener datos meteorológicos. Se reintentará en 10 minutos.", true);
    console.error("Weather error:", error);
  } finally {
    clearTimeout(timer);
  }
}
// ACTUALIZACIÓN METEOROLÓGICA
showCached();
loadWeather();
setInterval(loadWeather, 600000);
