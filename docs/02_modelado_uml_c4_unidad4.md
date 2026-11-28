# EcoPulso — Modelado UML y C4

**Proyecto:** EcoPulso (IS-505)  
**Unidad:** 4 — Portafolio de Modelado  
**Rama:** `integracion/ecopulso`

## 1. Alcance y decisiones de modelado

Este documento traduce las historias de usuario del MVP a una vista estática,
dinámica y de arquitectura. El dominio conserva las unidades de medida en todos
los cálculos, identifica una lectura por la clave
`unidad + fecha + espacio`, y distingue una lectura faltante de un consumo
explícito igual a cero.

Las validaciones de negocio se ejecutan en el backend, aunque la interfaz
realice validaciones preliminares. Una alerta solo se evalúa cuando el periodo
semanal tiene datos suficientes y la regla pertenece al mismo espacio y unidad
de la lectura.

## 2. Diagrama de clases UML

### 2.1 Descripción

- `Espacio` agrupa las lecturas, reglas y retos de un aula o laboratorio.
- `LecturaConsumo` representa un consumo diario no negativo y conserva su
  unidad, fecha y espacio.
- `ReglaAlerta` define el umbral semanal por espacio y unidad.
- `AlertaGenerada` registra el resultado de evaluar una regla, incluyendo la
  explicación visible para el usuario.
- `RetoAhorro` establece una meta para un espacio y periodo.
- `AccionPropuesta` registra la contribución de un estudiante a un reto.

### 2.2 Diagrama

```mermaid
classDiagram
    class Espacio {
        +UUID id
        +String nombre
        +String ubicacion
        +String estado
        +registrarLectura(lectura: LecturaConsumo)
        +configurarRegla(regla: ReglaAlerta)
        +crearReto(reto: RetoAhorro)
    }

    class LecturaConsumo {
        +String ID
        +String Espacio
        +time.Time Fecha
        +*float64 Valor
        +String Unidad
    }

    class consumo {
        +ValidarLectura()
        +ValidarLecturas()
        +EsDatoFaltante()
        +CalcularLineaBase()
        +ErrConsumoNegativo
    }

    consumo ..> LecturaConsumo : funciones públicas del paquete

    class ReglaAlerta {
        +UUID id
        +String unidad
        +Decimal umbralSemanal
        +Boolean activa
        +String Espacio
        +validarUmbral() Boolean
        +evaluarUmbral(totalSemanal: Decimal, semana: String) Boolean
    }

    class AlertaGenerada {
        +UUID id
        +String semana
        +Decimal consumoObservado
        +Decimal umbral
        +String unidad
        +String estado
        +String explicacionRegla
        +DateTime fechaGeneracion
        +evaluar() Boolean
        +asociarAccion(accion: AccionPropuesta)
        +resolver()
    }

    class RetoAhorro {
        +UUID id
        +String periodoInicio
        +String periodoFin
        +String unidad
        +Decimal metaConsumo
        +String estado
        +calcularAvance(consumoObservado: Decimal) Decimal
        +registrarAccion(accion: AccionPropuesta)
        +evaluarMeta(consumoObservado: Decimal) Boolean
    }

    class AccionPropuesta {
        +UUID id
        +Date fecha
        +String descripcion
        +String autor
        +UUID retoId
        +registrar()
    }

    Espacio "1" --> "0..*" LecturaConsumo : contiene
    Espacio "1" --> "0..*" ReglaAlerta : configura
    Espacio "1" --> "0..*" RetoAhorro : propone
    ReglaAlerta "1" --> "0..*" AlertaGenerada : produce
    AlertaGenerada "1" --> "1" ReglaAlerta : aplica
    AlertaGenerada "0..*" --> "0..*" LecturaConsumo : consolida
    RetoAhorro "1" --> "0..*" AccionPropuesta : registra
    AlertaGenerada "1" --> "0..*" AccionPropuesta : motiva
```

## 3. Diagrama de secuencia UML

### 3.1 Flujo de carga y alerta

El cliente envía un archivo o captura manual al controlador. El servicio valida
estructura, valores y duplicidad antes de persistir. Tras guardar lecturas
válidas, el motor calcula el total semanal por espacio y unidad y genera una
alerta si el total supera el umbral configurado. Una lectura negativa o
duplicada se rechaza con fila y causa, sin modificar la base de datos.

```mermaid
sequenceDiagram
    actor UI as Cliente UI
    participant IC as ImportController
    participant CS as ConsumoService
    participant AE as AlertEngine
    participant DB as BaseDeDatos

    UI->>IC: Enviar lecturas (manual/CSV)
    IC->>CS: validarEstructuraYFormato(lecturas)
    CS->>CS: ValidarLecturas(lecturas)
    loop Por cada lectura
        CS->>CS: ValidarLectura(lectura)
    end

    alt Lectura negativa o duplicada
        CS-->>IC: ErrorValidacion(fila, motivo)
        IC-->>UI: Rechazar fila y mostrar causa
        Note over CS,DB: No se persiste ninguna fila inválida
    else Lecturas válidas
        CS->>DB: guardarLecturasValidas(lecturas)
        DB-->>CS: Lecturas persistidas
        CS->>AE: evaluarSemana(espacio, unidad, semana)
        AE->>DB: consultarLecturasYRegla(espacio, unidad, semana)
        DB-->>AE: Total semanal, cobertura y umbral

        alt Total semanal > umbral y semana completa
            AE->>DB: guardarAlerta(consumo, umbral, explicación)
            DB-->>AE: AlertaGenerada
            AE-->>CS: Alerta generada
        else Sin exceso o datos insuficientes
            AE-->>CS: Sin alerta / pendiente de datos
        end

        CS-->>IC: Resultado de importación y alertas
        IC-->>UI: Confirmación, resumen y explicación
    end
```

## 4. Diagrama de estados UML — `AlertaGenerada`

Una alerta nace cuando una regla activa detecta un exceso en una semana
completa. Puede notificarse en el panel, asociarse a una acción de ahorro y
cerrarse cuando el responsable verifica la intervención o el siguiente
resultado confirma que el problema fue atendido.

```mermaid
stateDiagram-v2
    [*] --> Pendiente: alerta creada
    Pendiente --> Evaluada: datos completos y regla válida
    Pendiente --> Pendiente: faltan lecturas
    Evaluada --> Notificada: visible en el panel
    Notificada --> AccionAsociada: estudiante/responsable registra acción
    Notificada --> Resuelta: responsable verifica corrección
    AccionAsociada --> Resuelta: meta o intervención verificada
    AccionAsociada --> Notificada: seguimiento pendiente
    Resuelta --> [*]
```

## 5. Diagrama BPMN — Gestión de alertas y retos de ahorro

Mermaid no incluye un notación BPMN 2.0 completa de forma nativa. El siguiente
diagrama usa `flowchart` con carriles (`subgraph`) y compuertas explícitas para
representar el proceso BPMN de colaboración entre el Responsable de Espacio,
EcoPulso y la Comunidad Estudiantil.

```mermaid
flowchart LR
    IN((Inicio))

    subgraph RE["Carril: Responsable de Espacio"]
        R1["Carga lecturas o CSV"]
        R2["Configura umbral y línea base"]
        R3["Revisa alerta explicable"]
        R4["Verifica resultado del reto"]
    end

    subgraph EP["Carril: EcoPulso"]
        E1["ValidarLectura() y ValidarLecturas(): valores, unidades y duplicados"]
        G1{"¿Datos válidos?"}
        E2["Persistir lecturas válidas"]
        E3["Calcular semana por unidad"]
        G2{"¿Semana completa y total > umbral?"}
        E4["Generar alerta con regla aplicada"]
        E5["Mostrar sin alerta o datos insuficientes"]
        E6["Publicar reto y avance"]
        G3{"¿Meta alcanzada?"}
        E7["Marcar reto como alcanzado"]
        E8["Mantener reto en curso"]
    end

    subgraph CE["Carril: Comunidad Estudiantil"]
        C1["Consulta alerta y explicación"]
        C2["Registra acción de ahorro"]
        C3["Consulta historial y avance"]
    end

    FIN((Fin))

    IN --> R1 --> E1 --> G1
    G1 -- "No: informar fila y causa" --> R1
    G1 -- "Sí" --> E2 --> E3 --> G2
    G2 -- "No" --> E5 --> FIN
    G2 -- "Sí" --> E4 --> R3 --> C1 --> C2 --> E6 --> C3 --> G3
    G3 -- "Sí" --> E7 --> R4 --> FIN
    G3 -- "No" --> E8 --> C3
```

## 6. Diagrama C4 — Nivel 2: Contenedores

El sistema se descompone en cuatro contenedores principales. La UI concentra
la interacción de los roles; la API aplica autenticación, autorización y
reglas de dominio; PostgreSQL conserva lecturas, configuraciones, alertas y
retos; y el Engine de Alertas calcula semanas completas y evalúa umbrales sin
mezclar unidades.

```mermaid
C4Container
    title EcoPulso — Diagrama C4 Nivel 2: Contenedores

    Person(responsable, "Responsable de Espacio", "Carga lecturas, configura reglas y revisa alertas")
    Person(estudiante, "Estudiante", "Consulta resultados y registra acciones en retos")

    System_Boundary(ecopulso, "Sistema EcoPulso") {
        Container(frontend, "UI Frontend", "Aplicación web", "Captura lecturas, muestra panel semanal, alertas y retos")
        Container(api, "API Backend", "Servicio web REST", "Autenticación, autorización, validación y casos de uso")
        Container(alerts, "Engine de Alertas", "Servicio de dominio", "Calcula semanas, compara líneas base y evalúa umbrales")
        ContainerDb(db, "Base de Datos PostgreSQL", "PostgreSQL", "Lecturas, espacios, reglas, alertas, retos y acciones")
    }

    Rel(responsable, frontend, "Usa")
    Rel(estudiante, frontend, "Usa")
    Rel(frontend, api, "Solicita datos y operaciones", "HTTPS/JSON")
    Rel(api, db, "Lee y persiste datos", "SQL/TLS")
    Rel(api, alerts, "Solicita evaluación de semanas", "HTTP interno")
    Rel(alerts, db, "Consulta lecturas y guarda alertas", "SQL/TLS")
```

## 7. Trazabilidad con el MVP

La correspondencia del código Go implementado en `src/consumo.go` con el
diagrama UML es 1:1 para el núcleo de lecturas:

| Código Go | Representación en UML |
|---|---|
| `LecturaConsumo` con `ID`, `Espacio`, `Fecha`, `Valor`, `Unidad` | Clase `LecturaConsumo` con los mismos atributos |
| `ValidarLectura` y `ValidarLecturas` | Funciones públicas del paquete `consumo` |
| `EsDatoFaltante` | Función pública del paquete `consumo` |
| `CalcularLineaBase` | Función pública del paquete `consumo` |

`Valor` es `*float64`: `nil` representa una lectura faltante y `0.0` un consumo
medido. El paquete devuelve `ErrConsumoNegativo` para rechazar valores menores
que cero. Las clases de alertas, retos y espacios que aún no existen en Go se
mantienen como parte del modelo de dominio proyectado.

| Elemento modelado | Historias relacionadas |
|---|---|
| `LecturaConsumo` y validaciones | HU-01, HU-02, HU-03 |
| `ReglaAlerta` y `AlertaGenerada` | HU-04, HU-05, HU-07 |
| Cobertura semanal y estados de datos | HU-04, HU-05, HU-06 |
| `RetoAhorro` y `AccionPropuesta` | HU-08 |
| Separación por unidad y espacio | HU-04, HU-07, HU-09 |

La comparación de unidades se mantiene separada en el modelo y en el Engine de
Alertas. Una línea base igual a cero no produce una división: se conserva la
diferencia absoluta y se informa que el porcentaje no es calculable.
