import { CalcularResumenSemanal, InicioSemanaISO, SemanaISO } from "/core.js";

const elementos = {
  espacios: document.querySelector("#spaceFilter"),
  semana: document.querySelector("#weekFilter"),
  lecturas: document.querySelector("#readingRows"),
  alertas: document.querySelector("#alertList"),
  cobertura: document.querySelector("#coverageList"),
  calidad: document.querySelector("#importQuality"),
  retos: document.querySelector("#challengeRows"),
  retoSelect: document.querySelector("#challengeSelect"),
  carga: document.querySelector("#csvForm"),
  archivo: document.querySelector("#csvFile"),
  cargaFeedback: document.querySelector("#uploadFeedback"),
  cargaEstado: document.querySelector("#uploadStatus"),
  cargaDetalle: document.querySelector("#uploadDetail"),
  cargaErrores: document.querySelector("#uploadErrors"),
  formularioAccion: document.querySelector("#actionForm"),
  fechaAccion: document.querySelector("#actionDate"),
  descripcionAccion: document.querySelector("#actionDescription"),
  estadoAccion: document.querySelector("#actionStatus"),
};

const estado = { lecturas: [], espacios: [], umbrales: {}, rechazosIniciales: [], retos: [], semana: "" };
const numero = new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 });
const fecha = new Intl.DateTimeFormat("es-EC", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

elementos.espacios.addEventListener("change", actualizarPanel);
elementos.semana.addEventListener("change", actualizarPanel);
elementos.carga.addEventListener("submit", importarCSV);
elementos.formularioAccion.addEventListener("submit", registrarAccion);

await cargarDatos();

async function cargarDatos() {
  try {
    const [respuestaLecturas, respuestaRetos] = await Promise.all([
      fetch("/api/lecturas"),
      fetch("/api/retos"),
    ]);
    if (!respuestaLecturas.ok || !respuestaRetos.ok) throw new Error("El servidor no pudo cargar los datos.");
    const datos = await respuestaLecturas.json();
    const retos = await respuestaRetos.json();
    estado.lecturas = datos.lecturas;
    estado.espacios = datos.espacios;
    estado.umbrales = datos.umbrales;
    estado.rechazosIniciales = datos.rechazosIniciales ?? [];
    estado.retos = retos.retos ?? [];

    llenarEspacios();
    llenarRetos();
    if (!elementos.semana.value && estado.lecturas.length) {
      const ultimaFecha = estado.lecturas.reduce((ultima, lectura) => lectura.fecha > ultima ? lectura.fecha : ultima, "");
      elementos.semana.value = SemanaISO(ultimaFecha);
    }
    if (!elementos.fechaAccion.value) elementos.fechaAccion.value = new Date().toISOString().slice(0, 10);
    actualizarPanel();
  } catch (error) {
    elementos.alertas.innerHTML = `<p class="empty-cell">${escapar(error.message)} Revisa que el servidor esté activo.</p>`;
  }
}

function llenarEspacios() {
  const seleccionado = elementos.espacios.value || "Todos";
  elementos.espacios.innerHTML = '<option value="Todos">Todos los espacios</option>'
    + estado.espacios.map((espacio) => `<option value="${escapar(espacio)}">${escapar(espacio)}</option>`).join("");
  elementos.espacios.value = estado.espacios.includes(seleccionado) ? seleccionado : "Todos";
}

function llenarRetos() {
  const seleccionado = elementos.retoSelect.value;
  elementos.retos.innerHTML = estado.retos.length
    ? estado.retos.map((reto) => `<tr>
        <td><strong>${escapar(reto.titulo)}</strong></td>
        <td>${escapar(reto.espacio)}</td>
        <td class="number-cell">${numero.format(reto.meta)} ${escapar(reto.unidad)}</td>
        <td>${reto.acciones.length} ${reto.acciones.length === 1 ? "acción" : "acciones"}</td>
        <td><span class="state-tag">${escapar(reto.estado)}</span></td>
      </tr>`).join("")
    : '<tr><td colspan="5" class="empty-cell">Todavía no hay retos registrados.</td></tr>';

  elementos.retoSelect.innerHTML = '<option value="">Selecciona un reto</option>'
    + estado.retos.map((reto) => `<option value="${escapar(reto.id)}">${escapar(reto.titulo)} · ${escapar(reto.espacio)}</option>`).join("");
  if (estado.retos.some((reto) => reto.id === seleccionado)) elementos.retoSelect.value = seleccionado;
}

function actualizarPanel() {
  const semana = elementos.semana.value;
  if (!semana) return;
  const espacio = elementos.espacios.value || "Todos";
  const resumenes = CalcularResumenSemanal(estado.lecturas, { espacio, semana, umbrales: estado.umbrales });
  const inicio = InicioSemanaISO(semana);
  const inicioDate = new Date(`${inicio}T00:00:00.000Z`);
  const fin = new Date(inicioDate.getTime() + (6 * 24 * 60 * 60 * 1000)).toISOString().slice(0, 10);
  const lecturasSemana = estado.lecturas
    .filter((lectura) => (espacio === "Todos" || lectura.espacio === espacio) && lectura.fecha >= inicio && lectura.fecha <= fin)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.espacio.localeCompare(b.espacio));

  document.querySelector("#weekLabel").textContent = semana;
  document.querySelector("#readingPeriod").textContent = `${fecha.format(new Date(`${inicio}T00:00:00.000Z`))} — ${fecha.format(new Date(`${fin}T00:00:00.000Z`))}`;
  document.querySelector("#readingCount").textContent = numero.format(lecturasSemana.length);
  document.querySelector("#alertCount").textContent = numero.format(resumenes.filter((item) => item.estado === "exceso").length);
  document.querySelector("#spaceCount").textContent = numero.format(new Set(lecturasSemana.map((item) => item.espacio)).size);

  renderizarAlertas(resumenes);
  renderizarCobertura(resumenes);
  renderizarLecturas(lecturasSemana);
  renderizarCalidad();
}

function renderizarAlertas(resumenes) {
  if (!resumenes.length) {
    elementos.alertas.innerHTML = '<p class="empty-cell">Sin espacios ni lecturas para mostrar. Importa un CSV para empezar.</p>';
    return;
  }
  elementos.alertas.innerHTML = resumenes.map((item) => {
    const valor = item.consumo === null ? "Sin datos" : `${numero.format(item.consumo)} <small>${escapar(item.unidad)}</small>`;
    const base = item.lineaBase === null
      ? "Sin línea base comparable todavía."
      : `Línea base semanal: ${numero.format(item.lineaBase)} ${escapar(item.unidad)}${item.cambio.calculable ? ` · Variación ${numero.format(item.cambio.porcentaje)} %` : ` · ${escapar(item.cambio.motivo)}`}`;
    return `<article class="alert-card ${escapar(item.estado)}">
      <div><p class="alert-title">${escapar(item.espacio)} · ${escapar(item.unidad)}</p><p class="alert-detail">${escapar(item.mensaje)} ${escapar(base)}</p></div>
      <span class="alert-value">${valor}</span>
    </article>`;
  }).join("");
}

function renderizarCobertura(resumenes) {
  elementos.cobertura.innerHTML = resumenes.length
    ? resumenes.map((item) => {
      const detalle = item.diasFaltantes.length
        ? `Sin lectura: ${item.diasFaltantes.map((dia) => fecha.format(new Date(`${dia}T00:00:00.000Z`))).join(", ")}`
        : "Semana completa";
      return `<div class="coverage-row"><span>${escapar(item.espacio)} · ${escapar(item.unidad)}<br><small>${escapar(detalle)}</small></span><strong>${item.diasRegistrados}/${item.diasEsperados} días</strong></div>`;
    }).join("")
    : '<p class="muted">Sin cobertura que calcular.</p>';
}

function renderizarLecturas(lecturas) {
  elementos.lecturas.innerHTML = lecturas.length
    ? lecturas.map((lectura) => `<tr>
        <td>${fecha.format(new Date(`${lectura.fecha}T00:00:00.000Z`))}</td>
        <td>${escapar(lectura.espacio)}</td>
        <td><span class="resource-tag">${escapar(lectura.unidad)}</span></td>
        <td class="number-cell">${numero.format(lectura.valor)}</td>
        <td><span class="state-tag">${lectura.valor === 0 ? "Cero medido" : "Registrada"}</span></td>
      </tr>`).join("")
    : '<tr><td colspan="5" class="empty-cell">Sin datos en esta semana. La ausencia no se interpreta como consumo cero.</td></tr>';
}

function renderizarCalidad() {
  const rechazos = estado.rechazosIniciales.length;
  elementos.calidad.textContent = rechazos
    ? `El CSV de ejemplo contiene ${rechazos} fila(s) de demostración rechazadas por faltante o duplicado. Las lecturas cero siguen siendo válidas.`
    : "No se detectaron rechazos en la carga inicial.";
}

async function importarCSV(evento) {
  evento.preventDefault();
  const archivo = elementos.archivo.files?.[0];
  if (!archivo) return;
  if (archivo.size > 5 * 1024 * 1024) {
    mostrarResultadoIngesta("error", "✕ No se pudo procesar el archivo.", "El archivo supera el límite de 5 MB.");
    return;
  }

  mostrarResultadoIngesta("loading", "Validando archivo…", "Estamos revisando las lecturas del CSV.");
  elementos.cargaFeedback.setAttribute("aria-busy", "true");
  try {
    const respuesta = await fetch("/api/lecturas/csv", {
      method: "POST",
      headers: { "Content-Type": "text/csv; charset=utf-8" },
      body: await archivo.text(),
    });
    const resultado = await respuesta.json();
    if (!respuesta.ok && respuesta.status !== 422) throw new Error(resultado.error ?? "No se pudo importar el CSV.");
    const errores = resultado.errores ?? [];
    if (resultado.rechazadas === 0 && resultado.importadas > 0) {
      mostrarResultadoIngesta(
        "success",
        `✓ ¡Ingesta exitosa! Se procesaron correctamente ${resultado.importadas} lectura(s).`,
        "Las métricas del panel y las alertas semanales han sido actualizadas.",
      );
    } else if (resultado.rechazadas > 0) {
      mostrarResultadoIngesta(
        "warning",
        `⚠ Ingesta completada con observaciones: ${resultado.importadas} lectura(s) importada(s), ${resultado.rechazadas} fila(s) rechazada(s).`,
        "Revisa el detalle de cada fila rechazada; las lecturas válidas sí se conservaron.",
        errores,
      );
    } else {
      mostrarResultadoIngesta(
        "error",
        "⚠ No se encontraron lecturas para importar.",
        "El CSV no contenía filas de datos.",
      );
    }
    elementos.carga.reset();
    await cargarDatos();
  } catch (error) {
    mostrarResultadoIngesta("error", "✕ No se pudo completar la ingesta.", error.message);
  } finally {
    elementos.cargaFeedback.removeAttribute("aria-busy");
  }
}

function mostrarResultadoIngesta(tipo, titulo, detalle, errores = []) {
  elementos.cargaFeedback.className = `upload-feedback ${tipo}`;
  elementos.cargaFeedback.hidden = false;
  elementos.cargaEstado.textContent = titulo;
  elementos.cargaDetalle.textContent = detalle;
  elementos.cargaErrores.replaceChildren();

  errores.forEach((error) => {
    const item = document.createElement("li");
    item.textContent = `Fila ${error.fila}: ${motivoRechazo(error)}`;
    elementos.cargaErrores.append(item);
  });
}

function motivoRechazo(error) {
  switch (error.codigo) {
    case "DUPLICADO":
      return "Rechazada por duplicado (misma fecha, unidad y espacio).";
    case "CONSUMO_NEGATIVO":
      return "Rechazada por consumo negativo (< 0).";
    case "VALOR_FALTANTE":
      return "Rechazada por dato faltante.";
    default:
      return `Rechazada: ${error.mensaje ?? "motivo no especificado por el servidor."}`;
  }
}

async function registrarAccion(evento) {
  evento.preventDefault();
  const retoId = elementos.retoSelect.value;
  if (!retoId) return;
  elementos.estadoAccion.textContent = "Guardando acción…";
  try {
    const respuesta = await fetch(`/api/retos/${encodeURIComponent(retoId)}/acciones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fecha: elementos.fechaAccion.value, descripcion: elementos.descripcionAccion.value }),
    });
    const resultado = await respuesta.json();
    if (!respuesta.ok) throw new Error(resultado.error ?? "No se pudo registrar la acción.");
    estado.retos = estado.retos.map((reto) => reto.id === resultado.reto.id ? resultado.reto : reto);
    llenarRetos();
    elementos.descripcionAccion.value = "";
    elementos.estadoAccion.textContent = "Acción registrada en el historial del reto.";
  } catch (error) {
    elementos.estadoAccion.textContent = error.message;
  }
}

function escapar(valor) {
  return String(valor).replace(/[&<>"']/g, (caracter) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[caracter]);
}
