# Bloques y evidencia discriminante

## B — Inventario

CODEX-02: intento durable por usuario/repuesto, guardado antes del POST. Datos canónicos, clave, estado pending/uncertain/confirmed. SecureStore Android y localStorage web mediante storage existente. Sin credenciales. Reintento exacto conserva clave incluso con diario nuevo; contenido distinto queda bloqueado y 409 no equivale a éxito. El formulario recupera datos y conserva el intento incierto. No se garantiza idempotencia entre dispositivos ni se borra incertidumbre por cambiar de pantalla.

B-rojo.log: salida 1 antes del cambio, pruebas UI de desmontaje y pérdida de identidad. B-verde.log: regresión focal de inventario y nuevas pruebas; B-tipos.log salida 0. La prueba adicional de reinicio crea una instancia nueva del diario sobre almacenamiento persistido, verifica aislamiento de usuario y rechazo de otro contenido. Los fixtures antiguos de formulario se preparan como usuario administrador y con almacenamiento persistente, sin cambiar mocks del backend.

Limitación: si el servidor rechaza una clave o no puede aclararse el resultado, se conserva el intento para revisión; el usuario puede reintentar exactamente la operación original, sin reemplazarla automáticamente. No hay consulta por clave acreditada para resolver todos los conflictos.

## C — Resultados distribuidos

CODEX-08/09: reserva valida DTO completo, identidad de orden y aplicacion_confirmada=true; errores tipados pending/rejected/uncertain/incompatible. Solo el 503 con hecho/IDs/ruta de reintento válidos acredita persistencia. El panel respeta applied=false. Envío exige envio_confirmado=true y aplicacion_confirmada=false para mostrar pendiente.

CODEX-10: al montar presupuesto enviado consulta GET envio-inicial y estado MS2; reconstruye pendiente aun si el panel fue remontado. Retry utiliza la aplicación idempotente y valida estado_aplicado/historial. No se reenvía versión enviada.

CODEX-11 parcial: consulta antes de crear, recupera borrador existente, comprueba versión esperada y consulta otra vez tras timeout/409. Un borrador compatible no prueba la autoría ni identidad global del intento. Se presenta como borrador disponible para revisar. D-2 no cambia.

C-rojo.log: salida 1, cuatro contraejemplos antes del cambio. C-verde.log: salida 0, cinco suites/63 casos; C-tipos.log salida 0. Los fixtures de 503 se corrigen al DTO acreditado; un detail suelto ahora es incertidumbre, no persistencia. Los bloqueos de reserva diferida y conciliación del backend siguen abiertos.

## Regresión del bloque A detectada en la recuperación

fd18e2a dejó 12 pruebas fallando en order-functional y order-role-access (bisección: 6d2e0cc 33/33, fd18e2a 21/33). A-verde solo ejecutó cinco suites. Causa: el interceptor exige, correctamente, perfil MS2 listo para /ordenes y /vehiculos del Cliente; los fixtures respondían 404 a POST /clientes/perfil o usaban un Cliente con id `usr-001`, que nunca coincide con `usuario_id` entero. Corrección solo de fixtures: sesión inicial con `profileStatus: 'ready'`, Cliente con id `1` y ClientePerfilRespuesta válida. El código de A no cambia ni se relaja la validación de identidad.

## D — Paginación

CODEX-05/07/12/13 y parte de CODEX-06. Contrato: MS1/MS2 `limite` 1–100 y `desde`, arreglo y `X-Total-Count` (expuesto por CORS en el gateway); MS3 repuestos/proveedores/movimientos con total en el objeto.

- `readArrayPage`: valida offset/límite, arreglo, tamaño, identificador de cada fila y `X-Total-Count` entero; una página vacía con offset < total es error. Con total, `hasMore = nextOffset < total` (una página corta no trunca); sin total, página llena.
- `getAllMs2Pages`: sin tope arbitrario de páginas (antes 5.000 registros en MS2 y 2.000 usuarios en MS1); presupuesto de tiempo de 30 s que, al agotarse, se informa como `ListTooLargeError` y no como cancelación; cancelación externa; deduplicación por id; avance por filas recibidas; total que cambia entre páginas o página repetida sin avance son errores ("no hay snapshot"). Errores de formato usan el error de dominio de cada servicio (ORDER_INVALID_RESPONSE, "Respuesta de vehículos inválida.").
- Bajo demanda: `useOffsetList` (órdenes admin/mecánico, vehículos por rol) pide 100 filas por página, una solicitud a la vez, actualización que cancela la página pendiente, cambio de consulta que cancela y descarta filas anteriores, error intermedio que conserva lo cargado y reintenta el mismo offset, cancelación al desmontar. Los servicios rechazan combinar filtros locales con `limit` para que el offset sea siempre de filas del servidor. Las vistas indican que cifras y filtros se calculan sobre lo cargado.
- `useLoadMore` (repuestos/proveedores) y movimientos: offset por filas recibidas, deduplicación solo de presentación, validación de página y página vacía con total pendiente como error.
- Cancelaciones pendientes: barrido completo o página bajo demanda (solicitud 101 accesible). Mecánicos: barrido completo de /auth/usuarios (mecánico 2.001 accesible) con validación de cada usuario.
- `useDataQuery` entrega `AbortSignal` y aborta la consulta reemplazada o desmontada.

D-rojo.log: salida 1, seis contraejemplos antes del cambio. En la recuperación, la prueba de repuestos que exigía `offset: 3` (filas únicas) contradecía el contrato; se cambió a `offset: 4` (filas recibidas) con total anunciado 5, se añadió `toHaveBeenCalledTimes(3)` y no se quitó ninguna aserción. Su respuesta encolada sin consumir arrastraba otros cuatro fallos. Las aserciones exactas de configuración HTTP ahora exigen `signal: expect.any(AbortSignal)`.

Pruebas nuevas discriminantes (verificadas con mutaciones que las hacen fallar): página corta con total pendiente, filtros locales con paginación, presupuesto agotado, avance por filas recibidas, concurrencia, actualización con respuesta tardía, error intermedio, página incompatible, cambio de consulta y desmontaje. D-verde.log, D-tipos.log, D-lint.log, D-jest-completo.log y D-regresion.log: salida 0. La regresión incluye ahora todas las suites `*-phase35` y use-offset-list.

Límites: el offset de MS1/MS2 no da snapshot; una inserción o borrado concurrente puede omitir filas que no se recuperan y solo se indica que el listado puede cambiar. Los conteos de las vistas son de lo cargado. Sin dispositivo Android ni integración autenticada real: la compatibilidad web/Android se basa en `AbortController`/axios del runtime existente y en pruebas Jest.

## E — Notificaciones

AUD-04/AUD-14. Fuente: MS1 `routers/notificaciones.py` y `schemas/notificacion.py` (NotificacionRespuesta); el gateway expone `X-Notificaciones-Total` y `X-Notificaciones-No-Leidas` por CORS.

- GET envía solo `limite` (100), `offset` y `solo_no_leidas`; el rol ya no viaja (AUD-14) ni filtra localmente, porque MS1 entrega solo los avisos del destinatario. Recorre `offset` por filas recibidas hasta `X-Notificaciones-Total`, deduplica por id (orden `creado_en` desc sin snapshot), y un total que cambia, una página incompatible o una página sin avance son errores visibles.
- Conteo de no leídos desde `X-Notificaciones-No-Leidas` (una consulta de `limite=1`); con filtros locales de categoría u orden se cuenta sobre la bandeja de no leídas.
- Esquema estricto `notificacionRespuestaSchema`: ids enteros positivos seguros, `tipo` obligatorio, `orden_id`/`vehiculo_id`/`leida_en` nulables, `solicitud_id`/`presupuesto_id`/`repuesto_id` opcionales nulables. El modelo añade `type`, `requestId`, `occurredAt` y `readAt`. Un cuerpo no arreglo deja de convertirse en bandeja vacía.
- Prioridad, categoría y destino no se leen del backend: categoría derivada de `tipo` (`orden.estado_cambiado` → estado de orden; resto → sistema), prioridad predeterminada del frontend y destino `all`.
- PATCH `/notificaciones/{id}/leer` y `/leer-todas` aceptan 204 sin cuerpo y devuelven `void`: no se mapea una notificación vacía ni se inventa `actualizadas`. El id se valida antes de construir la ruta.
- Las pruebas históricas que exigían `role` en la query, cuerpo en el PATCH y contador se reescribieron sobre el payload real; las que leían el valor devuelto por `markAsRead` verifican ahora el estado leído con una consulta posterior.

E-rojo.log: salida 1, 15/15 contraejemplos fallan antes del cambio. E-verde.log, E-tipos.log, E-lint.log, E-jest-completo.log (110 suites, 1666 pruebas) y E-regresion.log: salida 0.

Límites: `ENABLE_NOTIFICATIONS_API` sigue gobernando el uso del contrato; con 404/501 se conserva la derivación operativa existente. Sin cuentas QA no se ha verificado la bandeja autenticada real.

## F — Retry-After e identificadores

CODEX-15. `parseRetryAfter` acepta segundos enteros no negativos y fechas HTTP en GMT (una fecha pasada equivale a 0); valores negativos, decimales, con unidades, vacíos o desbordados se ignoran y se usa el retroceso local. La espera es el máximo entre el retroceso y `Retry-After`. Una espera mayor que 30 s no se acorta: se devuelve el error sin reintentar. Las esperas acumuladas tienen un presupuesto de 30 s, se mantiene el máximo de dos reintentos y la espera se interrumpe con la señal de la solicitud (navegación, actualización, desmontaje). El reenvío vuelve a pasar por el interceptor de sesión, que cancela solicitudes de una sesión anterior. Siguen sin reintento automático POST, PUT, PATCH y DELETE.

CODEX-17. `services/api/ids.ts` (`parseContractId`/`requireContractId`): entero positivo que cabe sin pérdida (≤ 2^53 − 1), sin extraer dígitos ni redondear. Se aplica en stock/movimientos/disponibilidad (MS3), ciclo de vida de órdenes (entrega, devolución, cancelación, asignación, alta), presupuestos (filtro `orden_id`, alta, versión en las rutas), repuestos (filtro y alta/edición de proveedor), asignación de mecánico del adaptador real y evidencias. Los filtros de presupuestos y repuestos dejaban `ot-00124` → 124 y `ab12cd3` → 123, o descartaban el filtro en silencio; ahora se rechazan. Los adaptadores simulados no cambian.

F-rojo.log: salida 1, 36 contraejemplos fallan antes del cambio; las 5 pruebas que pasan son de conservación (retroceso local con valor inválido, máximo de dos reintentos, escrituras sin retry, MAX_SAFE_INTEGER aceptado, filtros válidos exactos). F-verde.log, F-tipos.log, F-lint.log, F-jest-completo.log (111 suites, 1707 pruebas) y F-regresion.log: salida 0.

Dependencia externa: el gateway publica `Retry-After` en segundos; el soporte de fechas HTTP es defensivo. No hay evidencia de identificadores reales > 2^53 en MS2/MS3.

## G — Contratos y formularios

Contraste con `ms3_presupuestos/schemas/{catalogo,inventario,presupuesto}.py` y `ms2_taller/schemas/{vehiculo,orden,cliente}.py` (todos con `str_strip_whitespace`).

| Formulario | Contrato | Estado previo | Corrección |
|---|---|---|---|
| Ítems de presupuesto | descripción 1–200; cantidad > 0, 10 dígitos/2 decimales; precio ≥ 0, 12/2; ≤ 100 ítems; repuesto_id según tipo | Conforme | — |
| Precio unitario | Manual, por defecto 0 | Conforme (D-3): ítem nuevo vacío, sin precio de catálogo ni de presupuestos anteriores | — |
| Decisión | motivo ≤ 1000 | Conforme | — |
| Alta de repuesto | nombre 1–120; stock_inicial 0–1.000.000; umbral 0–1.000.000 o null | Sin tope de stock ni umbral | Tope 1.000.000 en UI |
| Edición de repuesto | observación 1–500 | Sin tope | Tope 500 en UI y `maxLength` |
| Umbral general | 0–1.000.000; observación 1–500 | Sin tope en UI ni servicio | Tope en UI y servicio |
| Proveedor | nombre 1–120; contacto 1–200; oficial/genérico | Conforme | — |
| Movimiento manual | ±1.000.000, ajuste ≠ 0, ingreso > 0 | Conforme | — |
| Disponibilidad | 1–100 ítems, cantidad 1–1.000.000 | Conforme | — |
| Vehículo | marca/modelo 1–60; patente no vacía; año/km enteros | Enteros mayores que 2^53 perdían precisión | Exige entero seguro |
| Observaciones de órdenes | MS2 sin máximo | Límite de producto de 1000 en el frontend | Se conserva y se documenta como más restrictivo que el contrato |

Los identificadores se cubren en F. G-rojo.log: salida 1, siete contraejemplos fallan antes del cambio; las tres pruebas que pasan son de conservación (máximos aceptados, observación de 500 y valores válidos del vehículo). G-verde.log, G-tipos.log, G-lint.log, G-jest-completo.log (112 suites, 1717 pruebas) y G-regresion.log: salida 0.

Riesgo backend: `anio`/`kilometraje` son `Integer` en la base sin validación de rango en Pydantic; un valor seguro en JS, pero mayor que int32, puede devolver un error de base en vez de 422. No se inventa un rango de negocio en el frontend.

## H — Navegación y calidad de pruebas

CODEX-14. Contraejemplo reproducido en un worktree aislado (c79a1d8): retirar `OrderLifecyclePanel` de `(admin)/ordenes/[id]` deja verde la suite completa (112 suites, 1717 pruebas).

`route-composition-phase35.test.tsx` monta layouts (RoleGuard), pantallas, servicios, cliente HTTP e interceptores reales; solo simula el adaptador de red con DTO de MS1/MS2. Cada caso espera la carga de la ruta y una acción final visible y conectada:
- Administrador `/ordenes/31`: asignación visible; al pulsarla consulta `GET /auth/usuarios` y muestra el mecánico; evidencias presentes.
- Mecánico asignado `/ordenes-asignadas/31` en reparación: «lista para entrega», captura de evidencias y lista; sin asignación.
- Cliente `/mis-ordenes/31` recibida: solicitud de cancelación y evidencias; sin herramientas del personal.
- Administrador `/ordenes`: primera página (`limite=100`, `desde=0`) y sección de cancelaciones conectada a MS2.

H-mutaciones.log: retirar de su ruta el panel de ciclo de vida (admin, mecánico, cliente), las evidencias (admin, cliente), la captura (mecánico) o la sección de cancelaciones (listado) hace fallar exactamente una prueba en cada caso. El árbol se restauró después de cada mutación.

`evidence-role-visibility`: la aserción retirada en AUD-01 («sin lista y sin requests» para Cliente→URL de administración) era literalmente incompatible con la nueva política (la URL compartida abre la pantalla del grupo propio). Se sustituye por una prueba más fuerte: con una orden ajena (404 de MS2) el Cliente queda en su grupo con el detalle denegado, sin evidencias, sin solicitudes a MS4 y sin asignación, captura ni panel de actualización. Una mutación que monta evidencias en el detalle denegado hace fallar la prueba nueva y deja verde la sustituta de AUD-01.

H-verde.log, H-tipos.log, H-lint.log, H-jest-completo.log (113 suites, 1722 pruebas) y H-regresion.log: salida 0. No se crearon pruebas sin un comportamiento identificable: cinco casos nuevos.

Pendiente: el aislamiento real entre dos Clientes o dos Mecánicos lo aplica el servidor y requiere cuentas QA; aquí solo se verifica la presentación ante la respuesta del contrato.
