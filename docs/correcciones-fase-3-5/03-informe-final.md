# Fase 3.5 — Informe final

Rama `Victor`, base 6d2e0cc, cierre 133fce6 (antes del commit de este informe). Backend de solo lectura 9e4df54. Sin push ni merge. Sin escrituras contra servicios desplegados. Sin cambios en el backend, las dependencias ni `.env`.

## 1. Resumen ejecutivo

Se implementaron los ocho bloques A–H de correcciones exclusivas del frontend móvil. La ejecución de Codex se interrumpió en el Bloque D y esta sesión la recuperó sin reiniciar la fase. Durante la recuperación aparecieron dos defectos de proceso de la ejecución anterior, ya corregidos:

1. El commit del Bloque A (fd18e2a) dejó 12 pruebas fallando, porque solo se validó con cinco suites. Bisección: 33/33 en 6d2e0cc y 21/33 en fd18e2a. Se corrigió en 708030c ajustando solo los fixtures; la validación de identidad del perfil no se relajó.
2. Una prueba de repuestos exigía avanzar el offset por filas únicas (la regla que la fase prohíbe), y su respuesta encolada sin consumir arrastraba cuatro fallos más.

Desde entonces, cada commit se hizo solo después de ejecutar Jest completo, la regresión, TypeScript y ESLint, todos con código de salida 0.

Las correcciones no cierran los bloqueos de backend, QA, Android ni infraestructura (sección 9).

## 2. Matriz CODEX-01 a CODEX-18

| Hallazgo | Estado | Bloque / commit | Nota |
|---|---|---|---|
| CODEX-01 Consumo/liberación/reversión | BLOCKED_BACKEND | — | D-4: sin consumo ni liberación desde el móvil hasta que exista un contrato aprobado |
| CODEX-02 Clave de inventario descartada | PARTIAL | B 935f60c | Intento durable por usuario y repuesto; sin idempotencia entre dispositivos ni consulta por clave en MS3 |
| CODEX-03 Sesión antes del perfil | FIXED | A fd18e2a + 708030c | Estado explícito del perfil, single-flight, reintento y guard MS2 |
| CODEX-04 401 de una sesión anterior | FIXED | A fd18e2a | Generación de sesión por solicitud |
| CODEX-05 Página inválida como éxito | FIXED | D 069a3f5 | Validación por página y error de dominio |
| CODEX-06 Offset con cambios concurrentes | PARTIAL | D 069a3f5 | Deduplicación, avance por filas recibidas y total estable; sin snapshot en el backend |
| CODEX-07 Frontera de 5.000 | FIXED | D 069a3f5 | De 0 a 5.001 registros con `X-Total-Count` y sin tope arbitrario |
| CODEX-08 Reserva sin evidencia | FIXED | C 1ddad69 | Aplicado, pendiente, rechazado, incierto e incompatible; la reserva diferida sigue siendo dependencia del backend |
| CODEX-09 503 anunciado como enviado | FIXED | C 1ddad69 | Exige el hecho persistido |
| CODEX-10 Recuperación tras recargar | FIXED | C 1ddad69 | Reconstrucción desde MS3/MS2 |
| CODEX-11 Doble versión por reintento | PARTIAL | C 1ddad69 | Consulta antes y después de timeout/409; sin identidad global de operación |
| CODEX-12 Cancelaciones en la primera página | FIXED | D 069a3f5 | Solicitud 101 accesible |
| CODEX-13 Mecánicos tras 2.000 usuarios | FIXED | D 069a3f5 | Usuario 2.001 accesible |
| CODEX-14 Ruta desconectada sin detección | FIXED | H 133fce6 | Siete mutaciones detectadas |
| CODEX-15 Retry-After ignorado | FIXED | F 3a65d98 | Segundos y fecha HTTP, límite, presupuesto y cancelación |
| CODEX-16 Dependencias con advisories | NOT_IN_SCOPE | — | Revisión específica pendiente; `chore/expo-58.1` sin integrar |
| CODEX-17 ID int64 con pérdida | FIXED | F 3a65d98 | Enteros seguros en rutas, filtros y cuerpos |
| CODEX-18 Integración degradada | BLOCKED_QA | — | Requiere una ventana de QA identificada |

Fuera de la matriz CODEX: AUD-04 y AUD-14 (notificaciones), FIXED en E (963fc34), y los contratos de formularios, FIXED en G (c79a1d8). D-1 sigue en false, D-2 está pendiente de negocio, D-3 mantiene el precio manual y D-4 no cambia.

## 3. Contraejemplos y evidencia discriminante

| Bloque | Antes (código de salida 1) | Después (código de salida 0) | Mutaciones |
|---|---|---|---|
| A | 4 contraejemplos (A-rojo) | A-verde; regresión de fixtures en 708030c | — |
| B | B-rojo | B-verde | — |
| C | 4 contraejemplos (C-rojo) | C-verde, 63 casos | — |
| D | 6 contraejemplos (D-rojo) | D-verde, 120 casos | hasMore con total, reinicio por consulta, offset único, presupuesto agotado |
| E | 15/15 (E-rojo) | E-verde, 37 casos | — |
| F | 36 contraejemplos, 5 de conservación (F-rojo) | F-verde, 69 casos | — |
| G | 7 contraejemplos, 3 de conservación (G-rojo) | G-verde, 45 casos | — |
| H | Suite completa verde con el panel retirado | H-verde, 55 casos | 7 paneles de ruta y 1 de aislamiento (H-mutaciones.log) |

El detalle por bloque está en `02-bloques-y-contraejemplos.md` y los registros en `evidencias/`.

## 4. Resultados iniciales y finales

| Control | Inicial (6d2e0cc) | Final (133fce6) |
|---|---|---|
| Jest | 0; 104 suites, 1611 pruebas | 0; 113 suites, 1722 pruebas (H-jest-completo.log) |
| Regresión | 0; 67 suites, 1143 pruebas | 0; 76 suites, 1254 pruebas (H-regresion.log), incluidas todas las suites `*-phase35` |
| TypeScript | 0 | 0 (H-tipos.log) |
| ESLint | 0; 46 advertencias | 0; 49 advertencias (H-lint.log). Las 3 nuevas vienen de A/C: `axios.CanceledError` ×2 en interceptors y `exhaustive-deps` en BudgetManagementPanel |
| Expo Doctor | 1; 19/20, 7 paquetes desalineados | 1; 19/20, igual (final-doctor.log); no se actualizan dependencias |
| Exportación web | — | 0 (final-export-web.log); salida en el scratchpad, sin artefactos en el repositorio |
| Exportación Android | — | 0 (final-export-android.log) |
| Backend SHA-256 | 1027 registros, 0 | 1027 registros, 0; 0 archivos agregados o eliminados; 0 entradas con permiso de escritura (final-backend-integridad.log) |

No se ejecutaron: navegación web en un navegador (solo hubo exportación estática), dispositivo Android ni integración autenticada real.

## 5. Cambios de arquitectura

- `services/api/session-identity.ts` y el estado del perfil en `authStore` (A).
- `services/movement-journal.ts`: diario durable de intentos de inventario (B).
- `services/operation-outcome.ts`: resultados tipados de las operaciones distribuidas (C).
- `services/api/pagination.ts` (`readArrayPage`, `getAllMs2Pages`, `assertServerPageParams`) y `hooks/useOffsetList.ts`; `useDataQuery` entrega un `AbortSignal` (D).
- `notificacionRespuestaSchema` y `mapContractNotification`; `markAsRead`/`markAllAsRead` devuelven `void` (E).
- `parseRetryAfter` y la espera cancelable en `retry.ts`; `services/api/ids.ts` (F).

No se introdujeron dependencias ni estado global nuevos.

## 6. Archivos modificados

63 archivos de código y pruebas (+2158/−461) entre 6d2e0cc y 133fce6. Código: 38 archivos en `src/` (pantallas de órdenes y vehículos, paneles de inventario, presupuestos y órdenes, hooks, DTO, esquemas, mapper y modelo de notificaciones, servicios y la capa `services/api`). Pruebas: 24 archivos (9 suites nuevas `*-phase35`, `use-offset-list` y `route-composition`), más `jest.regression.config.cjs`. La documentación previa de `docs/auditoria-*` no se modificó.

## 7. Commits

fd18e2a (A), 935f60c (B), 1ddad69 (C), 708030c (fixtures de A), 069a3f5 (D), 963fc34 (E), 3a65d98 (F), c79a1d8 (G), 133fce6 (H) y el commit de este informe.

## 8. Riesgos restantes

- El offset de MS1/MS2 no ofrece snapshot: puede omitir filas ante inserciones o borrados concurrentes. El frontend lo informa, pero no puede recuperarlas.
- Las cifras de las vistas de órdenes y vehículos corresponden a lo cargado, no al total del taller.
- Un intento de inventario incierto exige revisión manual; no hay conciliación por clave.
- `anio` y `kilometraje` no tienen rango en el backend; un valor mayor que int32 puede devolver un error de base.
- Las 3 advertencias de lint nuevas (de A/C) y CODEX-16 (dependencias) siguen pendientes.

## 9. Bloqueos externos

Integridad de inventario y cierre (CODEX-01, D-4), reserva diferida y confirmación fiable, conciliación distribuida, identidad global de operaciones (CODEX-11), cuentas QA, validación real autenticada, dispositivo Android, salud de MS1/MS4 (CODEX-18), e infraestructura y digest de imágenes.

## 10. Plan QA actualizado

1. Comprobar `/health/servicios` y registrar la ventana y los request IDs.
2. Con dos Clientes, dos Mecánicos y un Administrador: sesión y perfil MS2 (perfil lento o con 503, cambio de usuario, 401 tardío).
3. Listados con más de 100 órdenes, vehículos y cancelaciones: «Cargar más», actualización a mitad de carga y altas concurrentes.
4. Notificaciones reales: más de 100 avisos, `solo_no_leidas`, cabeceras de conteo y PATCH 204.
5. Inventario: movimiento con respuesta perdida y reintento exacto.
6. Presupuesto: envío con 503 y recuperación tras recargar.
7. Retry-After con 429 del login y 503 del gateway.
8. Recurso ajeno por URL en cada rol.
9. Android en un build identificado: enlaces directos, botón atrás físico, sesión, y cámara o galería.

## 11. Veredicto

- **QA dirigido:** listo para iniciarlo. Los defectos autónomos del frontend están corregidos y cubiertos por pruebas discriminantes, pero hacen falta cuentas QA y servicios sanos.
- **Aceptación de integración:** no se puede emitir. No hubo validación autenticada real y siguen abiertos los bloqueos de backend de las secciones 2 y 9.
- **Producción:** NO GO. Faltan CODEX-01, las dependencias de CODEX-02, -06 y -11, CODEX-16, el dispositivo Android y la evidencia de integración.
