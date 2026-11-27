# Matriz de cobertura de endpoints (gateway 3.1.0), revalidada en la Fase 2

- **Fuente:** `https://api-tallerconnect.inf.uct.cl/openapi.json` (SGTM, API Gateway 3.1.0), 94 operaciones, descargado el 2026-11-26.
- **Uso en el frontend:** búsqueda de llamadas `apiClient` en `src/services` y de los métodos de servicio en `src/app`, `src/components`, `src/hooks` y `src/stores`.

## Qué prueba cada columna

| Columna | Evidencia |
|---|---|
| OpenAPI | Está declarado en el OpenAPI del gateway. |
| Código backend | **NO VERIFICABLE**: no hay acceso a los repositorios de MS1–MS4. |
| Publicado en gateway | Solo para GET: respuesta de un GET anónimo hecho el 2026-11-26 con los ids reemplazados por `1`. |
| Cliente HTTP | Servicio del frontend que construye la solicitud. |
| Pantalla | Vista que lo invoca. |
| Validado con mocks | Suite Jest que comprueba la ruta, el método, el cuerpo o el mapeo con el cliente HTTP real y un adaptador de red simulado, o con el servicio simulado. |
| Validado real autenticado | **No para ninguno**: no existen cuentas QA. |

### Qué demuestra el sondeo del gateway

Según su OpenAPI, el gateway **no valida el JWT**. Lo reenvía al microservicio, y responde él mismo `404 RUTA_NO_ENCONTRADA` y `405 METODO_NO_PERMITIDO`.

Se verificó así: `GET /api/ruta-inexistente-xyz`, `/api/ordenes/1/no-existe`, `/api/repuestos/1/xyz` y `/api/notificaciones/1/leida` responden **404** sin token.

Por eso, un **401** en un GET indica dos cosas:
1. El gateway tiene publicada esa ruta GET.
2. Algún servicio aguas abajo rechazó la solicitud por falta de credenciales.

**No** demuestra que el endpoint funcione, que el contrato se cumpla ni que el rol esté autorizado.

Las rutas de escritura no se sondearon: no se envían solicitudes POST, PUT, PATCH ni DELETE a un entorno compartido sin autorización.

### Totales

| Estado | Endpoints |
|---|---|
| IMPLEMENTADO Y VALIDADO | 0 (requiere autenticación real) |
| IMPLEMENTADO SIN VALIDACIÓN REAL | 54 |
| IMPLEMENTACIÓN PARCIAL | 2 |
| NO IMPLEMENTADO | 17 |
| NO APLICA AL FRONTEND | 21 |
| ERROR DE INTEGRACIÓN | 0 (los 2 de la fase 1 se corrigieron en AUD-04) |
| CONTRATO INCONSISTENTE | 0 |
| BLOQUEADO POR BACKEND | 0 endpoints; las funcionalidades bloqueadas están en el README, sección 7 |

`/api/health` respondió 200 sin token. Es el único endpoint con respuesta real verificada, pero el frontend no lo consume.

| MS | Método | Endpoint | Funcionalidad | OpenAPI | Código backend | Publicado en gateway (sondeo anónimo) | Cliente HTTP | Pantalla | Validado con mocks | Validado real autenticado | Estado | Nota |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Gateway | GET | `/` | Indice | Sí | NO VERIFICABLE | GET 200 | — | — | — | No | NO APLICA AL FRONTEND |  |
| Gateway | GET | `/api/health` | Health | Sí | NO VERIFICABLE | GET 200 | — | scripts/demo-preflight.sh | — | No | NO APLICA AL FRONTEND | Anónimo 200: único endpoint validado en real. |
| Gateway | GET | `/api/health/servicios` | Health Servicios | Sí | NO VERIFICABLE | GET 503 | — | scripts/demo-preflight.sh | — | No | NO APLICA AL FRONTEND | 503 transitorio durante el sondeo; luego 200. |
| Gateway | GET | `/api/health/servicios/{servicio}` | Diagnostico Servicio | Sí | NO VERIFICABLE | GET 503 | — | — | — | No | NO APLICA AL FRONTEND |  |
| MS1 | POST | `/api/auth/register` | Registrar cliente | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Sin pantalla de registro de Cliente (fuera del alcance verificado de esta fase). |
| MS1 | POST | `/api/auth/login` | Iniciar sesión | Sí | NO VERIFICABLE | No sondeado (escritura) | auth.service | (auth)/login | auth-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS1 | GET | `/api/auth/me` | Usuario actual | Sí | NO VERIFICABLE | GET 401 | auth.service | rehidratación de sesión | auth-session.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS1 | POST | `/api/notificaciones/dispositivos` | Registrar mi dispositivo para push FCM | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Push FCM y diagnóstico de entregas: sin requisito en la app. |
| MS1 | GET | `/api/notificaciones/dispositivos` | Listar mis dispositivos | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND | Push FCM y diagnóstico de entregas: sin requisito en la app. |
| MS1 | DELETE | `/api/notificaciones/dispositivos/{dispositivo_id}` | Desactivar mi dispositivo | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Push FCM y diagnóstico de entregas: sin requisito en la app. |
| MS1 | GET | `/api/notificaciones/{notificacion_id}/entregas` | Consultar mis intentos de correo y push | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND | Push FCM y diagnóstico de entregas: sin requisito en la app. |
| MS1 | POST | `/api/notificaciones/{notificacion_id}/reintentos` | Reintentar canales fallidos de mi aviso | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Push FCM y diagnóstico de entregas: sin requisito en la app. |
| MS1 | PATCH | `/api/notificaciones/leer-todas` | Marcar todos mis avisos como leídos | Sí | NO VERIFICABLE | No sondeado (escritura) | notifications.service | — | notifications.service.test | No | IMPLEMENTACIÓN PARCIAL | Ídem. |
| MS1 | PATCH | `/api/notificaciones/{notificacion_id}/leer` | Marcar un aviso propio como leído | Sí | NO VERIFICABLE | No sondeado (escritura) | notifications.service | — | notifications.service.test | No | IMPLEMENTACIÓN PARCIAL | Ruta corregida en AUD-04; sin bandeja en UI. |
| MS1 | GET | `/api/notificaciones` | Consultar mis notificaciones | Sí | NO VERIFICABLE | GET 401 | notifications.service | panel admin (flag) | notifications.service.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | P3: envía `role`, que no es parámetro del contrato. |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/disponibilidad` | Confirmar disponibilidad y reservar repuestos | Sí | NO VERIFICABLE | No sondeado (escritura) | order-lifecycle.service | detalle de orden admin 4→5 (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/inventario/ordenes/{orden_id}/disponibilidad` | Validar el stock para lo que falta usar en una orden | Sí | NO VERIFICABLE | GET 401 | order-lifecycle.service | detalle de orden admin, Esperando repuestos (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | POST | `/api/clientes/perfil` | Preparar mi perfil Cliente | Sí | NO VERIFICABLE | No sondeado (escritura) | client-profile.service | tras login de Cliente (AUD-05) | auth-client-profile.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Requisito del contrato antes de vehículos/órdenes. |
| MS2 | GET | `/api/clientes/perfil` | Consultar mi perfil Cliente | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND | El POST idempotente ya devuelve el perfil. |
| MS2 | POST | `/api/vehiculos` | Registrar un vehículo | Sí | NO VERIFICABLE | No sondeado (escritura) | vehicles.service | (cliente)/mis-vehiculos (AUD-08) | vehicle-form.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Solo Cliente. |
| MS2 | GET | `/api/vehiculos` | Listar vehículos | Sí | NO VERIFICABLE | GET 401 | vehicles.service + getAllMs2Pages | listados admin/cliente, panel | ms2-pagination.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | AUD-07: recorre todas las páginas. |
| MS2 | GET | `/api/vehiculos/asignados` | Listar vehículos asignados al mecánico | Sí | NO VERIFICABLE | GET 401 | vehicles.service + getAllMs2Pages | (mecanico)/vehiculos-asignados | ms2-pagination.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | AUD-07. |
| MS2 | GET | `/api/vehiculos/{vehiculo_id}` | Consultar un vehículo | Sí | NO VERIFICABLE | GET 401 | vehicles.service | */vehiculos/[id] | vehicle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | PATCH | `/api/vehiculos/{vehiculo_id}` | Actualizar parcialmente un vehículo | Sí | NO VERIFICABLE | No sondeado (escritura) | vehicles.service | (cliente)/vehiculos/[id] (AUD-08) | vehicle-form.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Solo campos cambiados; patente inmutable. |
| MS2 | GET | `/api/ordenes/nuevas-atenciones` | Listar solicitudes de nueva atención visibles | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | GET | `/api/ordenes/nuevas-atenciones/{solicitud_id}` | Consultar una solicitud de nueva atención visible | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | POST | `/api/ordenes/nuevas-atenciones/{solicitud_id}/revision` | Confirmar revisión administrativa de nueva atención | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | POST | `/api/ordenes/nuevas-atenciones/{solicitud_id}/orden` | Generar orden vinculada a solicitud aceptada | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | POST | `/api/ordenes/{orden_id}/nueva-atencion` | Solicitar nueva atención de una orden cancelada propia | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | POST | `/api/ordenes` | Crear una orden de trabajo | Sí | NO VERIFICABLE | No sondeado (escritura) | orders.service via order-lifecycle | (admin)/vehiculos/[id] «Crear orden» (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | GET | `/api/ordenes` | Listar órdenes visibles | Sí | NO VERIFICABLE | GET 401 | orders.service + getAllMs2Pages | órdenes admin/mecánico, panel, detalle vehículo | ms2-pagination.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | AUD-07. |
| MS2 | GET | `/api/ordenes/{orden_id}` | Consultar una orden visible | Sí | NO VERIFICABLE | GET 401 | orders.service | detalles de orden (3 roles) | order-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | PUT | `/api/ordenes/{orden_id}/mecanico` | Asignar o reasignar el mecánico responsable | Sí | NO VERIFICABLE | No sondeado (escritura) | orders.service via order-lifecycle | detalle de orden admin (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | GET | `/api/ordenes/configuracion/capacidad/mecanicos` | Consultar la capacidad máxima por mecánico | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | PUT | `/api/ordenes/configuracion/capacidad/mecanicos` | Configurar el máximo de órdenes activas por mecánico | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | GET | `/api/ordenes/configuracion/capacidad/ingresos-diarios` | Consultar el cupo diario de ingresos físicos | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | PUT | `/api/ordenes/configuracion/capacidad/ingresos-diarios` | Configurar el máximo diario de ingresos físicos | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Nuevas atenciones / capacidad: sin requisito confirmado (D-6). |
| MS2 | GET | `/api/ordenes/vehiculo/{vehiculo_id}/historial` | Consultar historial paginado de órdenes por vehículo | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | P3: el detalle de vehículo usa GET /ordenes filtrado en cliente; este endpoint paginado (limit/offset) sería más eficiente. |
| MS2 | GET | `/api/ordenes/{orden_id}/historial` | Consultar el historial de estados de una orden | Sí | NO VERIFICABLE | GET 401 | orders.service via order-lifecycle | detalle de orden, 3 roles (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Bajo demanda. |
| MS2 | GET | `/api/ordenes/{orden_id}/bitacora` | Consultar la bitácora de trabajo de una orden | Sí | NO VERIFICABLE | GET 401 | order-log.service | MechanicUpdatePanel | evidence-mechanic-updates.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | POST | `/api/ordenes/{orden_id}/bitacora` | Registrar una observación o acción en la bitácora | Sí | NO VERIFICABLE | No sondeado (escritura) | order-log.service | MechanicUpdatePanel | evidence-mechanic-updates.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | PATCH | `/api/ordenes/{orden_id}/estado` | Cambiar el estado de una orden | Sí | NO VERIFICABLE | No sondeado (escritura) | orders.service via order-lifecycle.markReady | detalle de orden mecánico 5→6 (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Único par sin operación propia. |
| MS2 | POST | `/api/ordenes/{orden_id}/entrega` | Registrar la entrega física de una orden lista | Sí | NO VERIFICABLE | No sondeado (escritura) | order-lifecycle.service | detalle de orden admin 6→7 (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | POST | `/api/ordenes/{orden_id}/devolucion` | Registrar la devolución física de una orden cancelada | Sí | NO VERIFICABLE | No sondeado (escritura) | order-lifecycle.service | detalle de orden admin, Cancelado (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | POST | `/api/ordenes/{orden_id}/cancelacion` | Solicitar la cancelación administrativa de una orden | Sí | NO VERIFICABLE | No sondeado (escritura) | order-lifecycle.service | detalle de orden Cliente (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | GET | `/api/ordenes/cancelaciones/pendientes` | Listar solicitudes pendientes de cancelación | Sí | NO VERIFICABLE | GET 401 | order-lifecycle.service | (admin)/ordenes (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | POST | `/api/ordenes/{orden_id}/cancelacion/confirmacion` | Confirmar administrativamente una cancelación | Sí | NO VERIFICABLE | No sondeado (escritura) | order-lifecycle.service | (admin)/ordenes (AUD-06) | order-lifecycle-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS2 | POST | `/api/ordenes/{orden_id}/decisiones-presupuesto` | Aplicar una decisión de presupuesto | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Lo invoca MS3. |
| MS3 | GET | `/api/presupuestos/decisiones/{decision_id}` | Consultar una decisión persistida | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND |  |
| MS3 | POST | `/api/presupuestos/decisiones/{decision_id}/aplicacion` | Reintentar la aplicación de una decisión | Sí | NO VERIFICABLE | No sondeado (escritura) | budgets.service | presupuesto del Cliente | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS1 | GET | `/api/auth/usuarios` | Listar todos los usuarios | Sí | NO VERIFICABLE | GET 401 | order-lifecycle.service.listMechanics | Asignar mecánico (AUD-06) | order-lifecycle-service.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Filtra rol mecanico e is_active; pagina limite/desde. |
| MS1 | GET | `/api/auth/usuarios/{usuario_id}` | Consultar un usuario por su identificador | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND | Gestión de roles de usuarios: fuera del alcance funcional definido. |
| MS1 | POST | `/api/auth/usuarios/{usuario_id}/roles` | Asignar un rol restringido a un usuario | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Gestión de roles de usuarios: fuera del alcance funcional definido. |
| MS1 | DELETE | `/api/auth/usuarios/{usuario_id}/roles/{rol}` | Retirar un rol restringido a un usuario | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Gestión de roles de usuarios: fuera del alcance funcional definido. |
| MS2 | POST | `/api/ordenes/{orden_id}/envios-presupuesto` | Aplicar el envío inicial de presupuesto verificado en MS3 | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Lo invoca MS3. |
| MS4 | POST | `/api/evidencias` | Subir una evidencia de una orden | Sí | NO VERIFICABLE | No sondeado (escritura) | evidence.service | EvidenceCapturePanel | evidence-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS4 | GET | `/api/evidencias` | Listar las evidencias de una orden | Sí | NO VERIFICABLE | GET 401 | evidence.service | OrderEvidenceList | evidence-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS4 | GET | `/api/evidencias/{evidencia_id}` | Consultar una evidencia | Sí | NO VERIFICABLE | GET 401 | evidence.service | — | evidence-service.test | No | NO APLICA AL FRONTEND |  |
| MS4 | GET | `/api/evidencias/{evidencia_id}/descarga` | Obtener la URL de descarga de una evidencia | Sí | NO VERIFICABLE | GET 401 | evidence.service | OrderEvidenceList | evidence-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/presupuestos` | Crear el presupuesto de una orden | Sí | NO VERIFICABLE | No sondeado (escritura) | budgets.service | */ordenes/[id]/presupuesto (AUD-03) | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/presupuestos` | Listar presupuestos o buscar el de una orden | Sí | NO VERIFICABLE | GET 401 | budgets.service | presupuesto de orden (3 roles) | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/presupuestos/ordenes/{orden_id}/primera-aprobacion` | Comprobar si una orden tiene una aprobación inicial persistida | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND | Coordinación MS2↔MS3. |
| MS3 | GET | `/api/presupuestos/{presupuesto_id}` | Detalle de un presupuesto con sus versiones | Sí | NO VERIFICABLE | GET 401 | budgets.service | presupuesto de orden | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/presupuestos/{presupuesto_id}/versiones/{numero}` | Una versión del presupuesto con sus ítems y decisión | Sí | NO VERIFICABLE | GET 401 | budgets.service | — | budget-service.test | No | NO APLICA AL FRONTEND | El detalle ya trae las versiones. |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/versiones` | Crear la versión siguiente sin sobrescribir las anteriores | Sí | NO VERIFICABLE | No sondeado (escritura) | budgets.service | gestión de presupuesto (AUD-03) | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/modificacion` | Modificar el presupuesto aprobado (crea obligatoriamente una nueva versión) | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | Decisión pendiente D-3: hoy se usa …/versiones. |
| MS3 | PUT | `/api/presupuestos/{presupuesto_id}/versiones/{numero}/items` | Reemplazar los ítems de una versión en borrador | Sí | NO VERIFICABLE | No sondeado (escritura) | budgets.service | editor de ítems (AUD-03) | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/versiones/{numero}/envio` | Enviar la versión al cliente (queda congelada) | Sí | NO VERIFICABLE | No sondeado (escritura) | budgets.service | «Enviar al cliente» (AUD-03) | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/presupuestos/{presupuesto_id}/envio-inicial` | Verificar el envío inicial (coordinación con MS2) | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO APLICA AL FRONTEND | El reintento POST basta para la UI. |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/envio-inicial/aplicacion` | Reintentar la aplicación del envío inicial en MS2 | Sí | NO VERIFICABLE | No sondeado (escritura) | budget-edit-actions | «Reintentar aplicación» (AUD-12) | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/versiones/{numero}/decision` | Aprobar o rechazar la versión enviada | Sí | NO VERIFICABLE | No sondeado (escritura) | budgets.service | presupuesto del Cliente | budget-*.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/repuestos` | Listar o buscar repuestos | Sí | NO VERIFICABLE | GET 401 | parts.service | (admin)/repuestos con q/bajo_umbral (AUD-09), inventario, búsqueda del presupuesto | parts-*.test, inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/repuestos` | Registrar un repuesto | Sí | NO VERIFICABLE | No sondeado (escritura) | parts.service | (admin)/repuestos «Registrar» (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/repuestos/{repuesto_id}` | Detalle de un repuesto | Sí | NO VERIFICABLE | GET 401 | parts.service | (admin)/repuestos/[id] (AUD-09) | parts-service.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | PATCH | `/api/repuestos/{repuesto_id}` | Modificar nombre, proveedor o umbral particular | Sí | NO VERIFICABLE | No sondeado (escritura) | parts.service | (admin)/repuestos/[id] (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | DELETE | `/api/repuestos/{repuesto_id}` | Eliminar un repuesto que nunca se usó | Sí | NO VERIFICABLE | No sondeado (escritura) | parts.service | (admin)/repuestos/[id] (AUD-09) | parts-service.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Con confirmación. |
| MS3 | GET | `/api/repuestos/{repuesto_id}/trazabilidad` | Trazabilidad repuesto–proveedor | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | P3. |
| MS3 | GET | `/api/proveedores` | Listar o buscar proveedores | Sí | NO VERIFICABLE | GET 401 | parts.service | (admin)/proveedores con q (AUD-09) | parts-*.test, inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/proveedores` | Registrar un proveedor | Sí | NO VERIFICABLE | No sondeado (escritura) | providers.service | (admin)/proveedores «Registrar» (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/proveedores/{proveedor_id}` | Detalle del proveedor con sus repuestos | Sí | NO VERIFICABLE | GET 401 | parts.service | (admin)/proveedores/[id] | parts-views-integration.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | PATCH | `/api/proveedores/{proveedor_id}` | Modificar nombre, contacto y/o tipo de distribuidor | Sí | NO VERIFICABLE | No sondeado (escritura) | providers.service | (admin)/proveedores/[id] (AUD-09) | providers.service.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | DELETE | `/api/proveedores/{proveedor_id}` | Eliminar un proveedor sin repuestos | Sí | NO VERIFICABLE | No sondeado (escritura) | providers.service | (admin)/proveedores/[id] (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/proveedores/{proveedor_id}/trazabilidad` | Repuestos que el proveedor abastece o abasteció | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | P3. |
| MS3 | POST | `/api/inventario/movimientos` | Registrar un movimiento de stock | Sí | NO VERIFICABLE | No sondeado (escritura) | inventory.service.stockService | (admin)/repuestos/[id] ingreso/ajuste (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL | Compromiso/consumo/liberación no se exponen como movimiento manual. |
| MS3 | GET | `/api/inventario/movimientos` | Movimientos de stock (más recientes primero) | Sí | NO VERIFICABLE | GET 401 | inventory.service.stockService | (admin)/repuestos/[id] (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/inventario/stock/{repuesto_id}` | Stock físico, comprometido por orden y disponible | Sí | NO VERIFICABLE | GET 401 | inventory.service.stockService | (admin)/repuestos/[id] (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/inventario/alertas` | Repuestos con stock bajo su umbral efectivo | Sí | NO VERIFICABLE | GET 401 | inventory.service.stockService | (admin)/repuestos (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/inventario/umbral-general` | Umbral general vigente | Sí | NO VERIFICABLE | GET 401 | inventory.service.stockService | (admin)/repuestos (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | PUT | `/api/inventario/umbral-general` | Configurar el umbral general | Sí | NO VERIFICABLE | No sondeado (escritura) | inventory.service.stockService | (admin)/repuestos (AUD-09) | inventory-management.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | GET | `/api/inventario/historial-umbral` | Cambios de umbral (general y/o de un repuesto) | Sí | NO VERIFICABLE | GET 401 | — | — | — | No | NO IMPLEMENTADO | P3. |
| MS3 | POST | `/api/inventario/disponibilidad` | Validar si alcanza el stock antes de usar repuestos | Sí | NO VERIFICABLE | No sondeado (escritura) | inventory.service | editor de presupuesto (AUD-03) | inventory-availability.test | No | IMPLEMENTADO SIN VALIDACIÓN REAL |  |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/reserva` | Reservar lo que falta usar del presupuesto aprobado (todo o nada) | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO APLICA AL FRONTEND | Cubierto por POST …/disponibilidad, que reserva y coordina 4→5. |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/consumos` | Descontar varios repuestos usados en la orden (todo o nada) | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | D-5: el contrato no indica quién ni cuándo descuenta lo usado en la reparación. |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/liberacion` | Liberar todo lo reservado por la orden | Sí | NO VERIFICABLE | No sondeado (escritura) | — | — | — | No | NO IMPLEMENTADO | D-5. |
