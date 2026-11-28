# EcoPulso: Lean Startup y trazabilidad integrada — Unidad 4

## 1. Ensayo Lean Startup integrado

### Introducción: del consumo invisible a una decisión comprensible

Los laboratorios y aulas universitarias consumen electricidad y otros recursos durante actividades académicas, pero sus responsables y usuarios no siempre disponen de registros organizados que permitan reconocer tendencias. Una factura mensual o una lectura aislada informa cuánto se consumió, pero no indica si el valor es alto para ese espacio, si mejoró respecto de semanas anteriores o si simplemente faltan días de medición. Cuando los datos se guardan en hojas separadas, se dificulta comparar periodos y comunicar qué acción conviene tomar. El problema de EcoPulso es, por tanto, tanto de observabilidad como de gestión: convertir registros dispersos en señales que permitan conversar y actuar sobre el consumo.

EcoPulso es un observatorio web para el Responsable de Espacio y la Comunidad Estudiantil. Reúne lecturas manuales y archivos CSV con fecha, espacio, valor y unidad; presenta un resumen semanal y una línea base; y muestra alertas explicadas cuando el total supera un umbral. Los retos permiten registrar acciones de ahorro asociadas a la participación. El conjunto de datos entregado es simulado: sirve para demostrar y comprobar el comportamiento del producto, pero no representa mediciones oficiales de la universidad ni evidencia de reducción energética real.

### Marco teórico: aprendizaje, agilidad y XP

Lean Startup plantea que una iniciativa debe tratar sus supuestos como hipótesis por comprobar. El ciclo Construir–Medir–Aprender ayuda a crear el experimento mínimo, observar una respuesta y decidir si perseverar, ajustar o pivotar (Ries, 2011). En EcoPulso, una hipótesis de valor es que una alerta que explica la regla —por ejemplo, «354 kWh supera el umbral configurado de 350 kWh»— hace más probable que alguien registre una medida de ahorro. Tener una pantalla funcional no prueba esa hipótesis: se necesita observar a usuarios expuestos a una alerta y medir su respuesta en el plazo definido.

Las prácticas ágiles organizan este aprendizaje en entregas cortas. Un backlog priorizado convierte necesidades en historias con criterios observables; cada incremento permite recibir retroalimentación antes de ampliar el alcance. Esto limita el riesgo de construir una plataforma extensa sin confirmar primero que las comparaciones y explicaciones sean útiles. Sommerville (2015) describe la ingeniería ágil como un enfoque que combina entregas frecuentes, colaboración y respuesta al cambio, prácticas coherentes con ese ciclo de aprendizaje.

Extreme Programming (XP) complementa el enfoque con ciclos breves, diseño sencillo, integración frecuente y pruebas automatizadas. En particular, el desarrollo guiado por pruebas convierte reglas de negocio en ejemplos repetibles: una lectura de −15,5 kWh debe rechazarse; una lectura de 0 kWh debe conservarse como dato registrado; y una línea base cero no debe producir una división inválida (Beck & Andres, 2004). En el proyecto, las pruebas de Node cubren estos contratos y el flujo de importación, mientras que el workflow de integración continua ejecuta pruebas y compilación. El valor de estas prácticas es reducir regresiones y hacer que cada cambio sea verificable; no sustituyen la validación de usabilidad ni el experimento con la comunidad.

### Definición y evolución del MVP

La planificación inicial definió un observatorio de consumo con captura, CSV, panel semanal, alertas y retos. Los modelos UML/C4 precisaron actores, flujos y responsabilidades antes de ampliar la solución. También hubo una exploración inicial de la lógica de dominio en Go. La aplicación funcional actual está implementada en JavaScript y Node.js: el servidor HTTP sirve la interfaz y expone rutas para consultar/importar lecturas y registrar acciones; src/core.js concentra validación, lectura de CSV, comparación semanal y cálculo de línea base; web/index.html y web/app.js presentan la navegación; data/lecturas_ejemplo.csv permite recorrer el flujo con datos de demostración.

El MVP puede ejecutarse localmente y su importación CSV acepta las columnas unidad, fecha, espacio y consumo. Las filas se procesan individualmente y se informan rechazos por formato o regla. La combinación de unidad, fecha y espacio identifica una lectura duplicada. El panel filtra por espacio y semana, suma únicamente lecturas válidas de una misma unidad, muestra días registrados y faltantes, compara periodos completos y comunica el umbral junto con la razón de la alerta. El usuario puede registrar una acción asociada a un reto. La configuración de umbrales se provee mediante variables de entorno; la aplicación de demostración mantiene lecturas y retos en memoria, por lo que no ofrece persistencia tras reiniciarse ni control de acceso por rol.

El MVP se mantiene deliberadamente acotado: demuestra el recorrido de los datos desde el CSV hasta la alerta y la acción, sin conexión a medidores físicos ni afirmaciones de ahorro observado. Esta versión ejecutable es un incremento más informativo que los diagramas porque permite verificar interacciones reales y reglas con pruebas, pero todavía requiere probarse con usuarios representativos.

### Aprendizaje validado, métricas y límites de la evidencia

La principal decisión de calidad de datos es que «cero» y «sin lectura» son estados diferentes. EsDatoFaltante identifica null, undefined, una cadena vacía o la ausencia de objeto; el valor numérico 0 pasa la validación. En el resumen semanal, un día sin lectura aparece como faltante y no se añade como un cero artificial al total ni a la línea base. Esta distinción previene que los periodos incompletos parezcan más eficientes de lo que permiten concluir sus datos.

ValidarLectura rechaza valores negativos, unidades no admitidas, fechas inválidas y valores que no sean finitos. ValidarLecturas además impide dos registros con la misma unidad, fecha y espacio, tanto dentro del lote como contra las lecturas existentes. ParsearCSV transforma las filas y conserva la referencia de fila para explicar errores. CalcularLineaBase excluye faltantes, mantiene la unidad y retorna ausencia de línea base cuando no hay observaciones; CalcularVariacion evita dividir cuando esa base vale cero y comunica que el porcentaje no es calculable. En tal caso, el sistema puede mostrar la diferencia absoluta, pero no presenta un porcentaje engañoso.

Estas reglas se verifican en tests/core.test.js, tests/validaciones.test.js y tests/server.test.js. La suite registrada para esta versión consta de 15 pruebas Node aprobadas; además, el proyecto dispone de compilación de distribución y pipeline CI. Los casos automatizados comprueban que las lecturas negativas y duplicadas se rechacen, que 0 se mantenga válido, que una base cero no genere porcentaje inválido y que la importación reporte filas rechazadas. Esa es evidencia de conformidad funcional y técnica ante entradas controladas. No demuestra que los participantes comprendan las alertas, que respondan a ellas ni que el consumo real disminuya.

Para evaluar el aprendizaje de producto, la métrica propuesta es el porcentaje de personas expuestas a una alerta activa que registran una acción de ahorro en un reto durante las primeras 48 horas: participantes con acción registrada / participantes expuestos × 100. El umbral de éxito es 70 %. Deben registrarse también el espacio, la semana, si la regla se entendió y el tiempo hasta la acción, sin contar clics como si fueran ahorro. Antes de interpretar resultados, el equipo debe definir una muestra real, consentimiento y canal de seguimiento. Una comparación de consumos requeriría periodos completos y comparables, misma unidad y atención a cambios de uso del espacio.

### Decisión de perseverar o pivotar

La decisión recomendada es perseverar en el MVP y validar su utilidad, no pivotar todavía. El equipo ya puede ejecutar un flujo completo con datos simulados y las pruebas cubren riesgos centrales de integridad que, si fallaran, invalidarían los resultados del panel. Aún no existe evidencia real de que la transparencia de las alertas provoque acciones o reduzca consumo; abandonar la propuesta ahora sería prematuro, igual que declararla exitosa solo por tener código y pruebas verdes.

El siguiente incremento debe realizar un ensayo moderado con responsables y estudiantes: importar el CSV, localizar una alerta, explicar por qué se activó y registrar una acción. Se recogerán fallos de tarea, comprensión de la regla, tiempo y proporción de acciones en 48 horas. Si la interacción queda bajo 70 %, pero los participantes entienden la alerta, conviene ajustar su ubicación, lenguaje o llamada a la acción y repetir la medición. Si no comprenden la comparación o no confían en la cobertura, se priorizarán la explicación de línea base y los días faltantes. Si, tras iteraciones y una exposición suficiente, la alerta no cambia conductas, se replanteará la hipótesis de intervención —por ejemplo, incorporar recomendaciones o acuerdos por espacio— antes de ampliar tecnología.

En paralelo, las siguientes iteraciones de producto deberían asegurar persistencia de lecturas y acciones, definir permisos para los dos roles, probar importaciones CSV grandes y distinguir explícitamente días futuros de días ya transcurridos sin lectura. También se puede habilitar comparación entre espacios, siempre manteniendo separadas unidades incompatibles. Cada ampliación debe acompañarse de criterios de aceptación y una medición vinculada a una decisión. Así se evita convertir la hoja de ruta en una lista de funciones sin evidencia de valor.

### Referencias bibliográficas

- Beck, K., & Andres, C. (2004). *Extreme programming explained: Embrace change* (2.ª ed.). Addison-Wesley Professional. [Ficha editorial](https://www.pearson.com/en-ca/subject-catalog/p/extreme-programming-explained-embrace-change/P200000000118/9780321278654)
- Ries, E. (2011). *The lean startup: How today's entrepreneurs use continuous innovation to create radically successful businesses*. Crown Currency. [Ficha editorial](https://www.penguinrandomhouse.com/books/210088/the-lean-startup-by-eric-ries/9780307887894/)
- Sommerville, I. (2015). *Software engineering* (10.ª ed.). Pearson. [Ficha editorial](https://www.pearson.com/en-us/subject-catalog/p/software-engineering/P200000003258?tab=title-overview&view=educator)

### Declaración de uso de IA

Codex asistió en la inspección del repositorio, la organización de la trazabilidad y la redacción inicial de este documento. Se aceptaron sugerencias para estructurar el ciclo Construir–Medir–Aprender, relacionar pruebas con criterios verificables y distinguir evidencia del código de evidencia de comportamiento. Se ajustó el texto para reflejar el servidor HTTP y los nombres reales de funciones, pruebas y rutas, y para no presentar la simulación como estudio de campo. La validación final de correspondencia con los archivos se realizó contra el repositorio y las pruebas automatizadas existentes. No hay en esta iteración evidencia verificable de uso de Claude o ChatGPT para producir el documento; si el equipo empleó esas herramientas por separado, debe completar esta declaración indicando la asistencia concreta y su revisión humana.

## 2. Matriz de experimento de validación temprana

**Hipótesis de mayor riesgo:** «Al menos el 70% de la comunidad universitaria registra acciones de ahorro si las alertas explican de forma transparente la regla del umbral superado.»

**Métrica observable:** participantes que registran una acción en un reto dentro de las primeras 48 horas desde que reciben una alerta activa, dividido para el total de participantes expuestos, multiplicado por 100. El umbral de éxito es 70 %. La tabla siguiente es un ejercicio simulado para ensayar el protocolo, no una prueba con personas reales ni evidencia de uso del producto.

| Participante simulado | Tarea | Resultado observado en la simulación | Tiempo simulado |
|---|---|---|---:|
| Responsable de laboratorio | Cargar CSV de lecturas | Importa filas válidas; identifica el resumen de aceptadas y rechazadas por duplicado/faltante. | 4 min |
| Responsable de laboratorio | Filtrar alertas por espacio/semana | Encuentra la alerta del espacio y explica que el total superó el umbral configurado. | 2 min |
| Responsable de laboratorio | Registrar acción en reto de ahorro | Registra «apagar equipos al terminar» en el reto visible. | 2 min |
| Estudiante A | Cargar CSV de lecturas | Completa la carga de demostración con acompañamiento; reconoce el reporte de errores. | 5 min |
| Estudiante A | Filtrar alertas por espacio/semana | Localiza el espacio y la semana solicitados. | 3 min |
| Estudiante A | Registrar acción en reto de ahorro | Registra una acción de ahorro en el reto. | 3 min |
| Estudiante B | Cargar CSV de lecturas | Completa la carga, pero necesita ayuda para interpretar las filas rechazadas. | 7 min |
| Estudiante B | Filtrar alertas por espacio/semana | Encuentra el espacio, pero confunde el dato faltante con consumo cero. | 5 min |
| Estudiante B | Registrar acción en reto de ahorro | No registra una acción durante la sesión simulada. | No completada |

**Lectura del ejercicio:** 2 de 3 participantes simulados registrarían una acción dentro de la ventana definida (66,7 %), por debajo del 70 %. Este resultado solo ensaya el cálculo y sugiere preguntas para entrevistas; no valida ni refuta la hipótesis. En un piloto real se registrarán participantes expuestos, marca de tiempo de exposición y creación de acción. Como el MVP aún no aplica permisos de Responsable y Comunidad Estudiantil, los roles de la tabla son perfiles de prueba, no autorizaciones implementadas.

## 3. Matriz de trazabilidad integrada

Los identificadores solicitados en esta matriz representan los cinco escenarios de trazabilidad de la Unidad 4. Para evitar confundirlos con el backlog canónico, se indica entre paréntesis el ID correspondiente de la planificación cuando aplica: allí HU-01 es captura manual, HU-02 es carga CSV, HU-03 cubre negativos y duplicados, HU-04/HU-05 cubren línea base y base cero, HU-07 alertas y HU-08 retos.

| ID Historia | Elemento UML / C4 | Componente en Código Real | Prueba Automatizada | Resultado de Validación |
|---|---|---|---|---|
| HU-01 — Carga CSV (backlog HU-02) | Diagrama de Secuencia: carga, parseo y respuesta de validación | server.mjs: POST /api/lecturas/csv; src/core.js: ParsearCSV y ValidarLecturas | tests/validaciones.test.js: parseo CSV, filas inválidas y datos de ejemplo; tests/server.test.js: importación HTTP | Aprobado por pruebas automatizadas: se importan filas válidas y se reportan rechazos. |
| HU-02 — Validación de no negativos (backlog HU-03) | Diagrama de Clases: ValidarLectura | src/core.js: ValidarLectura | tests/core.test.js: rechazo negativo y aceptación de cero; tests/validaciones.test.js y tests/server.test.js: reporte de fila negativa | Aprobado por pruebas automatizadas: consumo negativo rechazado con código explícito. |
| HU-03 — Control de duplicados (backlog HU-03) | Diagrama de Clases: clave única unidad/fecha/espacio | src/core.js: ValidarLecturas y ClaveLectura | tests/core.test.js: duplicado dentro del lote y contra existentes; tests/validaciones.test.js: duplicado en CSV | Aprobado por pruebas automatizadas: duplicado identificado y no agregado. |
| HU-04 — Alertas por umbral (backlog HU-07) | Diagrama de Estados: AlertaGenerada; regla conceptual de umbral | src/core.js: CalcularResumenSemanal; web/app.js: renderizarAlertas; estructura en web/index.html | tests/core.test.js: resumen semanal, estados y explicación; tests/server.test.js: rutas de lecturas | Aprobado por pruebas automatizadas disponibles: el resumen determina exceso y expone la regla. La clase UML es conceptual; no existe una entidad persistida AlertaGenerada. |
| HU-05 — Línea base y retos (backlog HU-04, HU-05 y HU-08) | Diagrama C4 Nivel 2: aplicación web, motor de alertas y retos | src/core.js: CalcularLineaBase y CalcularVariacion; web/app.js: panel y retos; server.mjs: API de acciones | tests/core.test.js: línea base cero, faltantes y comparación; tests/server.test.js: registro de acción de reto | Aprobado por pruebas automatizadas disponibles: base cero no causa división inválida y la acción se registra en el reto. |

La aprobación de esta tabla se refiere a los comportamientos cubiertos por pruebas de software; no equivale a aceptación de usuarios ni a evidencia de ahorro real. Los diagramas UML/C4 describen conceptos y responsabilidades arquitectónicas; cuando una clase o persistencia dibujada aún no existe en la implementación, la diferencia queda señalada en el resultado.
