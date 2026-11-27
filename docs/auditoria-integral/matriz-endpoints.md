# Matriz de cobertura de endpoints (gateway 3.1.0)

Fuente: `https://api-tallerconnect.inf.uct.cl/openapi.json` (SGTM — API Gateway 3.1.0, descargado el 2026-11-26), 94 operaciones. Uso en el frontend verificado por búsqueda de llamadas `apiClient` en `src/services` y de los métodos de servicio en `src/app`, `src/components`, `src/hooks` y `src/stores`.

- **Consumido por frontend:** `Sí` = una vista lo usa; `Servicio` = existe el método de servicio pero ninguna vista lo invoca; `No` = sin cliente.
- **401 anónimo:** sondeo GET sin token el 2026-11-26. Responde 401, así que la ruta existe y exige JWT. No equivale a una validación funcional: no hay cuentas QA.
- Ninguna operación de escritura se probó contra el backend real.

Totales: 1 IMPLEMENTADO Y VALIDADO · 25 IMPLEMENTADO SIN VALIDACIÓN REAL · 15 IMPLEMENTACIÓN PARCIAL · 39 NO IMPLEMENTADO · 14 NO APLICA AL FRONTEND · 0 ERROR DE INTEGRACIÓN (los 2 detectados se corrigieron en AUD-04).

| Microservicio | Método HTTP | Endpoint | Funcionalidad | Consumido por frontend | Vista asociada | Estado | Acción requerida |
|---|---|---|---|---|---|---|---|
| Gateway | GET | `/` | Indice | No | — | NO APLICA AL FRONTEND | — |
| Gateway | GET | `/api/health` | Health | No | — | IMPLEMENTADO Y VALIDADO (sondeo anónimo 200) | Opcional: usar como ping de ConnectivityBanner (hoy hace GET /api → 307). |
| Gateway | GET | `/api/health/servicios` | Health Servicios | No | scripts/demo-preflight.sh | NO APLICA AL FRONTEND | — |
| Gateway | GET | `/api/health/servicios/{servicio}` | Diagnostico Servicio | No | scripts/demo-preflight.sh | NO APLICA AL FRONTEND | — |
| MS1 | POST | `/api/auth/register` | Registrar cliente | No | — | NO IMPLEMENTADO | P2: alta de Cliente desde login (no hay pantalla). |
| MS1 | POST | `/api/auth/login` | Iniciar sesión | Sí | (auth)/login | IMPLEMENTADO SIN VALIDACIÓN REAL | Validar con cuentas QA. |
| MS1 | GET | `/api/auth/me` | Usuario actual | Sí | Rehidratación de sesión (authStore) | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo verificado) | Validar con cuentas QA. |
| MS1/MS2 | POST | `/api/notificaciones/dispositivos` | Registrar mi dispositivo para push FCM | No | — | NO APLICA AL FRONTEND | Push FCM / diagnóstico de entregas: sin requisito en el frontend actual. |
| MS1/MS2 | GET | `/api/notificaciones/dispositivos` | Listar mis dispositivos | No | — | NO APLICA AL FRONTEND | Push FCM / diagnóstico de entregas: sin requisito en el frontend actual. |
| MS1/MS2 | DELETE | `/api/notificaciones/dispositivos/{dispositivo_id}` | Desactivar mi dispositivo | No | — | NO APLICA AL FRONTEND | Push FCM / diagnóstico de entregas: sin requisito en el frontend actual. |
| MS1/MS2 | GET | `/api/notificaciones/{notificacion_id}/entregas` | Consultar mis intentos de correo y push | No | — | NO APLICA AL FRONTEND | Push FCM / diagnóstico de entregas: sin requisito en el frontend actual. |
| MS1/MS2 | POST | `/api/notificaciones/{notificacion_id}/reintentos` | Reintentar canales fallidos de mi aviso | No | — | NO APLICA AL FRONTEND | Push FCM / diagnóstico de entregas: sin requisito en el frontend actual. |
| MS1/MS2 | PATCH | `/api/notificaciones/leer-todas` | Marcar todos mis avisos como leídos | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | AUD-04 corrigió el método (antes POST). Falta UI. |
| MS1/MS2 | PATCH | `/api/notificaciones/{notificacion_id}/leer` | Marcar un aviso propio como leído | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | AUD-04 corrigió la ruta (antes /leida → 404). Falta UI de bandeja. |
| MS1/MS2 | GET | `/api/notificaciones` | Consultar mis notificaciones | Sí | (admin)/administrador (tras EXPO_PUBLIC_ENABLE_NOTIFICATIONS_API) | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | P3: envía `role`, que no es parámetro del contrato (solo_no_leidas, limite, offset). |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/disponibilidad` | Confirmar disponibilidad y reservar repuestos | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | GET | `/api/inventario/ordenes/{orden_id}/disponibilidad` | Validar el stock para lo que falta usar en una orden | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS2 | POST | `/api/clientes/perfil` | Preparar mi perfil Cliente | No | — | NO IMPLEMENTADO | P2: perfil Cliente (posible requisito tras registro; confirmar con MS1/MS2). |
| MS2 | GET | `/api/clientes/perfil` | Consultar mi perfil Cliente | No | — | NO IMPLEMENTADO | P2: perfil Cliente (posible requisito tras registro; confirmar con MS1/MS2). |
| MS2 | POST | `/api/vehiculos` | Registrar un vehículo | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P1: formulario de registro de vehículo del Cliente. |
| MS2 | GET | `/api/vehiculos` | Listar vehículos | Sí | (admin)/vehiculos, (cliente)/mis-vehiculos, panel admin | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | P2: sin paginación (`limite`/`desde`); solo los primeros 50. |
| MS2 | GET | `/api/vehiculos/asignados` | Listar vehículos asignados al mecánico | Sí | (mecanico)/vehiculos-asignados | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS2 | GET | `/api/vehiculos/{vehiculo_id}` | Consultar un vehículo | Sí | */vehiculos/[id], detalle de orden | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS2 | PATCH | `/api/vehiculos/{vehiculo_id}` | Actualizar parcialmente un vehículo | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2: edición de vehículo. |
| MS2 | GET | `/api/ordenes/nuevas-atenciones` | Listar solicitudes de nueva atención visibles | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | GET | `/api/ordenes/nuevas-atenciones/{solicitud_id}` | Consultar una solicitud de nueva atención visible | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/nuevas-atenciones/{solicitud_id}/revision` | Confirmar revisión administrativa de nueva atención | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/nuevas-atenciones/{solicitud_id}/orden` | Generar orden vinculada a solicitud aceptada | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/{orden_id}/nueva-atencion` | Solicitar nueva atención de una orden cancelada propia | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes` | Crear una orden de trabajo | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P1: «Crear orden» del Administrador desde el vehículo. |
| MS2 | GET | `/api/ordenes` | Listar órdenes visibles | Sí | (admin)/ordenes, (mecanico)/ordenes, panel admin, detalle vehículo | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | P2: sin paginación; máx. 50 por defecto. |
| MS2 | GET | `/api/ordenes/{orden_id}` | Consultar una orden visible | Sí | Detalles de orden de los 3 roles | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS2 | PUT | `/api/ordenes/{orden_id}/mecanico` | Asignar o reasignar el mecánico responsable | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P1: asignación de mecánico (requiere lista de mecánicos: GET /api/auth/usuarios). |
| MS2 | GET | `/api/ordenes/configuracion/capacidad/mecanicos` | Consultar la capacidad máxima por mecánico | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | PUT | `/api/ordenes/configuracion/capacidad/mecanicos` | Configurar el máximo de órdenes activas por mecánico | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | GET | `/api/ordenes/configuracion/capacidad/ingresos-diarios` | Consultar el cupo diario de ingresos físicos | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | PUT | `/api/ordenes/configuracion/capacidad/ingresos-diarios` | Configurar el máximo diario de ingresos físicos | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | GET | `/api/ordenes/vehiculo/{vehiculo_id}/historial` | Consultar historial paginado de órdenes por vehículo | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | GET | `/api/ordenes/{orden_id}/historial` | Consultar el historial de estados de una orden | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2: historial de estados en el detalle de orden. |
| MS2 | GET | `/api/ordenes/{orden_id}/bitacora` | Consultar la bitácora de trabajo de una orden | Sí | MechanicUpdatePanel | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS2 | POST | `/api/ordenes/{orden_id}/bitacora` | Registrar una observación o acción en la bitácora | Sí | MechanicUpdatePanel | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS2 | PATCH | `/api/ordenes/{orden_id}/estado` | Cambiar el estado de una orden | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P1: cambio de estado (p. ej. 5→6 del mecánico asignado). |
| MS2 | POST | `/api/ordenes/{orden_id}/entrega` | Registrar la entrega física de una orden lista | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/{orden_id}/devolucion` | Registrar la devolución física de una orden cancelada | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/{orden_id}/cancelacion` | Solicitar la cancelación administrativa de una orden | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | GET | `/api/ordenes/cancelaciones/pendientes` | Listar solicitudes pendientes de cancelación | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/{orden_id}/cancelacion/confirmacion` | Confirmar administrativamente una cancelación | No | — | NO IMPLEMENTADO | P1/P2: flujo operativo sin pantalla (entrega, devolución, cancelación, nuevas atenciones, capacidad). |
| MS2 | POST | `/api/ordenes/{orden_id}/decisiones-presupuesto` | Aplicar una decisión de presupuesto | No | — | NO APLICA AL FRONTEND | Lo invoca MS3 al registrar la decisión. |
| MS3 | GET | `/api/presupuestos/decisiones/{decision_id}` | Consultar una decisión persistida | No | — | NO APLICA AL FRONTEND | — |
| MS3 | POST | `/api/presupuestos/decisiones/{decision_id}/aplicacion` | Reintentar la aplicación de una decisión | Sí | Reintento de decisión del Cliente | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS1 | GET | `/api/auth/usuarios` | Listar todos los usuarios | No | — | NO IMPLEMENTADO | P1 para asignar mecánico (listar usuarios con rol Mecánico); gestión de roles P3. |
| MS1 | GET | `/api/auth/usuarios/{usuario_id}` | Consultar un usuario por su identificador | No | — | NO IMPLEMENTADO | P1 para asignar mecánico (listar usuarios con rol Mecánico); gestión de roles P3. |
| MS1 | POST | `/api/auth/usuarios/{usuario_id}/roles` | Asignar un rol restringido a un usuario | No | — | NO IMPLEMENTADO | P1 para asignar mecánico (listar usuarios con rol Mecánico); gestión de roles P3. |
| MS1 | DELETE | `/api/auth/usuarios/{usuario_id}/roles/{rol}` | Retirar un rol restringido a un usuario | No | — | NO IMPLEMENTADO | P1 para asignar mecánico (listar usuarios con rol Mecánico); gestión de roles P3. |
| MS2 | POST | `/api/ordenes/{orden_id}/envios-presupuesto` | Aplicar el envío inicial de presupuesto verificado en MS3 | No | — | NO APLICA AL FRONTEND | Lo invoca MS3 al enviar la versión. |
| MS4 | POST | `/api/evidencias` | Subir una evidencia de una orden | Sí | EvidenceCapturePanel | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS4 | GET | `/api/evidencias` | Listar las evidencias de una orden | Sí | OrderEvidenceList | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS4 | GET | `/api/evidencias/{evidencia_id}` | Consultar una evidencia | Servicio | — | NO APLICA AL FRONTEND | — |
| MS4 | GET | `/api/evidencias/{evidencia_id}/descarga` | Obtener la URL de descarga de una evidencia | Sí | OrderEvidenceList | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS3 | POST | `/api/presupuestos` | Crear el presupuesto de una orden | Sí | */ordenes/[id]/presupuesto (AUD-03) | IMPLEMENTADO SIN VALIDACIÓN REAL | Validar con cuentas QA (Mecánico asignado y Admin). |
| MS3 | GET | `/api/presupuestos` | Listar presupuestos o buscar el de una orden | Sí | Presupuesto de orden (3 roles) | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS3 | GET | `/api/presupuestos/ordenes/{orden_id}/primera-aprobacion` | Comprobar si una orden tiene una aprobación inicial persistida | No | — | NO APLICA AL FRONTEND | Coordinación MS2↔MS3. |
| MS3 | GET | `/api/presupuestos/{presupuesto_id}` | Detalle de un presupuesto con sus versiones | Sí | Presupuesto de orden (3 roles) | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS3 | GET | `/api/presupuestos/{presupuesto_id}/versiones/{numero}` | Una versión del presupuesto con sus ítems y decisión | Servicio | — (el detalle ya trae versiones) | NO APLICA AL FRONTEND | — |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/versiones` | Crear la versión siguiente sin sobrescribir las anteriores | Sí | Gestión de presupuesto (AUD-03) | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/modificacion` | Modificar el presupuesto aprobado (crea obligatoriamente una nueva versión) | No | — | NO IMPLEMENTADO | Opcional: AUD-03 usa POST .../versiones, que el contrato también admite tras una aprobación; /modificacion marca `es_modificacion`. Confirmar con MS3 cuál debe usar el frontend. |
| MS3 | PUT | `/api/presupuestos/{presupuesto_id}/versiones/{numero}/items` | Reemplazar los ítems de una versión en borrador | Sí | Editor de ítems y repuestos (AUD-03) | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/versiones/{numero}/envio` | Enviar la versión al cliente (queda congelada) | Sí | «Enviar al cliente», solo Admin (AUD-03) | IMPLEMENTADO SIN VALIDACIÓN REAL | P2: el 503 de coordinación MS2 solo muestra el error; falta reintento con envio-inicial/aplicacion. |
| MS3 | GET | `/api/presupuestos/{presupuesto_id}/envio-inicial` | Verificar el envío inicial (coordinación con MS2) | No | — | NO IMPLEMENTADO | P2: junto al reintento del envío. |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/envio-inicial/aplicacion` | Reintentar la aplicación del envío inicial en MS2 | No | — | NO IMPLEMENTADO | P2: reintento idempotente del envío cuando MS2 falla (503). |
| MS3 | POST | `/api/presupuestos/{presupuesto_id}/versiones/{numero}/decision` | Aprobar o rechazar la versión enviada | Sí | (cliente)/mis-ordenes/[id]/presupuesto | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS3 | GET | `/api/repuestos` | Listar o buscar repuestos | Sí | (admin)/repuestos, */inventario, búsqueda del presupuesto (AUD-03) | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS3 | POST | `/api/repuestos` | Registrar un repuesto | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2: alta de repuesto (Admin). |
| MS3 | GET | `/api/repuestos/{repuesto_id}` | Detalle de un repuesto | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | — |
| MS3 | PATCH | `/api/repuestos/{repuesto_id}` | Modificar nombre, proveedor o umbral particular | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2: edición de repuesto (Admin). |
| MS3 | DELETE | `/api/repuestos/{repuesto_id}` | Eliminar un repuesto que nunca se usó | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2: con confirmación; el backend solo borra si nunca se usó. |
| MS3 | GET | `/api/repuestos/{repuesto_id}/trazabilidad` | Trazabilidad repuesto–proveedor | No | — | NO IMPLEMENTADO | P3. |
| MS3 | GET | `/api/proveedores` | Listar o buscar proveedores | Sí | (admin)/proveedores, */inventario | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS3 | POST | `/api/proveedores` | Registrar un proveedor | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2. |
| MS3 | GET | `/api/proveedores/{proveedor_id}` | Detalle del proveedor con sus repuestos | Sí | (admin)/proveedores/[id] | IMPLEMENTADO SIN VALIDACIÓN REAL (401 anónimo) | — |
| MS3 | PATCH | `/api/proveedores/{proveedor_id}` | Modificar nombre, contacto y/o tipo de distribuidor | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2. |
| MS3 | DELETE | `/api/proveedores/{proveedor_id}` | Eliminar un proveedor sin repuestos | Servicio | — (sin vista) | IMPLEMENTACIÓN PARCIAL | P2. |
| MS3 | GET | `/api/proveedores/{proveedor_id}/trazabilidad` | Repuestos que el proveedor abastece o abasteció | No | — | NO IMPLEMENTADO | P3. |
| MS3 | POST | `/api/inventario/movimientos` | Registrar un movimiento de stock | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | GET | `/api/inventario/movimientos` | Movimientos de stock (más recientes primero) | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | GET | `/api/inventario/stock/{repuesto_id}` | Stock físico, comprometido por orden y disponible | No | — | NO IMPLEMENTADO | P3: detalle de stock comprometido. |
| MS3 | GET | `/api/inventario/alertas` | Repuestos con stock bajo su umbral efectivo | No | — | NO IMPLEMENTADO | P2: el panel admin calcula stock bajo localmente (`stock <= 5`) en vez de usar este endpoint. |
| MS3 | GET | `/api/inventario/umbral-general` | Umbral general vigente | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | PUT | `/api/inventario/umbral-general` | Configurar el umbral general | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | GET | `/api/inventario/historial-umbral` | Cambios de umbral (general y/o de un repuesto) | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | POST | `/api/inventario/disponibilidad` | Validar si alcanza el stock antes de usar repuestos | Sí | Editor de presupuesto «Verificar stock» (AUD-03) | IMPLEMENTADO SIN VALIDACIÓN REAL | — |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/reserva` | Reservar lo que falta usar del presupuesto aprobado (todo o nada) | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/consumos` | Descontar varios repuestos usados en la orden (todo o nada) | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
| MS3 | POST | `/api/inventario/ordenes/{orden_id}/liberacion` | Liberar todo lo reservado por la orden | No | — | NO IMPLEMENTADO | P2: reserva/consumo/liberación y umbrales (Admin/Mecánico) sin pantallas. |
