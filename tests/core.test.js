import test from "node:test";
import assert from "node:assert/strict";
import {
  CalcularLineaBase,
  CalcularResumenSemanal,
  CalcularVariacion,
  EsDatoFaltante,
  ValidarLectura,
  ValidarLecturas,
} from "../src/core.js";

const lectura = (fecha, valor, extras = {}) => ({
  unidad: "kWh",
  fecha,
  espacio: "Aula 1",
  valor,
  ...extras,
});

test("rechaza consumo negativo y acepta cero medido", () => {
  assert.throws(() => ValidarLectura(lectura("2026-11-28", -15.5)), { codigo: "CONSUMO_NEGATIVO" });
  assert.equal(ValidarLectura(lectura("2026-11-28", 0)).valor, 0);
});

test("distingue lectura faltante de consumo cero", () => {
  assert.equal(EsDatoFaltante(lectura("2026-11-28", null)), true);
  assert.equal(EsDatoFaltante(lectura("2026-11-28", 0)), false);
  assert.throws(() => ValidarLectura(lectura("2026-11-28", null)), { codigo: "VALOR_FALTANTE" });
});

test("rechaza unidades no admitidas y valores no finitos", () => {
  assert.throws(() => ValidarLectura(lectura("2026-11-28", 12, { unidad: "galones" })), { codigo: "UNIDAD_INVALIDA" });
  assert.throws(() => ValidarLectura(lectura("2026-11-28", Number.POSITIVE_INFINITY)), { codigo: "VALOR_INVALIDO" });
});

test("rechaza duplicados por unidad, fecha y espacio", () => {
  const primera = lectura("2026-11-28", 10);
  const duplicada = lectura("2026-11-28", 20);
  const resultado = ValidarLecturas([primera, duplicada]);
  assert.equal(resultado.validas.length, 1);
  assert.equal(resultado.errores.length, 1);
  assert.equal(resultado.errores[0].codigo, "DUPLICADO");

  const contraExistente = ValidarLecturas([primera], { existentes: [primera] });
  assert.equal(contraExistente.validas.length, 0);
  assert.equal(contraExistente.errores[0].codigo, "DUPLICADO");
});

test("calcula el promedio excluyendo faltantes y mantiene una base cero", () => {
  const lineaBase = CalcularLineaBase([
    lectura("2026-11-27", 10),
    lectura("2026-11-28", null),
    lectura("2026-11-29", 0),
  ]);
  assert.equal(lineaBase.valor, 5);
  assert.equal(lineaBase.cantidad, 2);

  const baseCero = CalcularLineaBase([lectura("2026-11-27", 0), lectura("2026-11-28", 0)]);
  assert.equal(baseCero.valor, 0);
  assert.deepEqual(CalcularVariacion(5, baseCero.valor), {
    diferencia: 5,
    porcentaje: null,
    calculable: false,
    motivo: "Porcentaje no calculable: línea base igual a cero.",
  });
  assert.equal(CalcularLineaBase([lectura("2026-11-28", null)]).valor, null);
});

test("no mezcla unidades en la línea base", () => {
  assert.throws(() => CalcularLineaBase([
    lectura("2026-11-27", 10),
    lectura("2026-11-28", 12, { unidad: "LITROS" }),
  ]), { codigo: "UNIDADES_MIXTAS" });
});

test("resume semana, cobertura, línea base y alerta sin convertir unidades", () => {
  const semanaAnterior = ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22"]
    .map((fecha) => lectura(fecha, 60));
  const semanaActual = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27"]
    .map((fecha) => lectura(fecha, 70));

  const [resumen] = CalcularResumenSemanal([...semanaAnterior, ...semanaActual], {
    espacio: "Aula 1",
    semana: "2026-W48",
    umbrales: { kWh: 300 },
  });

  assert.equal(resumen.consumo, 350);
  assert.equal(resumen.lineaBase, 420);
  assert.equal(resumen.diasRegistrados, 5);
  assert.equal(resumen.completa, false);
  assert.equal(resumen.estado, "exceso");
  assert.match(resumen.mensaje, /kWh/);
});
