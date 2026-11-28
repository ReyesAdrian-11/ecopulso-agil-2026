package consumo

import (
	"errors"
	"fmt"
	"math"
	"time"
)

const (
	// UnidadKWh identifica el consumo de energía eléctrica en kilovatios-hora.
	UnidadKWh = "kWh"
	// UnidadLitros identifica el volumen de agua en litros.
	UnidadLitros = "LITROS"
)

var (
	// ErrValorFaltante indica que la lectura no contiene un valor registrado.
	ErrValorFaltante = errors.New("el valor de consumo es faltante")
	// ErrConsumoNegativo indica que una lectura contiene un consumo menor que cero.
	ErrConsumoNegativo = errors.New("el consumo no puede ser negativo")
	// ErrConsumoNoFinito indica que el consumo es NaN o infinito.
	ErrConsumoNoFinito = errors.New("el consumo debe ser un número finito")
	// ErrUnidadInvalida indica que la unidad no está en el catálogo admitido.
	ErrUnidadInvalida = errors.New("la unidad de consumo no es válida")
	// ErrSinLecturas indica que no hay valores registrados para promediar.
	ErrSinLecturas = errors.New("no hay lecturas registradas para calcular la línea base")
	// ErrUnidadesMixtas indica que una serie contiene unidades incompatibles.
	ErrUnidadesMixtas = errors.New("no se puede calcular una línea base con unidades distintas")
	// ErrLecturaDuplicada indica que se repite unidad, fecha y espacio.
	ErrLecturaDuplicada = errors.New("lectura duplicada para la misma unidad, fecha y espacio")
)

// LecturaConsumo representa una lectura de consumo asociada a un espacio y fecha.
// Valor es un puntero para distinguir una lectura faltante (nil) de un consumo cero.
type LecturaConsumo struct {
	ID      string
	Espacio string
	Fecha   time.Time
	Valor   *float64
	Unidad  string
}

// EsDatoFaltante informa si la lectura carece de un valor registrado.
func EsDatoFaltante(lectura LecturaConsumo) bool {
	return lectura.Valor == nil
}

// ValidarLectura comprueba que la lectura tenga valor no negativo y unidad admitida.
func ValidarLectura(lectura LecturaConsumo) error {
	if EsDatoFaltante(lectura) {
		return ErrValorFaltante
	}

	valor := *lectura.Valor
	if valor < 0 {
		return ErrConsumoNegativo
	}
	if math.IsNaN(valor) || math.IsInf(valor, 0) {
		return ErrConsumoNoFinito
	}
	if !unidadValida(lectura.Unidad) {
		return fmt.Errorf("%w: %q", ErrUnidadInvalida, lectura.Unidad)
	}

	return nil
}

// ValidarLecturas valida una colección y rechaza claves repetidas de unidad, fecha y espacio.
func ValidarLecturas(lecturas []LecturaConsumo) error {
	type claveLectura struct {
		unidad  string
		fecha   string
		espacio string
	}

	indices := make(map[claveLectura]int, len(lecturas))
	for indice, lectura := range lecturas {
		if err := ValidarLectura(lectura); err != nil {
			return fmt.Errorf("lectura %d (%s): %w", indice, lectura.ID, err)
		}

		clave := claveLectura{
			unidad:  lectura.Unidad,
			fecha:   lectura.Fecha.Format("2006-01-02"),
			espacio: lectura.Espacio,
		}
		if indiceAnterior, existe := indices[clave]; existe {
			return fmt.Errorf("%w: índices %d y %d", ErrLecturaDuplicada, indiceAnterior, indice)
		}
		indices[clave] = indice
	}

	return nil
}

// CalcularLineaBase devuelve el promedio de los valores registrados.
// Omite lecturas faltantes, pero no las interpreta como consumos cero.
// Si no hay valores registrados, devuelve ErrSinLecturas. Las unidades deben coincidir.
func CalcularLineaBase(lecturas []LecturaConsumo) (float64, error) {
	var promedio float64
	var cantidad int
	unidadBase := ""

	for indice, lectura := range lecturas {
		if EsDatoFaltante(lectura) {
			continue
		}
		if err := ValidarLectura(lectura); err != nil {
			return 0, fmt.Errorf("lectura %d (%s): %w", indice, lectura.ID, err)
		}
		if unidadBase == "" {
			unidadBase = lectura.Unidad
		} else if lectura.Unidad != unidadBase {
			return 0, fmt.Errorf("%w: %q y %q", ErrUnidadesMixtas, unidadBase, lectura.Unidad)
		}

		cantidad++
		valor := *lectura.Valor
		// Promedio incremental para evitar que la suma intermedia desborde float64.
		promedio += (valor - promedio) / float64(cantidad)
	}

	if cantidad == 0 {
		return 0, ErrSinLecturas
	}
	return promedio, nil
}

func unidadValida(unidad string) bool {
	return unidad == UnidadKWh || unidad == UnidadLitros
}
