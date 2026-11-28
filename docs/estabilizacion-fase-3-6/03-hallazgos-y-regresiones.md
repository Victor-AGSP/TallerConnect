# Hallazgos y clasificación CODEX actualizada

`FIXED_LOCAL` significa causa concreta corregida y probada localmente; no es aceptación remota. Las correcciones 3.6 se detallan con reproducción y commits en [revisión](02-revision-correcciones.md). Los bloqueos externos conservan sus responsables originales.

| ID | Estado 3.5 | Evidencia actual | Veredicto independiente | Regresión / corrección 3.6 | Bloqueo restante | Responsable |
|---|---|---|---|---|---|---|
| CODEX-01 | BLOCKED_BACKEND | No hay consumo/liberación automática; cadena de cierre consultada en backend congelado | BLOCKED_BACKEND | Ninguna añadida | D-4, cierre/remanentes, B-01..09 | MS2/MS3/negocio |
| CODEX-02 | PARTIAL | `inventory-phase35` y `verification-phase36`: clave durable, nuevo diario/sesión, corrupción/cuota | PARTIAL | No se reprodujo pérdida de clave tras desmontar | Datos eliminados, pestañas/dispositivos independientes, consulta por clave y conciliación | Móvil/MS3 |
| CODEX-03 | FIXED | Bisección 33→21→33; perfil incorrecto/404/503 impide GET protegido | FIXED_LOCAL | Fixtures correctos; validación no debilitada | Perfil/JWT reales y cuentas aisladas | Móvil/MS1/MS2/QA |
| CODEX-04 | FIXED | 401 antiguo no cierra sesión nueva; barridos y conteos descartan generación anterior | FIXED_LOCAL | Barridos podían mezclar sesiones: `ae4f913`, `5077926` | Revocación global de JWT no acreditada | Móvil/MS1 |
| CODEX-05 | FIXED | Página intermedia inválida rechazada; total menor que filas genera error | FIXED_LOCAL | Incompatibilidad adicional: `ae4f913` | Contratos remotos deben mantener formatos | Móvil/contrato |
| CODEX-06 | PARTIAL | Avance por filas recibidas, deduplicación y total conservado hasta UI | PARTIAL | Página corta/repetida truncaba o anunciaba fin: `ae4f913`, `32cd477` | Offset no ofrece snapshot ni recupera omisiones concurrentes | Móvil/MS1/MS2/MS3/contrato |
| CODEX-07 | FIXED | 4999/5000/5001 verdes; deadline, páginas/filas y error operacional | FIXED_LOCAL | Plazo evadido por promesas inmediatas y final repetido: `ae4f913` | Escala/heap en dispositivo pendientes | Móvil/QA |
| CODEX-08 | FIXED | 200 vacío incompatible; 503 previo incierto, hecho válido pendiente, 409 rechazado | FIXED_LOCAL | No se reprodujo éxito automático ambiguo | B-03/B-09 y aplicación real de reserva | Móvil/MS2/MS3 |
| CODEX-09 | FIXED | 503 previo no es SendApplicationPendingError; posterior exige DTO de hecho | FIXED_LOCAL | No se reprodujo la heurística anterior | Confirmación distribuida real, gateway/MS3 | Móvil/MS3/gateway |
| CODEX-10 | FIXED | Reconsulta tras actualizar, desmontaje/cambio de recurso, nueva sesión Admin | FIXED_LOCAL | Pendiente obsoleto y consulta no cancelada: `65ffc95`; IDs: `36701dc` | Estado remoto autoritativo y disponibilidad | Móvil/MS2/MS3 |
| CODEX-11 | PARTIAL | Borrador compatible recuperado tras respuesta perdida; incompatible conserva incertidumbre | PARTIAL | No se atribuye autoría al borrador concurrente | Identidad/precondición entre clientes y D-2 | Móvil/MS3/negocio |
| CODEX-12 | FIXED | Cancelación 101 accesible; barrido acotado y cancelable | FIXED_LOCAL | Límites del barrido reforzados: `ae4f913` | Aislamiento/concurrencia remotos | Móvil/MS2 |
| CODEX-13 | FIXED | Usuario 2001 mecánico accesible; mismo paginador controlado | FIXED_LOCAL | Límites/sesión reforzados: `ae4f913` | Dataset/roles reales | Móvil/MS1/QA |
| CODEX-14 | FIXED | Siete mutaciones detectadas; denegación de recurso ajeno discriminante; humo web con retorno | FIXED_LOCAL, alcance focal | No se simulan los paneles de H; no cubre toda combinación de acciones | Autorización real, Android y matriz completa por rol | Móvil/QA/MS1..4 |
| CODEX-15 | FIXED | Segundos/fecha GMT, cancelación, máximo y escrituras sin retry; dos pruebas nuevas de plazo | FIXED_LOCAL, formatos probados | El plazo solo sumaba esperas: `d9a48ef` | Red/dispositivo real y formatos HTTP históricos no exhaustivos | Móvil/QA |
| CODEX-16 | PENDIENTE | Consulta npm actual: 22 moderadas, 0 altas/críticas, 55 rutas del lock | OPEN_DEPENDENCIES | Ninguna dependencia cambiada | Ruta de actualización compatible y aceptación de riesgo | Móvil/infraestructura |
| CODEX-17 | FIXED | Parser exacto y nuevos endpoints de recuperación rechazan >MAX_SAFE y notación científica | **PARTIAL** | Recuperación nueva aún convertía IDs: `36701dc` | Conversiones antiguas en creación de orden y mappers; dos contraejemplos aislados | Móvil/contrato, fase posterior |
| CODEX-18 | BLOCKED_ENV | Sin validación autenticada desplegada; health histórico no se tomó como actual | BLOCKED_ENV | No se declara disponibilidad actual a partir de informes | Cuentas/dataset, ventana estable, digests/migraciones | Infraestructura/MS1..4/gateway/QA |

## Regresiones reproducidas y corregidas

| ID | Reproducción antes de corregir | Causa e impacto | Solución acotada / evidencia |
|---|---|---|---|
| R-36-01 | `presupuesto-rojo`: 3 fallos; ESLint inicial 49 | Estado pendiente del recurso anterior; error no recuperado con refresh; dependencia incompleta y transporte vivo al desmontar | Componente por identidad, callback separado, presupuesto como dependencia y AbortSignal. `65ffc95`; cuatro controles `correccion1-final-*` verdes |
| R-36-02 | `paginacion-rojo`: 6 fallos | El servicio descartaba metadatos antes del hook; repetición final aceptada; mezcla de sesiones; total incompatible; reloj solo en timer | Página explícita, validación y control por generación/recursos. `ae4f913`; `paginacion-final-*` |
| R-36-03 | `notificaciones-rojo`: 4 fallos | Recorrido nuevo sin plazo/límite global; resultado de otra sesión; última página duplicada aceptada | Tiempo/páginas/filas, generación y rechazo de repetición. `5077926`; `notificaciones-final-*` |
| R-36-04 | `retry-rojo`: 2 fallos | Transporte no consume el presupuesto; reenvíos mantienen timeout completo | Tiempo transcurrido más espera y timeout restante. `d9a48ef`; `retry-*` |
| R-36-05 | `ms3-rojo`: 1 fallo | Avanzar por filas sin detectar página enteramente repetida permite declarar fin con filas faltantes | Error explícito y bloqueo hasta actualizar; máximo de acumulación. `32cd477`; `ms3-*` |
| R-36-06 | `ids-recuperacion-rojo`: 4 fallos | Nuevas acciones de recuperación usan Number antes de acreditar ID exacto | `requireContractId` para presupuesto/orden antes de transporte. `36701dc`; `ids-*` |

Las dos advertencias `axios.CanceledError` eran acceso a una exportación nombrada mediante default; se importa `CanceledError` directamente. No cambiaban el tipo de cancelación. La tercera advertencia señalaba una dependencia real del efecto; no se resolvió agregando un objeto `actions` recreado que disparase consultas repetidas. Las factories de rutas son estables; las pruebas también reemplazan el contenedor de acciones conservando el callback. No se añadieron supresiones.

## Pendientes anteriores y límites de alcance

**ID-LEGACY, medio:** `RealOrderAdapter.createOrder` acepta `'1e3'` y lo convierte en 1000. `mapSparePartResponse` acepta un número entero mayor que MAX_SAFE_INTEGER. Dos expectativas de rechazo fallan en una copia aislada de `c675873`: [evidencia](evidencias/ids-residuales-aislado.log). `git blame` atribuye esas líneas a `f25ae44` y `5c8a9fd`, anteriores a 3.5. No son regresiones introducidas por esta fase y su corrección excede la autorización dada. Propuesta: aplicar el parser estricto en todos los límites DTO/modelo/ruta y validar consumidores legacy en una fase autorizada. **No se aceptan como transformaciones correctas ni se cierra CODEX-17.**

**CANCEL-TRANSPORT, medio:** `useDataQuery` entrega una señal y descarta respuestas reemplazadas; varios loaders antiguos de presupuestos/catálogos no propagan esa señal hasta HTTP. `useLoadMore` invalida resultados al cambiar la primera página, pero carece de una API de aborto de transporte para sus loaders MS3 actuales. Los límites operacionales añadidos no sustituyen esa cancelación. Propagarla de punta a punta requiere modificar interfaces y consumidores no introducidos en 3.5; queda propuesta, sin refactorización transversal automática.

**RETENCIÓN, medio:** el diario guarda un registro por usuario/recurso, sin TTL ni índice de limpieza. Una incertidumbre de meses conserva identidad; no se elimina automáticamente. Muchas combinaciones pueden agotar almacenamiento, lo que bloquea nuevas escrituras antes del POST. Se necesita una política de conciliación/retención; borrar claves inciertas no es una solución segura. No se incorporó una interfaz nueva de resolución ni se prometió tolerancia a borrado de datos.

**UI-NOTIF, alcance:** el modo real Cliente no expone bandeja de notificaciones. No es una regresión nueva ni se agrega funcionalidad para completar el recorrido solicitado. El adaptador está probado con mocks contractuales; la aceptación de la bandeja permanece pendiente de alcance/QA/MS1.

**VEHÍCULO-DB, externo:** entero seguro JavaScript no equivale a rango de columna Integer. Se conserva el riesgo previo de un error de base para año/kilometraje enormes, sin inventar restricciones de negocio. Responsable: MS2/contrato.

## Bloqueos externos que permanecen abiertos

| Ticket | Pendiente | Responsable |
|---|---|---|
| B-01 | Cierre de orden sin coordinación completa de consumo/remanentes | MS2/MS3/negocio |
| B-02 | Liberar piezas retiradas del objetivo | MS3 |
| B-03 | Reserva diferida, pendientes y confirmación coherentes | MS3/MS2 |
| B-04 | Existencia de orden en referencias de movimientos administrativos | MS3 |
| B-05 | Identidad completa de consumo por lote | MS3 |
| B-06 | Namespace y resultado vacío durable de liberación | MS3 |
| B-07 | Déficit físico frente a compromisos | MS3/negocio |
| B-08 | Estado/materiales al aprobar modificación | MS3/MS2/negocio |
| B-09 | Estado remoto ausente/inválido no debe permitir escritura | MS3/MS2 |
| B-10 | Compensación con commit incierto de evidencias | MS4 |
| B-11 | Orden total estable en paginación de evidencias | MS4 |

Su detalle y criterios de aceptación siguen en la [matriz de responsabilidades anterior](../auditoria-backend-readonly/09-matriz-responsabilidades.md) y [tickets](../auditoria-backend-readonly/10-tickets-segundo-anio.md). Ninguno se cierra con pruebas del móvil.
