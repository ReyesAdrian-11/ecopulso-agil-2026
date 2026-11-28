# Tablero Kanban y métricas — Unidad 3

## Flujo de cinco tarjetas

Fechas de ejemplo para una iteración del MVP. Los tiempos son días calendario; Lead Time va desde solicitud hasta fin y Cycle Time desde inicio de trabajo hasta fin.

| ID | Historia / tarea | Fecha solicitud | Fecha inicio | Fecha fin | Lead Time | Cycle Time |
|---|---|---:|---:|---:|---:|---:|
| K-01 | HU-01: registrar lectura manual | 2026-11-02 | 2026-11-03 | 2026-11-05 | 3 días | 2 días |
| K-02 | HU-02: importar lecturas CSV | 2026-11-02 | 2026-11-04 | 2026-11-10 | 8 días | 6 días |
| K-03 | HU-03: rechazar negativos y duplicados | 2026-11-03 | 2026-11-04 | 2026-11-07 | 4 días | 3 días |
| K-04 | HU-04: comparar con línea base | 2026-11-04 | 2026-11-05 | 2026-11-09 | 5 días | 4 días |
| K-05 | HU-05: manejar línea base cero | 2026-11-05 | 2026-11-06 | 2026-11-12 | 7 días | 6 días |

## Políticas explícitas de entrada y salida

| Etapa | Entrada (In) | Salida (Out) |
|---|---|---|
| Backlog listo | Historia priorizada, valor de usuario y criterios de aceptación verificables; dependencias conocidas. | El equipo confirma que puede iniciar sin preguntas bloqueantes y la tarjeta pasa a Por hacer. |
| Por hacer | Tarjeta refinada, estimada y dentro de la capacidad de la iteración. | Un responsable disponible la toma; se registra fecha de inicio y se respeta el límite WIP de la siguiente etapa. |
| Desarrollo | Criterios entendidos, diseño y datos de prueba identificados. | Implementación integrada, revisión de código completada y pruebas automatizadas del cambio pasan; lista para Pruebas. |
| Pruebas | Incremento desplegable en entorno de validación, criterios y datos de prueba disponibles. | Criterios de aceptación aprobados, regresiones pasan y defectos críticos resueltos; si falla, vuelve a Desarrollo con causa anotada. |
| Hecho | Validación funcional terminada y evidencia enlazada a la tarjeta. | DoD cumplida, documentación actualizada cuando aplica e incremento integrado en la rama principal. |

## Definition of Done (DoD)

- Criterios de aceptación de la historia demostrados y registrados.
- Código revisado e integrado; no quedan conflictos ni defectos críticos/altos abiertos.
- Pruebas unitarias y de regresión relacionadas pasan en CI; el build termina correctamente.
- Validaciones de datos y mensajes de error son claros; se conservan unidad, fecha y espacio.
- Documentación y tablero reflejan el comportamiento entregado; la tarjeta incluye evidencia de validación.

## Cuello de botella en Pruebas y límite WIP=2

En la observación inicial, Desarrollo entrega trabajo más rápido de lo que una persona puede validar. Pruebas acumula cuatro tarjetas; cada una espera un promedio de 3 días antes de comenzar. Con la duración de ejecución de pruebas de 2 días, el Cycle Time de la fase ronda 5 días por tarjeta y se retrasan las devoluciones tempranas de defectos.

**Acción de mejora:** limitar Pruebas a WIP=2 (máximo dos tarjetas en curso), detener nuevas transferencias cuando alcance el límite y hacer que quien desarrolla apoye la validación de criterios, automatización y regresiones antes de iniciar trabajo nuevo. Revisar diariamente bloqueos y sacar primero la tarjeta más antigua.

| Indicador de flujo | Antes | Después de aplicar WIP=2 |
|---|---:|---:|
| Tarjetas esperando/en Pruebas | 4 | Máximo 2 en curso; excedentes permanecen en Desarrollo |
| Espera media antes de validar | 3 días | 1 día |
| Ejecución de pruebas por tarjeta | 2 días | 2 días |
| Cycle Time medio de Pruebas | 5 días | 3 días |
| Retroalimentación de defectos | Tardía, tras acumular lote | Temprana, por tarjeta |

La comparación es una meta operativa ilustrativa para la siguiente iteración, no un resultado ya medido. Se comprobará registrando inicio y fin de Pruebas por tarjeta y comparando medianas al cierre.
