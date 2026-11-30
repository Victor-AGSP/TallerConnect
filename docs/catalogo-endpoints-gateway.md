# Catálogo final de endpoints y diferencias — Sprint 3

Reconciliación documental SCRUM-131, 28-11-2026. Fuentes: frontend de la rama `fix/sprint3-cierre-pendientes-fase-5-1` tras `e2e19e47710bcf89cfec9137d61a45ab7f2a265e`, integrado desde `e8c089d18657fd2cb90294cb919234ba59309bb0`; backend de solo lectura `9e4df5428d171be4b5c1ed507f2620ae7438e461`, OpenAPI `backend/docs/openapi/sgtm-gateway-3.1.0.json` (versión 3.1.0), contrastado con routers y esquemas Python. No se modificó el backend.

**SIN_VERIFICACION_AUTENTICADA**: este catálogo acredita concordancia estática de métodos/rutas y revisión de transformaciones; no acredita ejecución autenticada, persistencia, autorización real ni salud actual del despliegue. Las pruebas locales utilizan adaptadores y fixtures. Los códigos siguientes son declarados por OpenAPI, no respuestas observadas en esta fase; dependencias de autenticación pueden generar códigos adicionales.

La base activa de integración es `https://api-tallerconnect.inf.uct.cl/api`; el proxy web institucional permitido es `https://frontend-movil.inf.uct.cl/api` (`src/config/env.ts`, `nginx.conf`). Todas las rutas siguientes son relativas a esa base. Las referencias a Vercel de documentos históricos no son una URL vigente. No se debe concatenar `/ms1`…`/ms4`: `backend/gateway/rutas.py` distribuye los prefijos funcionales a cada servicio.

## Inventario reproducible

61 operaciones concretas consumidas por el frontend, extraídas de 96 puntos de llamada mediante AST TypeScript y contrastadas por método/ruta normalizada con el OpenAPI agregado: 61/61 presentes. Los 13 puntos dinámicos restantes son los wrappers genéricos de `api/client.ts` y `api/pagination.ts`, revisados por separado; no representan 13 endpoints adicionales. Este inventario incluye adaptadores y métodos disponibles, aunque no todos tengan un consumidor visual actual (por ejemplo, `getNotices()` y `getAdminSummary()`). No equivale a 61 flujos ejecutados.

Fuentes exactas y líneas en [JSON de operaciones](cierre-sprint3-fase-5-1/evidencias/SCRUM-131-endpoints.json), [llamadas AST](cierre-sprint3-fase-5-1/evidencias/SCRUM-131-frontend-calls.json) y [CSV](cierre-sprint3-fase-5-1/evidencias/SCRUM-131-endpoints.csv). El prefijo `/api` se omite una sola vez; los nombres de parámetros provienen del contrato y pueden diferir del identificador local sin cambiar la ruta.

## MS1 — autenticación y notificaciones

| Método | Ruta | Códigos declarados OpenAPI | Referencias frontend |
|---|---|---|---|
| `POST` | `/auth/login` | 200, 401, 403, 404, 422, 429, 500, 502, 503, 504 | `src/services/auth.service.ts:159` |
| `GET` | `/auth/me` | 200, 401, 404, 500, 502, 503, 504 | `src/services/auth.service.ts:187`; `src/services/auth.service.ts:241` |
| `GET` | `/auth/usuarios` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:327`; `src/services/order-lifecycle.service.ts:270` |
| `GET` | `/notificaciones` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/notifications.service.ts:368` |
| `PATCH` | `/notificaciones/leer-todas` | 204, 401, 404, 500, 502, 503, 504 | `src/services/notifications.service.ts:504` |
| `PATCH` | `/notificaciones/{notificacion_id}/leer` | 204, 401, 404, 422, 500, 502, 503, 504 | `src/services/notifications.service.ts:491` |

## MS2 — vehículos, órdenes y perfil cliente

| Método | Ruta | Códigos declarados OpenAPI | Referencias frontend |
|---|---|---|---|
| `POST` | `/clientes/perfil` | 200, 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/client-profile.service.ts:30` |
| `GET` | `/ordenes` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:321`; `src/services/orders.service.ts:381`; `src/services/orders.service.ts:389` |
| `POST` | `/ordenes` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/orders.service.ts:412` |
| `GET` | `/ordenes/cancelaciones/pendientes` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:336`; `src/services/notifications.service.ts:266`; `src/services/order-lifecycle.service.ts:202`; `src/services/order-lifecycle.service.ts:202` |
| `GET` | `/ordenes/configuracion/capacidad/ingresos-diarios` | 200, 401, 403, 404, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:344`; `src/services/notifications.service.ts:274` |
| `GET` | `/ordenes/configuracion/capacidad/mecanicos` | 200, 401, 403, 404, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:340`; `src/services/notifications.service.ts:270` |
| `GET` | `/ordenes/{orden_id}` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/components/budgets/budget-edit-actions.ts:103`; `src/services/orders.service.ts:400`; `src/services/orders.service.ts:401` |
| `GET` | `/ordenes/{orden_id}/bitacora` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/order-log.service.ts:63` |
| `POST` | `/ordenes/{orden_id}/bitacora` | 201, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/order-log.service.ts:97` |
| `POST` | `/ordenes/{orden_id}/cancelacion` | 200, 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/order-lifecycle.service.ts:191` |
| `POST` | `/ordenes/{orden_id}/cancelacion/confirmacion` | 200, 401, 403, 404, 409, 500, 502, 503, 504 | `src/services/order-lifecycle.service.ts:214` |
| `POST` | `/ordenes/{orden_id}/devolucion` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/order-lifecycle.service.ts:175` |
| `POST` | `/ordenes/{orden_id}/entrega` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/order-lifecycle.service.ts:164` |
| `PATCH` | `/ordenes/{orden_id}/estado` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/orders.service.ts:447` |
| `GET` | `/ordenes/{orden_id}/historial` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/orders.service.ts:475` |
| `PUT` | `/ordenes/{orden_id}/mecanico` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/orders.service.ts:466` |
| `GET` | `/vehiculos` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:324`; `src/services/vehicles.service.ts:296`; `src/services/vehicles.service.ts:303`; `src/services/vehicles.service.ts:305`; `src/services/vehicles.service.ts:313`; `src/services/vehicles.service.ts:315` |
| `POST` | `/vehiculos` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/vehicles.service.ts:339` |
| `GET` | `/vehiculos/asignados` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/vehicles.service.ts:296`; `src/services/vehicles.service.ts:323`; `src/services/vehicles.service.ts:325` |
| `GET` | `/vehiculos/{vehiculo_id}` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/vehicles.service.ts:332` |
| `PATCH` | `/vehiculos/{vehiculo_id}` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/vehicles.service.ts:361` |

## MS3 — presupuestos, repuestos, proveedores e inventario

| Método | Ruta | Códigos declarados OpenAPI | Referencias frontend |
|---|---|---|---|
| `GET` | `/inventario/alertas` | 200, 401, 403, 404, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:333`; `src/services/inventory.service.ts:227`; `src/services/notifications.service.ts:263` |
| `POST` | `/inventario/disponibilidad` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/inventory.service.ts:102` |
| `GET` | `/inventario/movimientos` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/inventory.service.ts:246` |
| `POST` | `/inventario/movimientos` | 200, 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/inventory.service.ts:283` |
| `GET` | `/inventario/ordenes/{orden_id}/disponibilidad` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/order-lifecycle.service.ts:225` |
| `POST` | `/inventario/ordenes/{orden_id}/disponibilidad` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/order-lifecycle.service.ts:241` |
| `GET` | `/inventario/stock/{repuesto_id}` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/inventory.service.ts:209` |
| `GET` | `/inventario/umbral-general` | 200, 401, 403, 404, 500, 502, 503, 504 | `src/services/inventory.service.ts:297` |
| `PUT` | `/inventario/umbral-general` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/inventory.service.ts:313` |
| `GET` | `/presupuestos` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/admin-dashboard.service.ts:330`; `src/services/budgets.service.ts:698`; `src/services/budgets.service.ts:701`; `src/services/budgets.service.ts:1156` |
| `POST` | `/presupuestos` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:764` |
| `POST` | `/presupuestos/decisiones/{decision_id}/aplicacion` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:1253` |
| `GET` | `/presupuestos/{presupuesto_id}` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:725`; `src/services/budgets.service.ts:1168` |
| `GET` | `/presupuestos/{presupuesto_id}/envio-inicial` | 200, 401, 404, 409, 422, 500, 502, 503, 504 | `src/components/budgets/budget-edit-actions.ts:101` |
| `POST` | `/presupuestos/{presupuesto_id}/envio-inicial/aplicacion` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/components/budgets/budget-edit-actions.ts:87` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:775` |
| `GET` | `/presupuestos/{presupuesto_id}/versiones/{numero}` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:750` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones/{numero}/decision` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:816`; `src/services/budgets.service.ts:1224` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones/{numero}/envio` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:798` |
| `PUT` | `/presupuestos/{presupuesto_id}/versiones/{numero}/items` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/budgets.service.ts:787` |
| `GET` | `/proveedores` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:667`; `src/services/parts.service.ts:668`; `src/services/providers.service.ts:342`; `src/services/providers.service.ts:345` |
| `POST` | `/proveedores` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/providers.service.ts:371` |
| `DELETE` | `/proveedores/{proveedor_id}` | 204, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/providers.service.ts:399` |
| `GET` | `/proveedores/{proveedor_id}` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:694`; `src/services/providers.service.ts:357` |
| `PATCH` | `/proveedores/{proveedor_id}` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/providers.service.ts:390` |
| `GET` | `/repuestos` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:385`; `src/services/parts.service.ts:388`; `src/services/parts.service.ts:639`; `src/services/parts.service.ts:640` |
| `POST` | `/repuestos` | 201, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:420` |
| `DELETE` | `/repuestos/{repuesto_id}` | 204, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:463` |
| `GET` | `/repuestos/{repuesto_id}` | 200, 401, 403, 404, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:400` |
| `PATCH` | `/repuestos/{repuesto_id}` | 200, 401, 403, 404, 409, 422, 500, 502, 503, 504 | `src/services/parts.service.ts:454` |

## MS4 — evidencias

| Método | Ruta | Códigos declarados OpenAPI | Referencias frontend |
|---|---|---|---|
| `GET` | `/evidencias` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/evidence.service.ts:319`; `src/services/evidence.service.ts:796` |
| `POST` | `/evidencias` | 201, 400, 401, 403, 404, 409, 413, 415, 422, 500, 502, 503, 504 | `src/services/evidence.service.ts:295`; `src/services/evidence.service.ts:764` |
| `GET` | `/evidencias/{evidencia_id}` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/evidence.service.ts:326` |
| `GET` | `/evidencias/{evidencia_id}/descarga` | 200, 401, 404, 422, 500, 502, 503, 504 | `src/services/evidence.service.ts:333`; `src/services/evidence.service.ts:824` |

## Notificaciones: contrato efectivo y límites

Fuentes principales: `src/services/notifications.service.ts:349` (`withContract`), `:367` (`requestPage`), `:386` (recorrido), `:442` (consulta), `:456` (conteo), `:473` y `:494` (lectura); `src/schemas/notification-dto.schema.ts:56`; `src/mappers/notification.mapper.ts:142`. Contraste: `backend/services/ms1_auth/routers/notificaciones.py` y `schemas/notificacion.py` de la copia identificada arriba.

| Aspecto | Contrato MS1 | Implementación efectiva / alcance |
|---|---|---|
| Consulta y paginación | GET, `limite` 1–100 (50 por defecto), `offset` ≥0 (0 por defecto), `solo_no_leidas` booleano | Envía `limite=100`, `offset` acumulado por filas recibidas y el filtro de no leídas cuando se solicita. No envía `rol`, `categoria`, `skip` ni `limit` al servidor. Filtros de categoría/orden y presentación son locales. |
| Totales | `X-Notificaciones-Total`: total del usuario o de sus no leídas cuando se filtra. `X-Notificaciones-No-Leidas`: total de no leídas del usuario. Cuerpo: array. | Usa total para terminar; sin cabecera, recorre hasta página corta. Deduplica IDs; rechaza total cambiante, páginas inválidas, vacías prematuras o repetidas. Límites `LIST_MAX_PAGES`, `LIST_MAX_ITEMS` y 30 s con cancelación evitan recorrido ilimitado. |
| Conteo | Cabecera de no leídas, no un campo del cuerpo | Sin filtros de categoría/orden consulta `offset=0, limite=1` y lee cabecera; si falta, recorre no leídas. Con esos filtros cuenta el resultado filtrado localmente. |
| Lectura individual | PATCH `/notificaciones/{notificacion_id}/leer`, sin cuerpo; 204 sin contenido. ID inválido: 422; inexistente o de otro destinatario: 404 en router. | `markAsRead()` valida ID y espera `void`; no intenta mapear el cuerpo vacío. No utiliza `/leida` ni envía `{leida:true}`. |
| Lectura global | PATCH `/notificaciones/leer-todas`, sin cuerpo; 204 sin contenido | `markAllAsRead()` devuelve `Promise<void>`. No usa POST ni interpreta un campo `actualizadas`. |
| Campos | `notificacion_id`, `tipo`, `orden_id`, `vehiculo_id`, `titulo`, `mensaje`, `ocurrido_en`, `creado_en`, `leida`, `leida_en`; adicionales nullable `solicitud_id`, `presupuesto_id`, `repuesto_id` | `notificacionRespuestaSchema` valida forma y IDs; `mapContractNotification` convierte IDs a string/null y conserva contexto/fechas. `tipo` determina categoría; prioridad `normal` y `targetRole=all` son decisiones móviles, no campos entregados por MS1. Los timestamps se validan como texto no vacío, no se afirma validación ISO estricta. |
| Identidad | El principal autenticado determina `destinatario_id`; no se selecciona otro usuario mediante query. | La app no envía rol como identidad. La generación de sesión se comprueba antes/después de consultas; respuestas de una sesión anterior se cancelan. `expireSession` mantiene el incremento de generación. Las pruebas simuladas no sustituyen comprobar aislamiento contra cuentas reales. |
| Errores | Router puede responder 500 ante persistencia y la dependencia Bearer rechaza credenciales; OpenAPI puede omitir códigos de dependencias. | 401/403/5xx no se convierten en éxito de bandeja ni en fallback por indisponibilidad contractual. La consulta usa `skipSessionLogoutOn403`; un 403 conserva la sesión y se propaga. |
| Activación y alternativa | API dedicada opcional por configuración móvil | `EXPO_PUBLIC_ENABLE_NOTIFICATIONS_API` es false por defecto. Desactivada o ante 404/501 de consulta, se usa derivación operativa desde órdenes/presupuestos/repuestos, con lecturas en memoria; no es persistencia de bandeja MS1. No hay avisos ficticios de respaldo. `getNotices()` agrega inventario/cancelaciones/capacidad y no tiene consumidor visual efectivo acreditado. |

La paginación por offset de MS1 no ofrece snapshot. Deduplicar y advertir cambios de total mitiga inconsistencias; no resuelve inserciones que mantengan el mismo total ni garantiza una fotografía transaccional. No se declara resuelta esa limitación del backend.

El esquema `notificationResponseDtoSchema` y `mapNotificationResponse` son compatibilidad antigua; no describen el pipeline contractual real. La pantalla cliente efectiva es `src/components/notifications/ClientNotificationsScreen.tsx`. Pruebas pertinentes: `notifications-phase35`, `notifications-safety-phase36`, `client-notifications-entry-phase37`, `client-notifications-route-phase37` y `src/__tests__/notifications.service.test.ts`.

## Parámetros y transformaciones de los demás dominios

- MS1: login envía credenciales al endpoint dedicado, `auth/me` recupera identidad. Los diagnósticos no deben serializar cuerpos, cabeceras ni objetos Axios; SCRUM-151 aplica metadatos permitidos. Expiración de sesión y respuestas tardías siguen controladas por generación.
- MS2: listas de vehículos y órdenes utilizan `limite`/`desde` y `X-Total-Count` mediante `api/pagination.ts`. Los filtros de negocio no soportados se aplican localmente. No se atribuye propietario de orden a `creado_por_id`; el filtrado por propietario no disponible se rechaza. `POST /clientes/perfil` asegura el perfil cliente; es una escritura real disponible, no una consulta ejecutada en esta fase.
- MS3: presupuestos, repuestos y proveedores emplean páginas con arrays `presupuestos`, `repuestos` o `proveedores` (según recurso), `total`, `desde`, `limite`; las proyecciones móviles pueden llamarlos `items`. Builders traducen alias de UI a `orden_id`, `proveedor_id`, `q`, `bajo_umbral`, `con_stock`, `ordenar`, `desde`, `limite` según cada servicio. No se envían indistintamente todos los filtros a todos los endpoints. Presupuestos usan versiones, decisiones y aplicación; no existe el antiguo `/aprobar` en los consumidores. El método simple `getBudgets()` no garantiza recorrer todas las páginas. Ver matriz de transformaciones para modelos de UI y administración.
- MS4: listado `GET /evidencias` exige `orden_id`; detalle/descarga usan UUID de evidencia. La subida es multipart. La descarga devuelve URL temporal y expiración; no se registran URLs firmadas completas. No hay DELETE de evidencia ni listado `/ordenes/{id}/evidencias` en este inventario. El adaptador no recorre automáticamente la paginación completa de MS4: una primera página no demuestra lista exhaustiva.
- 204 de eliminación de repuestos/proveedores y de lectura de notificaciones no requiere parsear JSON. Operación aceptada no equivale a confirmación de todos sus efectos entre microservicios. `operationOutcome` y la conciliación móvil son mitigaciones; no reparan atomicidad de backend.

## Diferencias resueltas, intencionales y pendientes

| Situación | Clasificación | Evidencia / condición pendiente |
|---|---|---|
| Rutas, método, cuerpo y 204 de lectura de notificaciones; parámetros y conteos | RESUELTA EN FRONTEND; descripción anterior obsoleta | Servicio y esquema efectivos anteriores; pruebas locales. Validación autenticada desplegada pendiente. |
| Catálogo omitía 17 operaciones y describía dos operaciones de notificaciones incorrectas | RESUELTA DOCUMENTALMENTE en SCRUM-131 | Inventario de 61 operaciones; verificador estático antes/después. No se agregó funcionalidad. |
| Base histórica Vercel, endpoints `/aprobar`, `/ajustar-stock` y tipos/esquemas inexistentes citados por matriz anterior | RESUELTA DOCUMENTALMENTE | Base institucional y rutas/cadena actuales; matriz adjunta sustituida. Se conservan evidencias históricas en sus carpetas. |
| DTO numérico a ID string, campos de UI, categorías/prioridad derivadas, modelos Part/SparePart y Provider/Supplier distintos | DIFERENCIA INTENCIONAL | Mappers/proyecciones; SCRUM-129 centraliza los DTO equivalentes y distribuidor sin fusionar conceptos de dominio diferentes. |
| Bearer puede devolver códigos no enumerados por OpenAPI; evidencia 400 usa mensaje normalizado/detail cuando es seguro | LIMITACIÓN DE DESCRIPCIÓN / TRATAMIENTO GENÉRICO | Routers, dependencias y normalización HTTP. No afirmar cobertura de respuestas reales solo por el documento. |
| Integración autenticada y permisos/descarga MS4 después de una corrección de storage | SIN_VERIFICACION_AUTENTICADA | Requiere sesión autorizada y disponibilidad real. Los registros históricos 503 son diagnósticos pertinentes, no una medición de salud actual. |
| D-4: consistencia de inventario al cerrar/cancelar órdenes | PENDIENTE BACKEND | El frontend evita confirmar efectos inciertos, pero no corrige consumo/liberación/transacciones. Revalidar en entorno autorizado tras corrección externa. |
| B-01 a B-11 | HALLAZGOS BACKEND ABIERTOS; no subsanados aquí | Detalle abajo y auditoría de backend. No forman parte del porcentaje de los 112 tickets. |

### Hallazgos del backend que siguen pendientes

Se preserva el alcance y evidencia de [tickets B-01 a B-11](auditoria-backend-readonly/10-tickets-segundo-anio.md) y de [auditoría de backend](auditoria-backend-readonly/). No se afirma corrección por mitigar en frontend:

- **B-01**: cierre sin conciliación de inventario; **B-02**: modificación no libera piezas retiradas; **B-03**: reserva diferida y confirmación inconsistentes.
- **B-04**: movimiento con referencia de orden no verificada; **B-05**: identidad incompleta del consumo por lote; **B-06**: liberación confunde prefijos y no conserva resultados vacíos.
- **B-07**: ajuste físico sin cobertura de compromisos; **B-08**: modificación aprobada con faltantes conserva reparación; **B-09**: estado remoto inválido permite seguir validando.
- **B-10**: investigar compensación de evidencia ante commit incierto (incertidumbre, no fallo de compensación demostrado); **B-11**: paginación de evidencias sin desempate único. Este último se suma al límite del adaptador, sin confundirlos.

Los responsables externos son los equipos propietarios de MS2/MS3 para orden/inventario y MS4/integración para evidencia, según cada ficha. El equipo móvil debe conservar tratamiento seguro y aportar reproducción autorizada; no modificar esos servicios en esta fase.

## Endpoints auxiliares y vigencia de las evidencias

Fuera de las 61 operaciones de servicios, `src/stores/connectivityStore.ts` hace un GET directo a la base API para conectividad y considera respuestas HTTP de rechazo como señal de servidor alcanzable. No prueba salud funcional. `scripts/smoke-api.mjs` consulta salud Gateway/MS2 y una ruta protegida con token artificial; no se ejecutó contra servicios desplegados en esta fase. Son diagnósticos auxiliares, no endpoints de negocio nuevos.

[Integración final](integracion-final-20261128/08-funcionalidades-preservadas.md), [contratos Gateway vehículos/órdenes](contratos-reales-gateway-vehiculos-ordenes.md), [fixtures y mappers](fixtures-anonimizadas-y-regresion-mappers.md) y documentos de Sprint conservan antecedentes. Cualquier afirmación antigua de notificaciones pendientes o URL Vercel se interpreta con su fecha; este catálogo y la matriz reconciliada describen el estado estático vigente. Las respuestas históricas atribuidas a roles no se reutilizan como si fueran una ejecución actual.


## Integración del 30-11-2026

Se conserva la referencia reconciliada del Sprint 3.

Aporte adicional de Leo/Develop:
[catalogo-endpoints-gateway-aporte-leo-20261129](catalogo-endpoints-gateway-aporte-leo-20261129.md).

La documentación debe actualizarse nuevamente después de
validar el código unificado.
