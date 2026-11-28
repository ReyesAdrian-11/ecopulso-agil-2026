import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ParsearCSV, ValidarLecturas } from "../src/core.js";

test("parsea CSV con encabezados, espacios entre comillas y valores cero", () => {
  const filas = ParsearCSV([
    "unidad,fecha,espacio,consumo",
    'kWh,2026-11-28,"Aula, bloque A",0',
  ].join("\n"));

  assert.equal(filas.length, 1);
  assert.equal(filas[0].espacio, "Aula, bloque A");
  assert.equal(filas[0].valor, 0);
});

test("clasifica lectura negativa, faltante y duplicada sin persistirlas", () => {
  const filas = ParsearCSV([
    "unidad,fecha,espacio,consumo",
    "kWh,2026-11-28,Aula 1,12",
    "kWh,2026-11-28,Aula 1,13",
    "LITROS,2026-11-28,Lab A,-2",
    "LITROS,2026-11-28,Lab A,",
  ].join("\n"));

  const resultado = ValidarLecturas(filas);
  assert.equal(resultado.validas.length, 1);
  assert.deepEqual(resultado.errores.map((error) => error.codigo), ["DUPLICADO", "CONSUMO_NEGATIVO", "VALOR_FALTANTE"]);
  assert.deepEqual(resultado.errores.map((error) => error.fila), [3, 4, 5]);
});

test("rechaza CSV sin columnas obligatorias o comillas sin cerrar", () => {
  assert.throws(() => ParsearCSV("fecha,espacio\n2026-11-28,Aula 1"), { codigo: "CSV_ENCABEZADOS" });
  assert.throws(() => ParsearCSV('unidad,fecha,espacio,consumo\nkWh,2026-11-28,"Aula,1'), { codigo: "CSV_COMILLAS" });
});

test("el CSV de ejemplo conserva unidades y casos de calidad intencionales", async () => {
  const archivo = new URL("../data/lecturas_ejemplo.csv", import.meta.url);
  const filas = ParsearCSV(await readFile(archivo, "utf8"));
  const resultado = ValidarLecturas(filas);

  assert.ok(resultado.validas.every((lectura) => lectura.valor >= 0));
  assert.deepEqual(new Set(resultado.validas.map((lectura) => lectura.unidad)), new Set(["kWh", "LITROS"]));
  assert.ok(resultado.validas.some((lectura) => lectura.valor === 0));
  assert.ok(resultado.errores.some((error) => error.codigo === "DUPLICADO"));
  assert.ok(resultado.errores.some((error) => error.codigo === "VALOR_FALTANTE"));
});
