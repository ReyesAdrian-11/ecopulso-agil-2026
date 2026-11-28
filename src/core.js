export const UNIDADES_VALIDAS = Object.freeze(["kWh", "LITROS"]);

const UNIDADES = new Set(UNIDADES_VALIDAS);
const DIAS_SEMANA = 7;
const MILISEGUNDOS_DIA = 24 * 60 * 60 * 1000;

export class ErrorEcoPulso extends Error {
  constructor(codigo, mensaje) {
    super(mensaje);
    this.name = "ErrorEcoPulso";
    this.codigo = codigo;
  }
}

export function EsDatoFaltante(lectura) {
  if (lectura == null || typeof lectura !== "object") return true;
  const valor = lectura.valor;
  return valor === null || valor === undefined || (typeof valor === "string" && valor.trim() === "");
}

export function ValidarLectura(lectura) {
  if (lectura == null || typeof lectura !== "object" || Array.isArray(lectura)) {
    throw new ErrorEcoPulso("LECTURA_INVALIDA", "La lectura debe ser un objeto.");
  }

  const espacio = String(lectura.espacio ?? "").trim();
  const fecha = String(lectura.fecha ?? "").trim();
  const unidad = String(lectura.unidad ?? "").trim();

  if (!espacio) throw new ErrorEcoPulso("ESPACIO_FALTANTE", "El espacio es obligatorio.");
  if (!esFechaISOValida(fecha)) throw new ErrorEcoPulso("FECHA_INVALIDA", "La fecha debe ser válida y usar el formato AAAA-MM-DD.");
  if (!UNIDADES.has(unidad)) {
    throw new ErrorEcoPulso("UNIDAD_INVALIDA", `La unidad debe ser ${UNIDADES_VALIDAS.join(" o ")}.`);
  }
  if (EsDatoFaltante(lectura)) {
    throw new ErrorEcoPulso("VALOR_FALTANTE", "El consumo está faltante; no se interpreta como cero.");
  }

  const valor = lectura.valor;
  if (typeof valor !== "number" || !Number.isFinite(valor)) {
    throw new ErrorEcoPulso("VALOR_INVALIDO", "El consumo debe ser un número finito.");
  }
  if (valor < 0) {
    throw new ErrorEcoPulso("CONSUMO_NEGATIVO", "El consumo no puede ser negativo.");
  }

  return { ...lectura, espacio, fecha, unidad, valor };
}

export function ValidarLecturas(lecturas, { existentes = [] } = {}) {
  if (!Array.isArray(lecturas)) {
    throw new ErrorEcoPulso("LOTE_INVALIDO", "Las lecturas deben enviarse como una lista.");
  }

  const claves = new Set(existentes.filter((lectura) => !EsDatoFaltante(lectura)).map(ClaveLectura));
  const validas = [];
  const errores = [];

  lecturas.forEach((entrada, indice) => {
    const fila = Number.isInteger(entrada?.fila) ? entrada.fila : indice + 2;
    try {
      const lectura = ValidarLectura(entrada);
      const clave = ClaveLectura(lectura);
      if (claves.has(clave)) {
        errores.push({
          fila,
          codigo: "DUPLICADO",
          mensaje: "Ya existe una lectura con la misma unidad, fecha y espacio.",
        });
        return;
      }
      claves.add(clave);
      validas.push(lectura);
    } catch (error) {
      errores.push({
        fila,
        codigo: error.codigo ?? "LECTURA_INVALIDA",
        mensaje: error.message,
      });
    }
  });

  return { validas, errores };
}

export function ParsearCSV(contenido) {
  if (typeof contenido !== "string") {
    throw new ErrorEcoPulso("CSV_INVALIDO", "El contenido del CSV debe ser texto.");
  }

  const filas = leerFilasCSV(contenido.replace(/^\uFEFF/, ""));
  if (filas.length < 1) throw new ErrorEcoPulso("CSV_VACIO", "El CSV no contiene encabezados.");

  const encabezados = filas[0].map((valor) => valor.trim().toLowerCase());
  const requeridos = ["unidad", "fecha", "espacio", "consumo"];
  const indices = Object.fromEntries(requeridos.map((nombre) => [nombre, encabezados.indexOf(nombre)]));
  const ausentes = requeridos.filter((nombre) => indices[nombre] < 0);
  if (ausentes.length) {
    throw new ErrorEcoPulso("CSV_ENCABEZADOS", `Faltan encabezados: ${ausentes.join(", ")}.`);
  }

  return filas.slice(1).flatMap((columnas, indice) => {
    if (columnas.every((valor) => valor.trim() === "")) return [];
    if (columnas.length !== encabezados.length) {
      return [{ fila: indice + 2, unidad: "", fecha: "", espacio: "", valor: Number.NaN }];
    }
    const bruto = columnas[indices.consumo].trim();
    return [{
      fila: indice + 2,
      unidad: columnas[indices.unidad].trim(),
      fecha: columnas[indices.fecha].trim(),
      espacio: columnas[indices.espacio].trim(),
      valor: bruto === "" ? null : Number(bruto),
    }];
  });
}

export function CalcularLineaBase(lecturas) {
  if (!Array.isArray(lecturas)) {
    throw new ErrorEcoPulso("SERIE_INVALIDA", "La línea base requiere una lista de lecturas.");
  }

  const registradas = lecturas.filter((lectura) => !EsDatoFaltante(lectura)).map(ValidarLectura);
  if (registradas.length === 0) return { valor: null, unidad: null, cantidad: 0 };

  const unidad = registradas[0].unidad;
  if (registradas.some((lectura) => lectura.unidad !== unidad)) {
    throw new ErrorEcoPulso("UNIDADES_MIXTAS", "No se puede calcular una línea base con unidades distintas.");
  }

  let promedio = 0;
  registradas.forEach((lectura, indice) => {
    promedio += (lectura.valor - promedio) / (indice + 1);
  });
  return { valor: promedio, unidad, cantidad: registradas.length };
}

export function CalcularVariacion(actual, lineaBase) {
  if (!Number.isFinite(actual) || !Number.isFinite(lineaBase)) {
    return { diferencia: null, porcentaje: null, calculable: false, motivo: "Sin datos suficientes." };
  }
  const diferencia = actual - lineaBase;
  if (lineaBase === 0) {
    return { diferencia, porcentaje: null, calculable: false, motivo: "Porcentaje no calculable: línea base igual a cero." };
  }
  return { diferencia, porcentaje: (diferencia / lineaBase) * 100, calculable: true, motivo: null };
}

export function SemanaISO(fecha) {
  if (!esFechaISOValida(fecha)) throw new ErrorEcoPulso("FECHA_INVALIDA", "No se puede calcular la semana de una fecha inválida.");
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const jueves = new Date(Date.UTC(anio, mes - 1, dia));
  jueves.setUTCDate(jueves.getUTCDate() + 3 - ((jueves.getUTCDay() + 6) % 7));
  const primerJueves = new Date(Date.UTC(jueves.getUTCFullYear(), 0, 4));
  primerJueves.setUTCDate(primerJueves.getUTCDate() + 3 - ((primerJueves.getUTCDay() + 6) % 7));
  const numero = 1 + Math.round((jueves - primerJueves) / (7 * MILISEGUNDOS_DIA));
  return `${jueves.getUTCFullYear()}-W${String(numero).padStart(2, "0")}`;
}

export function InicioSemanaISO(semana) {
  const coincidencia = /^(\d{4})-W(\d{2})$/.exec(semana ?? "");
  if (!coincidencia) throw new ErrorEcoPulso("SEMANA_INVALIDA", "La semana debe usar el formato AAAA-Www.");
  const anio = Number(coincidencia[1]);
  const numero = Number(coincidencia[2]);
  if (numero < 1 || numero > 53) throw new ErrorEcoPulso("SEMANA_INVALIDA", "El número de semana no es válido.");

  const cuatroDeEnero = new Date(Date.UTC(anio, 0, 4));
  const lunes = new Date(cuatroDeEnero);
  lunes.setUTCDate(cuatroDeEnero.getUTCDate() - ((cuatroDeEnero.getUTCDay() + 6) % 7) + ((numero - 1) * DIAS_SEMANA));
  const fecha = lunes.toISOString().slice(0, 10);
  if (SemanaISO(fecha) !== semana) throw new ErrorEcoPulso("SEMANA_INVALIDA", "La semana indicada no existe en ese año.");
  return fecha;
}

export function CalcularResumenSemanal(lecturas, { espacio = "Todos", semana, umbrales = {} } = {}) {
  const inicio = InicioSemanaISO(semana);
  const fechaInicio = new Date(`${inicio}T00:00:00.000Z`);
  const grupos = new Map();

  for (const entrada of lecturas) {
    if (EsDatoFaltante(entrada)) continue;
    const lectura = ValidarLectura(entrada);
    if (espacio !== "Todos" && lectura.espacio !== espacio) continue;
    const clave = `${lectura.espacio}\u0000${lectura.unidad}`;
    if (!grupos.has(clave)) grupos.set(clave, { espacio: lectura.espacio, unidad: lectura.unidad, semanas: new Map() });
    const grupo = grupos.get(clave);
    const semanaLectura = SemanaISO(lectura.fecha);
    if (!grupo.semanas.has(semanaLectura)) grupo.semanas.set(semanaLectura, { total: 0, dias: new Set() });
    const periodo = grupo.semanas.get(semanaLectura);
    periodo.total += lectura.valor;
    periodo.dias.add(lectura.fecha);
  }

  return [...grupos.values()].map((grupo) => {
    const periodoActual = grupo.semanas.get(semana);
    const diasRegistrados = periodoActual?.dias.size ?? 0;
    const completa = diasRegistrados === DIAS_SEMANA;
    const diasFaltantes = [];
    for (let indice = 0; indice < DIAS_SEMANA; indice += 1) {
      const fecha = new Date(fechaInicio.getTime() + indice * MILISEGUNDOS_DIA).toISOString().slice(0, 10);
      if (!periodoActual?.dias.has(fecha)) diasFaltantes.push(fecha);
    }

    const semanasPreviasCompletas = [...grupo.semanas.entries()]
      .filter(([claveSemana, periodo]) => claveSemana < semana && periodo.dias.size === DIAS_SEMANA)
      .sort(([semanaA], [semanaB]) => semanaA.localeCompare(semanaB))
      .slice(-4)
      .map(([, periodo]) => ({ espacio: grupo.espacio, fecha: inicio, unidad: grupo.unidad, valor: periodo.total }));
    const lineaBase = CalcularLineaBase(semanasPreviasCompletas);
    const consumoActual = periodoActual ? periodoActual.total : null;
    const variacion = consumoActual !== null && lineaBase.valor !== null
      ? CalcularVariacion(consumoActual, lineaBase.valor)
      : { diferencia: null, porcentaje: null, calculable: false, motivo: "Sin datos suficientes para comparar." };
    const umbral = Number(umbrales[grupo.unidad]);
    let estado = "sin-datos";
    let mensaje = "Sin lecturas registradas para esta semana.";
    if (periodoActual && Number.isFinite(umbral) && consumoActual > umbral) {
      estado = "exceso";
      mensaje = `Total registrado ${formatear(consumoActual)} ${grupo.unidad} > umbral ${formatear(umbral)} ${grupo.unidad}.`;
    } else if (periodoActual && !completa) {
      estado = "pendiente";
      mensaje = "Semana incompleta; se muestran solo los días con lecturas.";
    } else if (periodoActual) {
      estado = "normal";
      mensaje = "Consumo dentro del umbral configurado.";
    }

    return {
      espacio: grupo.espacio,
      unidad: grupo.unidad,
      semana,
      consumo: consumoActual,
      lineaBase: lineaBase.valor,
      cambio: variacion,
      umbral: Number.isFinite(umbral) ? umbral : null,
      diasRegistrados,
      diasEsperados: DIAS_SEMANA,
      diasFaltantes,
      completa,
      estado,
      mensaje,
    };
  }).sort((a, b) => a.espacio.localeCompare(b.espacio) || a.unidad.localeCompare(b.unidad));
}

function ClaveLectura(lectura) {
  return [lectura.unidad, lectura.fecha, lectura.espacio.trim().toLocaleLowerCase("es")].join("\u0000");
}

function esFechaISOValida(fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const fechaUTC = new Date(`${fecha}T00:00:00.000Z`);
  return Number.isFinite(fechaUTC.getTime()) && fechaUTC.toISOString().slice(0, 10) === fecha;
}

function leerFilasCSV(contenido) {
  const filas = [];
  let fila = [];
  let campo = "";
  let dentroDeComillas = false;

  for (let indice = 0; indice < contenido.length; indice += 1) {
    const caracter = contenido[indice];
    if (caracter === '"') {
      if (dentroDeComillas && contenido[indice + 1] === '"') {
        campo += '"';
        indice += 1;
      } else {
        dentroDeComillas = !dentroDeComillas;
      }
    } else if (caracter === "," && !dentroDeComillas) {
      fila.push(campo);
      campo = "";
    } else if ((caracter === "\n" || caracter === "\r") && !dentroDeComillas) {
      if (caracter === "\r" && contenido[indice + 1] === "\n") indice += 1;
      fila.push(campo);
      if (fila.some((valor) => valor.trim() !== "")) filas.push(fila);
      fila = [];
      campo = "";
    } else {
      campo += caracter;
    }
  }

  if (dentroDeComillas) throw new ErrorEcoPulso("CSV_COMILLAS", "El CSV contiene comillas sin cerrar.");
  fila.push(campo);
  if (fila.some((valor) => valor.trim() !== "")) filas.push(fila);
  return filas;
}

function formatear(valor) {
  return new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 }).format(valor);
}
