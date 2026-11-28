# EcoPulso: planificación ágil — Unidad 2

## 1. Visión del producto

EcoPulso es un observatorio digital que ayuda a responsables de aulas y laboratorios y a comunidades estudiantiles a comprender cómo cambian sus consumos de electricidad y otros recursos. Una lectura aislada no revela si un espacio mejora, si falta información o si una variación merece atención. EcoPulso reúne lecturas manuales y archivos CSV con unidad, fecha y espacio; valida valores y duplicados y compara cada semana con una línea base equivalente. Así, conserva las unidades en los cálculos y muestra los días sin lectura como faltantes, distintos de un consumo igual a cero.

El MVP contempla ingreso manual y por CSV, rechazo de consumos negativos y duplicados, manejo seguro de líneas base iguales a cero, un panel semanal, alertas configurables que explican la regla y un reto de ahorro con registro de acciones. El Responsable de Espacio carga y revisa lecturas, configura umbrales y acompaña medidas; la Comunidad Estudiantil consulta resultados y participa en retos. La primera versión usará datos simulados y priorizará decisiones comprensibles sobre automatizar instalaciones.

La hipótesis es que mostrar una línea base comparable junto con alertas explicables impulsará acciones concretas y reducirá al menos 10 % el consumo simulado promedio durante cuatro semanas, frente a un periodo comparable sin estas señales, sin incrementar registros inválidos. La validaremos comparando periodos equivalentes y observando el avance de los retos. Si no se alcanza la reducción prevista, revisaremos si fallan la calidad de datos, los umbrales o la participación antes de ampliar el producto.

## 2. Backlog de historias de usuario

### HU-01 — Registrar una lectura manual

**Historia:** Como Responsable de Espacio, quiero registrar una lectura de consumo indicando unidad, fecha y espacio para mantener actualizado el observatorio.

**Prioridad:** Must · **Estimación:** 3 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Dada una sesión de Responsable de Espacio y una lectura completa con valor numérico válido, al guardarla, el sistema la conserva y la muestra con el mismo espacio, fecha, valor y unidad ingresados.
- Si falta un campo obligatorio o el valor no es numérico finito, al intentar guardar, el sistema informa el campo que debe corregirse y no persiste la lectura.

### HU-02 — Importar lecturas desde CSV

**Historia:** Como Responsable de Espacio, quiero cargar un CSV de lecturas para registrar varios consumos sin digitarlos uno por uno.

**Prioridad:** Must · **Estimación:** 5 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Dado un CSV UTF-8 con encabezados `unidad,fecha,espacio,consumo`, fechas `AAAA-MM-DD` y unidades y espacios del catálogo, al previsualizarlo, el sistema muestra el total de filas y el resultado de validación de cada una antes de confirmar.
- Al confirmar la importación, el sistema guarda las filas válidas y excluye las inválidas; para cada fila excluida muestra su número de fila y motivo, sin cambiar su valor ni convertir su unidad.

### HU-03 — Rechazar valores negativos y lecturas duplicadas

**Historia:** Como Responsable de Espacio, quiero que el sistema detecte consumos negativos y lecturas repetidas para evitar que datos inválidos distorsionen los resultados.

**Prioridad:** Must · **Estimación:** 5 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Dado un consumo menor que cero, tanto en captura manual como en CSV, al validar o guardar, el sistema rechaza esa lectura, muestra el motivo «el consumo no puede ser negativo» y no la persiste.
- Dadas dos lecturas con la misma unidad, fecha y espacio —ya existentes o repetidas dentro del archivo—, el sistema conserva como máximo una, rechaza la duplicada e identifica la fila o registro afectado.

### HU-04 — Comparar la semana con una línea base

**Historia:** Como Responsable de Espacio, quiero ver el consumo semanal junto a su línea base para reconocer cambios en cada espacio.

**Prioridad:** Must · **Estimación:** 5 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Al seleccionar un espacio y una semana calendario de lunes a domingo, el panel muestra el total semanal y la línea base semanal configurada para ese espacio y unidad, con sus valores y periodo visibles.
- Cuando existen varias unidades, el panel presenta sus cálculos por separado; no suma, convierte ni compara lecturas de unidades distintas. Todo cambio porcentual usa la misma unidad en numerador y denominador.

### HU-05 — Manejar una línea base igual a cero

**Historia:** Como Responsable de Espacio, quiero que el panel trate una línea base de cero de forma segura para interpretar el consumo sin resultados engañosos.

**Prioridad:** Must · **Estimación:** 2 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Dada una línea base semanal igual a cero, el panel no divide por cero ni muestra `NaN`, infinito o un porcentaje inválido; indica «porcentaje no calculable: línea base igual a cero» y conserva la diferencia absoluta en la misma unidad.
- Si la línea base y el consumo semanal son ambos cero, el panel muestra ambos valores como cero y el estado de porcentaje no calculable, sin generar una variación porcentual ficticia.

### HU-06 — Distinguir lecturas faltantes de consumo cero

**Historia:** Como Comunidad Estudiantil, quiero identificar los días sin lectura y distinguirlos de los días con consumo cero para interpretar correctamente la semana.

**Prioridad:** Must · **Estimación:** 3 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Para una semana con una fecha sin registro, el panel presenta esa fecha como «sin lectura» y la semana como incompleta; no crea ni cuenta un consumo de cero para esa fecha.
- Para una fecha con lectura explícita cuyo valor sea cero, el panel muestra `0` y la cuenta como lectura registrada; si no existe ninguna lectura en la semana, muestra «sin datos» en vez de un total de cero.

### HU-07 — Configurar alertas con explicación de regla

**Historia:** Como Responsable de Espacio, quiero definir un umbral semanal por espacio y unidad para detectar excesos y explicar por qué se generó cada alerta.

**Prioridad:** Must · **Estimación:** 5 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Dada una regla activa con umbral numérico no negativo y una unidad, el sistema genera una alerta cuando el total semanal completo del mismo espacio y unidad supera el umbral; no compara magnitudes de unidades diferentes.
- Cada alerta muestra el consumo observado, el umbral, la unidad, el espacio, la semana y la regla aplicada (por ejemplo, «total semanal > umbral configurado»); una semana incompleta se marca sin datos suficientes y no se evalúa como si faltantes fueran cero.

### HU-08 — Participar en un reto y registrar acciones

**Historia:** Como integrante de la Comunidad Estudiantil, quiero registrar acciones en un reto de ahorro y consultar su avance para colaborar con mi aula o laboratorio.

**Prioridad:** Must · **Estimación:** 5 puntos · **Incremento:** MVP / Inc 1

**Criterios de aceptación**

- Dado un reto activo con espacio, periodo, unidad y meta de consumo, un integrante puede registrar una acción con fecha y descripción; la acción aparece en el historial del reto con su autor.
- El reto muestra el consumo observado y la meta en la misma unidad, y su estado (en curso, meta alcanzada o pendiente de datos); solo se marca alcanzado cuando los datos disponibles cumplen la meta y el periodo puede evaluarse.

### HU-09 — Comparar espacios sin mezclar unidades

**Historia:** Como Responsable de Espacio, quiero comparar espacios durante el mismo periodo para priorizar dónde promover acciones de ahorro.

**Prioridad:** Should · **Estimación:** 5 puntos · **Incremento:** Incremento 2

**Criterios de aceptación**

- Al seleccionar dos o más espacios y una semana, el sistema presenta una serie o total separado para cada espacio y unidad, con su cobertura de lecturas visible.
- Si los espacios usan unidades diferentes o tienen fechas sin lecturas, el sistema no suma esos consumos entre sí y señala cada dato faltante como «sin lectura».

### HU-10 — Recibir alertas fuera del panel

**Historia:** Como Responsable de Espacio, quiero recibir por correo una alerta generada para enterarme de un exceso aunque no tenga abierto el panel.

**Prioridad:** Won't (diferida del horizonte comprometido) · **Estimación:** 3 puntos · **Incremento:** Incremento 3, candidato sujeto a reevaluación

**Criterios de aceptación si se reabre esta historia**

- Con la función habilitada en un entorno de prueba y un destinatario verificado, al generarse una alerta, el sistema envía un correo en un máximo de cinco minutos con espacio, semana, consumo observado, umbral, unidad y explicación de la regla.
- Sin destinatario verificado o con la función deshabilitada, el sistema no envía correos; registra el motivo y mantiene la alerta consultable en el panel.

## 3. Requisitos no funcionales (RNF)

### RNF-01 — Rendimiento al procesar CSV

Para archivos de hasta 10.000 filas y 5 MB, el sistema debe completar recepción, análisis de estructura, validación de valores y duplicados y generación de la previsualización en un máximo de 5 segundos en el percentil 95. La medición se realizará en un entorno de referencia de 4 vCPU y 8 GB de RAM, con 30 ejecuciones consecutivas del mismo conjunto de datos; se acepta si al menos 29 ejecuciones terminan dentro del límite y ninguna supera 7 segundos.

### RNF-02 — Seguridad y validación de datos

Toda importación debe validarse en el servidor aunque la interfaz ya haya validado el archivo: sesión autenticada, rol autorizado, archivo `.csv` UTF-8 de hasta 5 MB, encabezados requeridos, fechas ISO válidas, consumo numérico finito y no negativo, catálogo válido de unidades y espacios y unicidad de unidad/fecha/espacio. Criterio de verificación: una batería de 20 casos malformados o adversariales (incluidos esquema incorrecto, campos excesivos, HTML/SQL en texto y contenido de fórmula) debe tener 20/20 rechazos o tratamiento seguro, cero lecturas inválidas persistidas, cero ejecución de contenido y cero cambios de datos por usuarios sin autorización. Los rechazos deben indicar fila y causa sin revelar secretos de configuración.

## 4. Roadmap del producto

| Entrega | Resultado esperado | Dependencias | Evidencia de aceptación |
|---|---|---|---|
| **MVP / Incremento 1** | Flujo completo para registrar lecturas manuales y por CSV, validar negativos y duplicados, consultar semanas y línea base, tratar línea base cero y datos faltantes, configurar alertas explicables y participar en un reto con registro de acciones. Incluye los roles Responsable de Espacio y Comunidad Estudiantil para sus acciones previstas. | Catálogo inicial de espacios y unidades; formato CSV acordado; regla de una lectura diaria por espacio/unidad/fecha; semana de lunes a domingo; línea base y umbral configurables por espacio/unidad; datos simulados; perfiles de rol. | Demostración de extremo a extremo con datos de prueba que incluya CSV mixto válido/inválido, duplicado, negativo, unidades distintas, línea base cero, fecha sin lectura frente a valor cero, alerta con regla visible y acción de reto. Casos de aceptación reproducibles para cada HU Must y medición de RNF-01/RNF-02 en el entorno acordado. |
| **Incremento 2** | Comparación de dos o más espacios en el mismo periodo para priorizar intervenciones, manteniendo separadas las unidades y mostrando cobertura de datos (HU-09). | MVP / Inc 1 aceptado; espacios con catálogo y lecturas comparables; líneas base por unidad; acceso de Responsable de Espacio. | Recorrido de producto con al menos dos espacios, dos unidades y una semana con faltantes; evidencia en pantalla de series separadas, cobertura y ausencia de sumas entre unidades. |
| **Incremento 3 (candidato, no comprometido)** | Reevaluar el envío de alertas por correo (HU-10). Solo si la evidencia de uso lo justifica, habilitar entrega a destinatarios verificados; de lo contrario, mantener la historia en Won't. | Resultado de uso de alertas del Inc 1; decisión de priorización; proveedor de correo y destinatarios verificados si se aprueba; controles de privacidad. | Revisión de producto con decisión documentada. Si se aprueba implementar, prueba en entorno controlado que confirme entrega en cinco minutos, contenido completo, rechazo de destinatario no verificado y permanencia de la alerta en el panel. |

### Supuestos de alcance

- Para este plan, cada registro representa consumo de un día y la clave de duplicidad es la combinación de unidad, fecha y espacio.
- Las líneas base y los umbrales se configuran como valores semanales por espacio y unidad. Los cambios porcentuales solo se calculan cuando la línea base es mayor que cero.
- Las historias Must conforman el MVP; las historias Should y Won't posteriores se priorizan con evidencia del uso del primer incremento.
