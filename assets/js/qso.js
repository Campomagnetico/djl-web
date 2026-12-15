// ÚLTIMOS QSO (Worker djl-qso desde el logbook de QRZ)
(function () {
if (!document.getElementById("qsoFilas")) return;
const MAX_QSO = Number(document.getElementById("qsoFilas").dataset.max || 0);   // 0 = todos los que entrega el Worker
const CON_ENLACES = document.getElementById("qsoFilas").dataset.enlaces !== "no"; // en la portada no se enlaza a QRZ
const hora = (f) => f.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
const QSO_URL = "https://djl-qso.djmunozl.workers.dev/";

function celda(texto, clase) {
  const td = document.createElement("td");
  td.textContent = texto || "—";
  if (clase) td.className = clase;
  return td;
}

function mostrarQsos(datos) {
  const filas = document.getElementById("qsoFilas");
  const estado = document.getElementById("qsoEstado");
  filas.replaceChildren();

  if (!datos.qsos || datos.qsos.length === 0) {
    const tr = document.createElement("tr");
    const td = celda("Aún no hay contactos registrados en el logbook.");
    td.colSpan = 6;
    tr.appendChild(td);
    filas.appendChild(tr);
  } else {
    for (const q of (MAX_QSO ? datos.qsos.slice(0, MAX_QSO) : datos.qsos)) {
      const tr = document.createElement("tr");
      const tdCall = document.createElement("td");
      if (!CON_ENLACES) {
        tdCall.className = "indicativo";
        tdCall.textContent = q.call;
        tr.append(tdCall, celda(q.date, "mono"), celda(q.time_utc, "mono"),
                  celda(q.band, "mono"), celda(q.mode), celda(q.country));
        filas.appendChild(tr);
        continue;
      }
      const a = document.createElement("a");
      a.href = "https://www.qrz.com/db/" + encodeURIComponent(q.call);
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = q.call;
      tdCall.appendChild(a);
      tr.append(tdCall, celda(q.date, "mono"), celda(q.time_utc, "mono"),
                celda(q.band, "mono"), celda(q.mode), celda(q.country));
      filas.appendChild(tr);
    }
  }

  const cuando = datos.retrieved_at ? hora(new Date(datos.retrieved_at)) : "";
  estado.textContent = "Fuente: logbook QRZ de CE3DJL" +
    (cuando ? " · actualizado " + cuando : "") +
    (datos.stale ? " · QRZ no responde, se muestra la última lista" : "");
}

async function cargarQsos() {
  const control = new AbortController();
  const espera = setTimeout(() => control.abort(), 10000);
  try {
    const res = await fetch(QSO_URL, { signal: control.signal, cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    mostrarQsos(await res.json());
  } catch (e) {
    const filas = document.getElementById("qsoFilas");
    if (filas.querySelector("a, .indicativo")) return; // ya hay una lista: se deja como está
    filas.replaceChildren();
    const tr = document.createElement("tr");
    const td = celda("No se pudo cargar el logbook en este momento.");
    td.colSpan = 6;
    tr.appendChild(td);
    filas.appendChild(tr);
  } finally {
    clearTimeout(espera);
  }
}

cargarQsos();
setInterval(cargarQsos, 600000);
})();
