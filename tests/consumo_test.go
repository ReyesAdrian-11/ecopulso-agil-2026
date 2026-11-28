package tests

import (
	"errors"
	"testing"

	ecopulso "github.com/ReyesAdrian-11/ecopulso-agil-2026"
)

// Transición TDD: RED — estos casos definieron el comportamiento requerido;
// GREEN — la implementación actual satisface las cuatro regresiones.
func TestValidarConsumo_NegativoRechazado(t *testing.T) {
	if err := ecopulso.ValidarConsumo(-0.01); !errors.Is(err, ecopulso.ErrConsumoNegativo) {
		t.Fatalf("se esperaba rechazo de consumo negativo; error recibido: %v", err)
	}
}

func TestValidarConsumo_DuplicadoRechazado(t *testing.T) {
	valor := 12.5
	existente := ecopulso.Lectura{Unidad: "kWh", Fecha: "2026-11-01", Espacio: "Lab A", Consumo: &valor}
	nueva := existente
	nueva.Consumo = ptr(20)
	if err := ecopulso.ValidarLectura(nueva, []ecopulso.Lectura{existente}); !errors.Is(err, ecopulso.ErrLecturaDuplicada) {
		t.Fatalf("se esperaba rechazo de duplicado; error recibido: %v", err)
	}
}

func TestCalculoLineaBase_CeroSinDivisionInvalida(t *testing.T) {
	porcentaje, calculable := ecopulso.CalculoLineaBase(10, 0)
	if calculable || porcentaje != 0 {
		t.Fatalf("para una línea base cero se esperaba cálculo no disponible y resultado seguro; got (%v, %v)", porcentaje, calculable)
	}
}

func TestDiferenciarFaltanteDeConsumoCero(t *testing.T) {
	cero := float64(0)
	medidoCero := ecopulso.Lectura{Consumo: &cero}
	faltante := ecopulso.Lectura{}
	if !ecopulso.TieneConsumo(medidoCero) {
		t.Fatal("un cero medido debe contar como consumo presente")
	}
	if ecopulso.TieneConsumo(faltante) {
		t.Fatal("una lectura nil debe identificarse como faltante")
	}
}

func ptr(v float64) *float64 { return &v }
