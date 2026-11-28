import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ParsearCSV, ValidarLecturas } from "./src/core.js";

const raiz = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(raiz, "web");
const distDir = resolve(raiz, "dist");
const tiposContenido = {
  ".css": "text/css; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

const retosEjemplo = [
  {
    id: "RETO-01",
    espacio: "Aula Verde - 101",
    titulo: "Apaguemos equipos al terminar la jornada",
    meta: 340,
    unidad: "kWh",
    estado: "En curso",
    acciones: [{ fecha: "2026-11-25", descripcion: "Señalética junto a los interruptores", autor: "Comunidad estudiantil" }],
  },
  {
    id: "RETO-02",
    espacio: "Laboratorio de Biología",
    titulo: "Cuidemos el uso de agua en prácticas",
    meta: 580,
    unidad: "LITROS",
    estado: "En curso",
    acciones: [{ fecha: "2026-11-26", descripcion: "Revisión de llaves al cierre", autor: "Responsable de espacio" }],
  },
  {
    id: "RETO-03",
    espacio: "Aula Verde - 101",
    titulo: "Semana de consumo consciente",
    meta: 360,
    unidad: "kWh",
    estado: "En seguimiento",
    acciones: [],
  },
];

export function createEcoPulsoServer(opciones = {}) {
  const umbrales = opciones.umbrales ?? {
    kWh: numeroNoNegativo(process.env.UMBRAL_KWH, 350),
    LITROS: numeroNoNegativo(process.env.UMBRAL_LITROS, 600),
  };
  const semilla = opciones.lecturasIniciales === undefined ? cargarSemilla() : { validas: opciones.lecturasIniciales, errores: [] };
  const lecturas = semilla.validas.map((lectura, indice) => ({ ...lectura, id: lectura.id ?? `EJ-${String(indice + 1).padStart(3, "0")}` }));
  const rechazosIniciales = opciones.erroresIniciales ?? semilla.errores;
  const retos = structuredClone(opciones.retosIniciales ?? retosEjemplo);
  const directorioPublico = resolve(opciones.publicDir ?? (
    process.env.NODE_ENV === "production" && existsSync(resolve(distDir, "index.html")) ? distDir : webDir
  ));
  let secuencia = lecturas.length + 1;

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    try {
      if (req.method === "GET" && url.pathname === "/api/health") {
        return enviarJSON(res, 200, { estado: "ok", servicio: "EcoPulso" });
      }

      if (req.method === "GET" && url.pathname === "/api/ejemplo.csv") {
        return servirArchivo(res, resolve(raiz, "data/lecturas_ejemplo.csv"));
      }

      if (req.method === "GET" && url.pathname === "/api/lecturas") {
        const espacios = [...new Set(lecturas.map((lectura) => lectura.espacio))].sort();
        return enviarJSON(res, 200, { lecturas, espacios, umbrales, rechazosIniciales });
      }

      if (req.method === "GET" && url.pathname === "/api/retos") {
        return enviarJSON(res, 200, { retos });
      }

      if (req.method === "POST" && url.pathname === "/api/lecturas/csv") {
        const contenido = await leerCuerpo(req, 5 * 1024 * 1024);
        const filas = ParsearCSV(contenido);
        return registrarLecturas(res, filas);
      }

      if (req.method === "POST" && url.pathname === "/api/lecturas") {
        const texto = await leerCuerpo(req, 1024 * 1024);
        let cuerpo;
        try {
          cuerpo = JSON.parse(texto);
        } catch {
          return enviarJSON(res, 400, { error: "El cuerpo debe contener JSON válido." });
        }
        const filas = Array.isArray(cuerpo) ? cuerpo : cuerpo?.lecturas;
        if (!Array.isArray(filas)) return enviarJSON(res, 400, { error: "Envía una lista de lecturas." });
        return registrarLecturas(res, filas);
      }

      const rutaAccion = /^\/api\/retos\/([^/]+)\/acciones$/.exec(url.pathname);
      if (req.method === "POST" && rutaAccion) {
        const texto = await leerCuerpo(req, 64 * 1024);
        let cuerpo;
        try {
          cuerpo = JSON.parse(texto);
        } catch {
          return enviarJSON(res, 400, { error: "El cuerpo debe contener JSON válido." });
        }
        const reto = retos.find((item) => item.id === decodeURIComponent(rutaAccion[1]));
        if (!reto) return enviarJSON(res, 404, { error: "No se encontró el reto." });
        const fecha = String(cuerpo.fecha ?? "").trim();
        const descripcion = String(cuerpo.descripcion ?? "").trim();
        const autor = String(cuerpo.autor ?? "Comunidad estudiantil").trim();
        if (!fechaValida(fecha) || !descripcion) {
          return enviarJSON(res, 400, { error: "Indica una fecha válida y describe la acción." });
        }
        const accion = { fecha, descripcion: descripcion.slice(0, 300), autor: autor.slice(0, 100) };
        reto.acciones.push(accion);
        return enviarJSON(res, 201, { reto, accion });
      }

      if (req.method !== "GET") {
        if (url.pathname.startsWith("/api/")) return enviarJSON(res, 404, { error: "Ruta API no encontrada." });
        res.writeHead(405, { Allow: "GET" });
        return res.end("Método no permitido.");
      }

      if (url.pathname === "/core.js" && directorioPublico === webDir) {
        return servirArchivo(res, resolve(raiz, "src/core.js"));
      }
      return await servirEstatico(req, res, url.pathname, directorioPublico);
    } catch (error) {
      const status = error.status ?? (error.codigo?.startsWith("CSV_") ? 400 : 500);
      const mensaje = status >= 500 ? "Error interno al procesar la solicitud." : error.message;
      return enviarJSON(res, status, { error: mensaje, codigo: error.codigo ?? "ERROR_INTERNO" });
    }

    function registrarLecturas(respuesta, filas) {
      const resultado = ValidarLecturas(filas, { existentes: lecturas });
      const nuevas = resultado.validas.map((lectura) => ({ ...lectura, id: lectura.id ?? `L-${String(secuencia++).padStart(5, "0")}` }));
      lecturas.push(...nuevas);
      const estado = nuevas.length === 0 && resultado.errores.length > 0 ? 422 : 201;
      return enviarJSON(respuesta, estado, {
        importadas: nuevas.length,
        rechazadas: resultado.errores.length,
        errores: resultado.errores,
        lecturas,
      });
    }
  });
}

function cargarSemilla() {
  const archivo = resolve(raiz, "data/lecturas_ejemplo.csv");
  const filas = ParsearCSV(readFileSync(archivo, "utf8"));
  return ValidarLecturas(filas);
}

async function leerCuerpo(req, limite) {
  const partes = [];
  let total = 0;
  for await (const parte of req) {
    total += parte.length;
    if (total > limite) {
      const error = new Error("El archivo supera el tamaño máximo permitido.");
      error.status = 413;
      throw error;
    }
    partes.push(parte);
  }
  return Buffer.concat(partes).toString("utf8");
}

async function servirEstatico(req, res, ruta, directorioPublico) {
  let decodificada;
  try {
    decodificada = decodeURIComponent(ruta);
  } catch {
    return enviarJSON(res, 400, { error: "La ruta solicitada no es válida." });
  }
  const relativa = decodificada === "/" ? "index.html" : decodificada.replace(/^\/+/, "");
  const archivo = resolve(directorioPublico, relativa);
  if (archivo !== directorioPublico && !archivo.startsWith(directorioPublico + sep)) {
    return enviarJSON(res, 403, { error: "Ruta no permitida." });
  }
  return servirArchivo(res, archivo);
}

async function servirArchivo(res, archivo) {
  try {
    const contenido = await readFile(archivo);
    const tipo = tiposContenido[extname(archivo)] ?? "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": tipo,
      "Content-Length": contenido.length,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache",
    });
    return res.end(contenido);
  } catch (error) {
    if (error.code === "ENOENT") return enviarJSON(res, 404, { error: "Recurso no encontrado." });
    throw error;
  }
}

function enviarJSON(res, status, cuerpo) {
  const contenido = Buffer.from(JSON.stringify(cuerpo));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": contenido.length,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  return res.end(contenido);
}

function numeroNoNegativo(valor, respaldo) {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0 ? numero : respaldo;
}

function fechaValida(fecha) {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha)
    && Number.isFinite(Date.parse(`${fecha}T00:00:00.000Z`))
    && new Date(`${fecha}T00:00:00.000Z`).toISOString().slice(0, 10) === fecha;
}

const ejecutable = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : "";
if (ejecutable === import.meta.url) {
  const puerto = numeroNoNegativo(process.env.PORT, 3000);
  const servidor = createEcoPulsoServer();
  servidor.listen(puerto, "0.0.0.0", () => {
    console.log(`EcoPulso disponible en http://localhost:${puerto}`);
  });
}
