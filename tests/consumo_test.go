package consumo_test

import (
	"errors"
	"testing"
	"time"

	consumo "github.com/ReyesAdrian-11/ecopulso-agil-2026/src"
)

/*
Fases TDD:
RED: el primer go test ./tests/... falló al compilar porque aún no existían
ValidarLecturas ni ErrLecturaDuplicada.
GREEN: después de implementar la regla, go test ./tests/... pasó correctamente.
*/

func TestValidarConsumo_NegativoRechazado(t *testing.T) {
	lectura := consumo.LecturaConsumo{
		ID:      "lectura-negativa",
		Espacio: "Aula 1",
		Fecha:   time.Date(2026, time.November, 27, 0, 0, 0, 0, time.UTC),
		Valor:   puntero(-15.5),
		Unidad:  consumo.UnidadKWh,
	}

	err := consumo.ValidarLectura(lectura)
	if !errors.Is(err, consumo.ErrConsumoNegativo) {
		t.Fatalf("se esperaba ErrConsumoNegativo, se obtuvo %v", err)
	}
}

func TestValidarConsumo_DuplicadoRechazado(t *testing.T) {
	primera := consumo.LecturaConsumo{
		ID:      "lectura-1",
		Espacio: "Laboratorio A",
		Fecha:   time.Date(2026, time.November, 27, 8, 0, 0, 0, time.UTC),
		Valor:   puntero(15.5),
		Unidad:  consumo.UnidadKWh,
	}
	duplicada := primera
	duplicada.ID = "lectura-2"
	duplicada.Fecha = time.Date(2026, time.November, 27, 18, 0, 0, 0, time.UTC)

	err := consumo.ValidarLecturas([]consumo.LecturaConsumo{primera, duplicada})
	if !errors.Is(err, consumo.ErrLecturaDuplicada) {
		t.Fatalf("se esperaba ErrLecturaDuplicada, se obtuvo %v", err)
	}
}

func TestCalculoLineaBase_CeroSinDivisionInvalida(t *testing.T) {
	lecturas := []consumo.LecturaConsumo{
		{ID: "cero-1", Espacio: "Aula 1", Valor: puntero(0), Unidad: consumo.UnidadKWh},
		{ID: "cero-2", Espacio: "Aula 1", Valor: puntero(0), Unidad: consumo.UnidadKWh},
	}

	promedio, err := consumo.CalcularLineaBase(lecturas)
	if err != nil {
		t.Fatalf("no se esperaba error al promediar ceros: %v", err)
	}
	if promedio != 0.0 {
		t.Fatalf("se esperaba una línea base 0.0, se obtuvo %v", promedio)
	}
}

func TestDiferenciarFaltanteDeConsumoCero(t *testing.T) {
	faltante := consumo.LecturaConsumo{Unidad: consumo.UnidadKWh}
	cero := consumo.LecturaConsumo{Valor: puntero(0.0), Unidad: consumo.UnidadKWh}

	if !consumo.EsDatoFaltante(faltante) {
		t.Fatal("se esperaba identificar el valor nil como dato faltante")
	}
	if consumo.EsDatoFaltante(cero) {
		t.Fatal("el consumo 0.0 no debe identificarse como faltante")
	}
	if err := consumo.ValidarLectura(faltante); !errors.Is(err, consumo.ErrValorFaltante) {
		t.Fatalf("se esperaba ErrValorFaltante, se obtuvo %v", err)
	}
	if err := consumo.ValidarLectura(cero); err != nil {
		t.Fatalf("el consumo 0.0 debe ser válido: %v", err)
	}
}

func puntero(valor float64) *float64 {
	return &valor
}
