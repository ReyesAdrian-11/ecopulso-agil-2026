package ecopulso

import "errors"

var (
	ErrConsumoNegativo = errors.New("el consumo no puede ser negativo")
	ErrLecturaDuplicada = errors.New("la lectura ya existe para esa unidad, fecha y espacio")
)

// Lectura identifica un consumo; nil representa un dato faltante y 0 un cero medido.
type Lectura struct {
	Unidad  string
	Fecha   string
	Espacio string
	Consumo *float64
}

// ValidarConsumo rechaza valores negativos y permite el cero.
func ValidarConsumo(consumo float64) error {
	if consumo < 0 {
		return ErrConsumoNegativo
	}
	return nil
}

// ValidarLectura comprueba tanto el valor como la unicidad de su clave natural.
func ValidarLectura(lectura Lectura, existentes []Lectura) error {
	if lectura.Consumo != nil {
		if err := ValidarConsumo(*lectura.Consumo); err != nil {
			return err
		}
	}
	for _, existente := range existentes {
		if lectura.Unidad == existente.Unidad && lectura.Fecha == existente.Fecha && lectura.Espacio == existente.Espacio {
			return ErrLecturaDuplicada
		}
	}
	return nil
}

// CalculoLineaBase devuelve el porcentaje de variación cuando la base es distinta de cero.
// El segundo resultado es false para una base cero, evitando una división inválida.
func CalculoLineaBase(consumo, lineaBase float64) (porcentaje float64, calculable bool) {
	if lineaBase == 0 {
		return 0, false
	}
	return (consumo - lineaBase) / lineaBase * 100, true
}

// TieneConsumo distingue una lectura medida en cero de la ausencia de lectura.
func TieneConsumo(lectura Lectura) bool {
	return lectura.Consumo != nil
}
