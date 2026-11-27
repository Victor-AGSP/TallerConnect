# Auditoría integral de TallerConnect: 2026-11-26

Rama: `Victor`. Base: `3704c78`. El árbol de trabajo estaba limpio y la rama iba 1 commit por delante de `origin/Victor`. No se hizo push ni merge.

Contrato de referencia: OpenAPI del gateway en `https://api-tallerconnect.inf.uct.cl/openapi.json` (3.1.0). `/api/health/servicios` informa MS1–MS4 en estado `ok`. El despliegue Vercel sigue retirado (D-11).

Documentos:
- [matriz-endpoints.md](matriz-endpoints.md): sección C completa, con los 94 endpoints.

---

## A. Resumen ejecutivo

**Estado inicial**
- 90 suites y 1455 pruebas pasan. La regresión pasa con 987 pruebas. `tsc` no da errores y el lint da 0 errores y 46 advertencias.
- La recarga en web o un enlace directo expulsaba al usuario. Las URL `/ordenes`, `/ordenes/:id`, `/vehiculos`, `/vehiculos/:id` e `/inventario` existen en varios grupos de rol. Expo Router las resolvía al primer grupo que las declara, y el `RoleGuard` de ese grupo devolvía al mecánico, al cliente o al administrador a su inicio. Se comprobó con el árbol real `src/app`.
- Solo el detalle de orden y el de vehículo tenían retorno. Los demás stacks tienen `headerShown: false` y no ofrecían un botón para volver.
- El presupuesto era de solo lectura. `BudgetsService` implementaba crear, reemplazar ítems, crear versión y enviar, pero ninguna pantalla lo usaba. No había forma de agregar repuestos, cantidades ni precios, ni de verificar stock.
- El servicio de notificaciones usaba rutas que el gateway no publica.

**Estado final**: 5 commits atómicos.
- Las rutas compartidas abren la pantalla del grupo del propio rol (AUD-01).
- Hay un botón «Atrás» coherente en todas las pantallas internas, con destino de reserva cuando no hay historial (AUD-02).
- El flujo de gestión de repuestos e ítems del presupuesto está completo según el contrato MS3, para Mecánico y Administrador (AUD-03).
- Las notificaciones usan las rutas del contrato (AUD-04).
- 96 suites y 1523 pruebas pasan (+68). La regresión pasa con 59 suites y 1055 pruebas. `tsc` está limpio, el lint sigue en 0 errores y 46 advertencias, y la exportación web y Android funciona.

**Principales riesgos pendientes**
1. No hay ninguna validación autenticada contra el backend real porque no existen cuentas QA. Todo lo nuevo está probado con el cliente HTTP real y un adaptador simulado, o con servicios simulados.
2. El ciclo operativo de la orden no tiene pantallas, aunque existen sus servicios y contratos. Faltan crear la orden, asignar mecánico, cambiar estado, ver historial, entrega, devolución y cancelación (P1).
3. El alta y la edición de vehículos, repuestos y proveedores no tienen pantallas (P1/P2).
4. Los listados no paginan. `GET /ordenes` y `GET /vehiculos` devuelven 50 elementos por defecto (P2).
5. Expo Doctor marca 7 paquetes con parches nuevos publicados después del 24-11. No se actualizaron porque requiere autorización.

---

## B. Inventario de hallazgos

| ID | Problema | Criticidad | Causa raíz | Solución | Estado | Evidencia |
|---|---|---|---|---|---|---|
| AUD-01 | Al recargar o abrir un enlace directo a una ruta compartida, el usuario es expulsado a su inicio. Por ejemplo, un mecánico en `/ordenes/31` o un administrador en `/vehiculos/12`. | P1 | Varias URL existen en los grupos `(admin)`, `(cliente)` y `(mecanico)`. Sin grupo, Expo Router elige el primero, y su `RoleGuard` redirige al inicio del rol. | `RoleGuard` redirige a la misma ruta en el grupo propio cuando existe. Para eso usa el registro `src/constants/route-registry.ts`, que una prueba contrasta con `src/app`. | Corregido (`4912b1b`) | `navigation-deep-links`: 7 de 11 fallan sin el cambio y 11 de 11 pasan con él. |
| AUD-02 | Las pantallas internas no tienen retorno: listados, inventario, repuestos, proveedores, presupuestos y la orden asignada. | P1 | Todos los stacks tienen `headerShown: false` y `AppScreen` no ofrecía retorno. | `BackButton` en `AppScreen`. Con historial ejecuta `back()`. Sin historial va a la pantalla ascendente que exista en el grupo o al inicio del rol. Se oculta en el inicio y donde ya hay un «Volver». | Corregido (`59dd291`) | `navigation-deep-links`, +10 pruebas |
| AUD-02b | «Volver al inicio» del presupuesto demo llamaba a `router.back()` aunque no hubiera historial. | P3 | Faltaba un destino de reserva. | Ahora usa `replace('/(cliente)/cliente')`. | Corregido (`59dd291`) | `budget-demo-empty` |
| AUD-03 | No se pueden agregar repuestos ni editar ítems, cantidades o precios, ni crear o enviar el presupuesto. | P1 | Los métodos de `BudgetsService` existían, pero ninguna vista los usaba. | `BudgetManagementPanel` y `budget-draft` en `OrderBudgetView` mediante la prop `editActions`. Se agregó `inventory.service` con `POST /inventario/disponibilidad`. Se creó la ruta `/(mecanico)/ordenes/[id]/presupuesto`. | Implementado (`06e76ac`) | `budget-parts-management` (14), `budget-draft` (13), `budget-edit-actions` (6), `inventory-availability` (8) |
| AUD-03b | No se verificaba la disponibilidad de stock antes de usar repuestos. | P2 | No había cliente para `POST /inventario/disponibilidad`. | Se agregaron dto, modelo, mapper y servicio validados contra `ConsultaDisponibilidad`. El botón «Verificar stock» muestra los faltantes por repuesto. | Implementado (`06e76ac`) | `inventory-availability` |
| AUD-03c | El mecánico no tenía acceso al presupuesto. | P1 | Era una decisión previa a la espera del contrato. El gateway 3.1.0 indica «Mecánico o Administrador» para `POST /presupuestos` y `PUT …/items`, siempre que la orden esté asignada. | El mecánico crea y edita; enviar sigue siendo solo del administrador. | Implementado (`06e76ac`). **El equipo debe confirmarlo.** | `budget-views-integration` actualizado |
| AUD-04 | `markAsRead` usaba `PATCH …/{id}/leida` con cuerpo, y `markAllAsRead` usaba `POST …/leer-todas`. | P2 | Las rutas eran anteriores al contrato publicado. | Ahora usan `PATCH /notificaciones/{id}/leer` y `PATCH /notificaciones/leer-todas`, sin cuerpo. | Corregido (`8e8941d`) | Sondeo: `/notificaciones/1/leida` responde 404 y las demás rutas responden 401. |
| AUD-05 | No hay pantallas para el ciclo de vida de la orden: crear, asignar mecánico, cambiar estado, historial, entrega, devolución y cancelación. | P1 | Los servicios existen (`createOrder`, `assignMechanic`, `updateOrderStatus`, `getOrderHistory`), pero no hay vistas. Asignar también requiere un cliente para `GET /auth/usuarios`. | Ver la sección F. Los contratos ya están verificados. | Pendiente | Sección C |
| AUD-06 | No hay alta ni edición de vehículo (Cliente), ni CRUD de repuestos y proveedores (Admin). | P1/P2 | Los servicios existen sin vistas. | Pendiente | Pendiente | Sección C |
| AUD-07 | Los listados de órdenes y vehículos no paginan. | P2 | `getOrders` y `getVehicles` no envían `limite` ni `desde`, y el máximo es 100. | Agregar paginación con `useLoadMore`, como ya hacen repuestos y proveedores. | Pendiente | Contrato `GET /ordenes` |
| AUD-08 | El panel admin considera «stock bajo» lo que tenga `stock <= 5`. | P2 | Es una regla inventada en el frontend (`admin-dashboard.service.ts:226`). El contrato publica `bajo_umbral` y `GET /inventario/alertas`. | Usar `belowThreshold` o el endpoint de alertas. No se modificó porque es un módulo de otro integrante. | Pendiente | Código |
| AUD-09 | Tras un 503 de coordinación con MS2, el envío del presupuesto solo muestra el error. | P2 | Falta un cliente para `GET/POST /presupuestos/{id}/envio-inicial[/aplicacion]`. | Agregar un reintento idempotente, análogo al de la decisión del cliente. | Pendiente | Contrato `…/envio` |
| AUD-10 | `GET /notificaciones` envía `role`, que no figura en el contrato. | P3 | El adaptador es anterior al contrato. | Usar `solo_no_leidas`, `limite` y `offset`. | Pendiente | Contrato |
| AUD-11 | El ping de conectividad hace `GET /api`, que responde 307, en vez de `/api/health`. | P3 | — | Usar `/api/health`. | Pendiente | Sondeo |
| AUD-12 | Al salir del editor de presupuesto se pierde el borrador sin guardar. | P3 | Es estado local. | El editor pide confirmación al cancelar. Con «Atrás» no se conserva: es una limitación aceptada. | Mitigado | `budget-parts-management` |
| AUD-13 | Expo Doctor marca 7 paquetes desalineados. | P3 | Se publicaron parches nuevos de SDK 58 después del 24-11. | `npx expo install --fix`, cuando se autorice. | Pendiente (requiere autorización) | `expo-doctor` |

Seguridad: no se encontraron credenciales en el código modificado. El 401 sigue cerrando la sesión y el 403 no la cierra (política vigente). Todas las restricciones por rol del frontend son de interfaz y el backend sigue autorizando cada operación. Por ejemplo, MS3 exige que la orden esté asignada al mecánico para crear el presupuesto.

---

## C. Matriz de cobertura de endpoints

Ver [matriz-endpoints.md](matriz-endpoints.md), con los 94 endpoints, su estado y la acción requerida.

---

## D. Matriz de navegación

«Estado inicial» describe el comportamiento con recarga o enlace directo y la existencia de retorno. El retorno por defecto es «Atrás»: `back()` con historial y, sin historial, el destino indicado.

| Pantalla | Rol | Ruta de acceso | Retorno | Estado inicial | Estado final |
|---|---|---|---|---|---|
| Inicio admin | Administrador | `/administrador` | — (inicio) | OK | OK |
| Órdenes | Administrador | `/ordenes` | Atrás → `/administrador` | Sin retorno | OK |
| Detalle de orden | Administrador | `/ordenes/:id` | Atrás → `/ordenes` | Sin retorno | OK |
| Presupuesto de orden | Administrador | `/ordenes/:id/presupuesto` | Atrás → `/ordenes/:id` | Sin retorno, solo lectura | OK y gestión de ítems y envío |
| Vehículos | Administrador | `/vehiculos` | Atrás → `/administrador` | Sin retorno | OK |
| Detalle de vehículo | Administrador | `/vehiculos/:id` | «Volver a vehículos» (propio) | Recarga → `(cliente)` → expulsado | OK |
| Inventario | Administrador | `/inventario` | Atrás → `/administrador` | Sin retorno | OK |
| Repuestos | Administrador | `/repuestos` | Atrás → `/administrador` | Sin retorno | OK |
| Proveedores | Administrador | `/proveedores` | Atrás → `/administrador` | Sin retorno | OK |
| Detalle de proveedor | Administrador | `/proveedores/:id` | Atrás → `/proveedores` | Sin retorno | OK |
| Inicio mecánico | Mecánico | `/mecanico` | — (inicio) | OK | OK |
| Órdenes asignadas | Mecánico | `/ordenes` | Atrás → `/mecanico` | Recarga → `(admin)` → expulsado; sin retorno | OK |
| Detalle de orden | Mecánico | `/ordenes/:id` | «Volver» (propio) | Recarga → expulsado | OK; enlaza al presupuesto |
| Presupuesto de orden | Mecánico | `/ordenes/:id/presupuesto` | Atrás → `/ordenes/:id` | No existía | Nuevo: crear y editar ítems y repuestos |
| Orden asignada (área de trabajo) | Mecánico | `/ordenes-asignadas/:id` | Atrás → `/mecanico` | Sin retorno | OK; enlaza al presupuesto |
| Vehículos asignados | Mecánico | `/vehiculos-asignados` | Atrás → `/mecanico` | Sin retorno | OK |
| Vehículos | Mecánico | `/vehiculos` | Atrás → `/mecanico` | Recarga → expulsado; sin retorno | OK |
| Detalle de vehículo | Mecánico | `/vehiculos/:id` | «Volver a vehículos» (propio) | Recarga → expulsado | OK |
| Inventario | Mecánico | `/inventario` | Atrás → `/mecanico` | Recarga → expulsado; sin retorno | OK |
| Inicio cliente | Cliente | `/cliente` | — (inicio) | OK | OK |
| Mis vehículos | Cliente | `/mis-vehiculos` | Atrás → `/cliente` | Sin retorno | OK |
| Vehículos | Cliente | `/vehiculos` | Atrás → `/cliente` | Recarga → expulsado; sin retorno | OK |
| Detalle de vehículo | Cliente | `/vehiculos/:id` | «Volver a vehículos» (propio) | OK | OK |
| Detalle de orden | Cliente | `/ordenes/:id` | «Volver» (propio) | Recarga → `(admin)` → expulsado | OK |
| Mi orden | Cliente | `/mis-ordenes/:id` | Atrás → `/cliente` | Sin retorno | OK |
| Presupuesto (decisión) | Cliente | `/mis-ordenes/:id/presupuesto` | Atrás → `/mis-ordenes/:id` | Sin retorno | OK |
| Presupuesto (demo/genérico) | Cliente | `/presupuesto` | Atrás → `/cliente` | `back()` sin historial | OK |
| Login | — | `/login` | — | OK | OK |

Una URL de otro rol que no existe en el grupo propio sigue llevando al inicio del rol. Por ejemplo, un cliente en `/inventario` vuelve a `/cliente`.

---

## E. Resultados de pruebas

| Validación | Resultado inicial | Resultado final | Observaciones |
|---|---|---|---|
| Jest completo (`npm test`) | 90 suites / 1455 PASS | 96 suites / 1523 PASS | Automatizada. Usa servicios simulados o el cliente HTTP real con un adaptador simulado. |
| Regresión (`npm run test:regression`) | 53 / 987 PASS (acta 24-11) | 59 / 1055 PASS | Se agregaron route-registry, navigation-deep-links e inventory-availability. |
| TypeScript (`npm run typecheck`) | 0 errores | 0 errores | Se agregó el helper `getRouteSegments` en test-utils porque `screen.getSegments` no está tipado en expo-router. |
| ESLint (`npm run lint`) | 0 errores / 46 advertencias | 0 errores / 46 advertencias | No hay advertencias nuevas. |
| Expo Doctor | 20/20 (24-11) | 1 check falla: 7 paquetes desactualizados | Hay parches nuevos publicados en el registro. No se actualizaron. |
| Exportación web | — | OK | `expo export --platform web` en un directorio temporal genera las nuevas rutas de presupuesto. |
| Exportación Android | — | OK | `entry-*.hbc` de 4,6 MB. No se probó en un dispositivo: no hay SDK de Android, adb ni emulador. |
| Navegación por URL y retorno | Sin prueba | 22 PASS | Automatizada sobre el árbol real `./src/app`. |
| Formularios del presupuesto | Sin prueba | 14 + 13 PASS | Validación de `ItemEntrada`, doble envío, descarte y errores del backend. |
| Permisos por rol | Pruebas existentes | PASS (3 casos actualizados) | Ver la sección G. El backend real no se probó. |
| Servicios HTTP nuevos | — | 6 + 8 PASS | Se verifican ruta, método y cuerpo con el cliente HTTP real. |
| Sondeo del gateway real | — | `/api/health` 200; 20 rutas GET responden 401 | Sondeo anónimo: confirma que las rutas existen, pero no su comportamiento. |
| Validación autenticada real | Bloqueada | Bloqueada | No hay cuentas QA. Ninguna escritura se probó contra el backend. |
| Validación manual en dispositivo o navegador | No ejecutada | No ejecutada | — |

---

## F. Dependencias pendientes del backend y del equipo

| Responsable | Endpoint | Comportamiento esperado | Evidencia | Impacto en el frontend |
|---|---|---|---|---|
| Equipo / QA | — | Cuentas de prueba para Cliente, Mecánico (con orden asignada) y Administrador en el entorno UCT | No existen (acta Sprint 3) | No se puede validar en real ninguna escritura, incluido AUD-03. |
| MS3 | `POST /presupuestos`, `PUT …/items` como Mecánico | Confirmar que el Mecánico asignado puede crear y editar. El OpenAPI lo indica, pero hay una decisión previa del equipo que lo restringía. | Descripción del contrato 3.1.0 | AUD-03c. Si no se confirma, basta con quitar `editActions` de la ruta del mecánico. |
| MS3 | `…/modificacion` frente a `…/versiones` | Indicar cuál debe usar el frontend tras una aprobación. Ambos crean una versión nueva y `/modificacion` marca `es_modificacion`. | Contrato | Hoy se usa `…/versiones`. |
| MS3 | Respuesta 200 de `PATCH /notificaciones/{id}/leer` y `…/leer-todas` | Publicar el esquema de respuesta | El esquema está vacío en el OpenAPI | AUD-04 no puede validar el mapeo. |
| MS3 | Precio de catálogo del repuesto | No existe `precio` en `RepuestoSalida`. El precio se ingresa a mano en cada ítem. | Esquema `RepuestoSalida` | Si el negocio requiere un precio de lista, el backend debe exponerlo. |
| MS1 | `GET /auth/usuarios` filtrable por rol | Listar los mecánicos activos para asignarlos | El endpoint existe y no tiene cliente | Bloquea la pantalla «Asignar mecánico» (AUD-05). |

Lo que sigue es trabajo del frontend con el contrato ya disponible. No está bloqueado por el backend:
- Crear la orden (`POST /ordenes`).
- Asignar mecánico (`PUT /ordenes/{id}/mecanico`).
- Cambiar el estado (`PATCH /ordenes/{id}/estado`, con transiciones restringidas por MS2).
- Mostrar el historial (`GET /ordenes/{id}/historial`).
- Registrar entrega, devolución y cancelación.
- Alta y edición de vehículos (`POST`/`PATCH /vehiculos`).
- CRUD de repuestos y proveedores.
- Paginación de órdenes y vehículos.
- Reintento del envío inicial.

---

## G. Registro de cambios

| Commit | Archivos | Justificación |
|---|---|---|
| `4912b1b` fix(AUD-01) | `src/constants/route-registry.ts` (nuevo), `src/components/auth/RoleGuard.tsx`, `test-utils/test-utils.tsx` (`getRouteSegments`), `__tests__/route-registry.test.ts`, `__tests__/navigation-deep-links.test.tsx` (nuevos), `__tests__/order-role-access.test.tsx`, `__tests__/evidence-role-visibility.test.tsx` | Corrige el error de navegación por URL. Las dos pruebas existentes esperaban el comportamiento anterior en URL compartidas. Ahora esperan la pantalla propia del rol y siguen verificando que no se monta la de otro rol ni se consulta al backend. |
| `59dd291` feat(AUD-02) | `src/components/layout/BackButton.tsx` (nuevo), `AppScreen.tsx` (prop `showBack`), `OrderDetailScreen.tsx`, `VehicleDetailScreen.tsx` (`showBack={false}`, porque ya tenían retorno), `BudgetDetailScreen.tsx`, `__tests__/admin-query-states.test.tsx` (completa el mock de expo-router) | Retorno coherente en todas las pantallas internas, sin duplicar el existente. |
| `06e76ac` feat(AUD-03) | `src/components/budgets/{BudgetManagementPanel.tsx, budget-draft.ts, budget-edit-actions.ts}`, `src/{dto,models,mappers,services}/inventory.*` (nuevos), `OrderBudgetView.tsx` (prop `editActions`), `OrderDetailScreen.tsx` (enlace al presupuesto para los 3 roles), `(admin)/ordenes/[id]/presupuesto.tsx`, `(mecanico)/ordenes/[id]/presupuesto.tsx` (nuevo), `(mecanico)/ordenes-asignadas/[id].tsx`, `route-registry.ts`, `jest.regression.config.cjs` y 4 suites nuevas más 1 actualizada | Completa el flujo de repuestos según el contrato MS3. `budget-views-integration` cambia «el mecánico no accede al presupuesto» por «lo abre desde su orden», según el contrato 3.1.0. |
| `8e8941d` fix(AUD-04) | `src/services/notifications.service.ts`, `src/__tests__/notifications.service.test.ts` | Ajusta las rutas al contrato publicado. La prueba se actualiza a las rutas del contrato. |
| (este informe) docs(AUD) | `docs/auditoria-integral/` | Entregable. |

Se modificaron, sin reescribirlos, archivos con coautoría de otros integrantes (JmonsalvezUct, Juan): `RoleGuard`, `AppScreen`, `OrderDetailScreen`, `VehicleDetailScreen`, `BudgetDetailScreen` y `notifications.service`. Los cambios son aditivos y están acotados. No se tocaron `.env` ni las dependencias, y no se eliminó ninguna funcionalidad.
