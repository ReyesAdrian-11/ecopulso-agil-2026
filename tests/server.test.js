import test from "node:test";
import assert from "node:assert/strict";
import { createEcoPulsoServer } from "../server.mjs";

async function iniciarServidor(t, opciones = {}) {
  const servidor = createEcoPulsoServer({
    lecturasIniciales: [],
    erroresIniciales: [],
    retosIniciales: [],
    ...opciones,
  });
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve, reject) => {
    servidor.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${servidor.address().port}`;
}

test("sirve la interfaz y responde al estado del servidor", async (t) => {
  const base = await iniciarServidor(t);
  const [pagina, salud, app, estilos, nucleo, ejemplo] = await Promise.all([
    fetch(base),
    fetch(`${base}/api/health`),
    fetch(`${base}/app.js`),
    fetch(`${base}/styles.css`),
    fetch(`${base}/core.js`),
    fetch(`${base}/api/ejemplo.csv`),
  ]);

  assert.equal(pagina.status, 200);
  assert.match(await pagina.text(), /EcoPulso/);
  assert.deepEqual(await salud.json(), { estado: "ok", servicio: "EcoPulso" });
  assert.match(await app.text(), /CalcularResumenSemanal/);
  assert.match(await estilos.text(), /\.hero/);
  assert.match(await nucleo.text(), /ValidarLecturas/);
  assert.match(await ejemplo.text(), /unidad,fecha,espacio,consumo/);
});

test("importa filas CSV válidas y reporta duplicados, negativos y faltantes", async (t) => {
  const base = await iniciarServidor(t);
  const csv = [
    "unidad,fecha,espacio,consumo",
    "kWh,2026-11-28,Aula 1,12",
    "kWh,2026-11-28,Aula 1,13",
    "LITROS,2026-11-28,Lab A,-2",
    "LITROS,2026-11-29,Lab A,",
  ].join("\n");

  const respuesta = await fetch(`${base}/api/lecturas/csv`, {
    method: "POST",
    headers: { "Content-Type": "text/csv; charset=utf-8" },
    body: csv,
  });
  const resultado = await respuesta.json();
  assert.equal(respuesta.status, 201);
  assert.equal(resultado.importadas, 1);
  assert.equal(resultado.rechazadas, 3);
  assert.deepEqual(resultado.errores.map((error) => error.codigo), ["DUPLICADO", "CONSUMO_NEGATIVO", "VALOR_FALTANTE"]);

  const listado = await fetch(`${base}/api/lecturas`).then((response) => response.json());
  assert.equal(listado.lecturas.length, 1);
  assert.equal(listado.lecturas[0].valor, 12);
});

test("rechaza un duplicado frente a una lectura ya guardada", async (t) => {
  const base = await iniciarServidor(t);
  const lectura = { unidad: "kWh", fecha: "2026-11-28", espacio: "Aula 1", valor: 7 };
  const primera = await fetch(`${base}/api/lecturas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lecturas: [lectura] }),
  });
  const duplicada = await fetch(`${base}/api/lecturas`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lecturas: [lectura] }),
  });

  assert.equal(primera.status, 201);
  assert.equal(duplicada.status, 422);
  assert.equal((await duplicada.json()).errores[0].codigo, "DUPLICADO");
});

test("registra una acción dentro de un reto existente", async (t) => {
  const base = await iniciarServidor(t, {
    retosIniciales: [{ id: "R-1", titulo: "Apagar equipos", espacio: "Aula 1", meta: 40, unidad: "kWh", estado: "En curso", acciones: [] }],
  });
  const respuesta = await fetch(`${base}/api/retos/R-1/acciones`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fecha: "2026-11-28", descripcion: "Desconectar equipos al salir" }),
  });

  assert.equal(respuesta.status, 201);
  const resultado = await respuesta.json();
  assert.equal(resultado.reto.acciones.length, 1);
  assert.equal(resultado.reto.acciones[0].descripcion, "Desconectar equipos al salir");
});
