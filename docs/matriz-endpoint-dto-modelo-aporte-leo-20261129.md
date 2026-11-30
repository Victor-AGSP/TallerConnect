> Antecedente documental de Leo/Develop. Puede contener rutas históricas o descripciones pendientes de reconciliación.

# Matriz endpoint → DTO → modelo

Esta matriz recorre, para cada ruta de la API Gateway que consume la app móvil, la cadena completa de conversión: función del servicio (`src/services/`), DTO (`src/dto/`), esquema Zod (`src/schemas/`), mapper (`src/mappers/`) y modelo de dominio (`src/models/`). Todas las rutas se resuelven sobre la base `https://api-tallerconnect.inf.uct.cl/api`. Los códigos HTTP y el esquema de respuesta que declara el contrato para cada ruta están en el [Catálogo de endpoints](catalogo-endpoints-gateway.md).

Las rutas se contrastaron con el contrato que publica la Gateway en `/openapi.json`, obtenido con una consulta `GET` que no modifica datos: todas existen en él, salvo las dos de notificaciones indicadas en [Diferencias pendientes](#diferencias-pendientes).

- **DTO**: tipo de la solicitud y de la respuesta. Con cuerpo de solicitud se indica `solicitud → respuesta`.
- **Esquema Zod**: esquema con que se comprueba la respuesta antes de convertirla. Un guion indica que el mapper la convierte sin esquema.
- **Modelo**: tipo que entrega la función a las pantallas.

## Responsables

| Módulo | Microservicio que publica las rutas | Equipo responsable del microservicio | Servicio de la app que las consume |
|---|---|---|---|
| Autenticación | MS1 | Integración 2 | `auth.service.ts` (`authService`) |
| Notificaciones | MS1 | Integración 2 | `notifications.service.ts` (`notificationsService`) |
| Vehículos | MS2 | Integración 2 | `vehicles.service.ts` (`vehiclesService`) |
| Órdenes y bitácora | MS2 | Integración 2 | `orders.service.ts` (`ordersService`), `order-log.service.ts` (`orderLogService`) |
| Presupuestos | MS3 | Integración 2 | `budgets.service.ts` (`budgetsService`) |
| Repuestos y proveedores | MS3 | Integración 2 | `parts.service.ts` (`partsService`), `providers.service.ts` (`providersService`) |
| Avisos operativos (cancelaciones, capacidad e inventario) | MS2 y MS3 | Integración 2 | `notifications.service.ts` (`notificationsService.getNotices`) |
| Resumen del administrador | MS1, MS2 y MS3 | Integración 2 | `admin-dashboard.service.ts` (`adminDashboardService.getAdminSummary`) |
| Evidencias | MS4 | Integración 2 | `evidence.service.ts` (`evidenceService`) |

## Autenticación y notificaciones (MS1)

| Método | Ruta | Función | DTO | Esquema Zod | Mapper | Modelo |
|---|---|---|---|---|---|---|
| `POST` | `/auth/login` | `authService.login` | `LoginRequestDto` → `LoginResponseDto` | Solo el usuario, con el esquema de `mapUserResponse` | `mapLoginResponse`; si la respuesta no trae `user`, lo pide a `GET /auth/me` | `AuthResponse` |
| `GET` | `/auth/me` | `getCurrentUser`; `authService.login` cuando la respuesta del login no trae `user` | `UserResponseDto` | `userResponseSchema`, en `auth.mapper.ts` | `mapUserResponse` | `User` |
| `GET` | `/auth/usuarios` | `adminDashboardService.getAdminSummary` | `UserResponseDto[]` | — | `mapAdminUserSummary` | `AdminUserSummary` |
| `GET` | `/notificaciones` | `notificationsService.getNotifications`, `getUnreadCount` | `NotificationQueryParamsDto` (parámetros) → `NotificationResponseDto[]` | `notificationResponseDtoSchema`, por elemento | `mapNotificationsResponseList` | `WorkshopNotification[]` |
| `PATCH` | `/notificaciones/{id}/leida` | `notificationsService.markAsRead` | `{ leida: true }` → `NotificationResponseDto` | `notificationResponseDtoSchema` | `mapNotificationResponse` | `WorkshopNotification` |
| `POST` | `/notificaciones/leer-todas` | `notificationsService.markAllAsRead` | `MarkNotificationReadResponseDto` | — | — | `number` |

Las tres rutas de notificaciones solo se consultan con `EXPO_PUBLIC_ENABLE_NOTIFICATIONS_API=true`. Sin esa variable, los avisos se derivan de las rutas de cancelaciones, capacidad e inventario (`getNotices`).

## Vehículos (MS2)

| Método | Ruta | Función | DTO | Esquema Zod | Mapper | Modelo |
|---|---|---|---|---|---|---|
| `GET` | `/vehiculos` | `vehiclesService.getVehicles`, `getMyVehicles` | `VehicleResponseDto[]` | — | `mapVehiclesResponseList` | `Vehicle[]` |
| `GET` | `/vehiculos` | `adminDashboardService.getAdminSummary` | `VehicleResponseDto[]` | — | `mapAdminVehicleSummary` | `AdminVehicleSummary` |
| `GET` | `/vehiculos/asignados` | `vehiclesService.getAssignedVehicles` | `VehicleResponseDto[]` | — | `mapVehiclesResponseList` | `Vehicle[]` |
| `GET` | `/vehiculos/{vehiculo_id}` | `vehiclesService.getVehicleById` | `VehicleResponseDto` | — | `mapVehicleResponse` | `Vehicle` |
| `POST` | `/vehiculos` | `vehiclesService.createVehicle` | `VehicleCreatePayloadDto` (desde `CreateVehicleRequestDto`) → `VehicleResponseDto` | — | `buildCreateVehiclePayload`, `mapVehicleResponse` | `Vehicle` |
| `PATCH` | `/vehiculos/{vehiculo_id}` | `vehiclesService.updateVehicle` | `UpdateVehicleRequestDto` → `VehicleResponseDto` | — | `mapVehicleResponse` | `Vehicle` |

`mapVehicleResponse` no usa `vehicleResponseDtoSchema`: comprueba por sí mismo el identificador, la patente, la marca, el modelo, el año, el kilometraje y el cliente, y rechaza la respuesta si alguno no cumple.

## Órdenes (MS2)

| Método | Ruta | Función | DTO | Esquema Zod | Mapper | Modelo |
|---|---|---|---|---|---|---|
| `GET` | `/ordenes` | `ordersService.getOrders` | `OrderResponseDto[]` | `orderResponseDtoSchema`, por elemento | `mapOrdersResponseList` | `WorkOrder[]` |
| `GET` | `/ordenes` | `adminDashboardService.getAdminSummary` | `OrderResponseDto[]` | — | `mapAdminOrderSummary` | `AdminOrderSummary` |
| `GET` | `/ordenes/{orden_id}` | `ordersService.getOrderById` | `OrderDetailQueryParamsDto` (parámetros) → `OrderResponseDto` | `orderResponseDtoSchema` | `mapOrderResponse` | `WorkOrder` |
| `POST` | `/ordenes` | `ordersService.createOrder` | `CreateOrderRequestDto` → `OrderResponseDto` | `orderResponseDtoSchema` | `mapOrderResponse` | `WorkOrder` |
| `PATCH` | `/ordenes/{orden_id}/estado` | `ordersService.updateOrderStatus` | `UpdateOrderStatusRequestDto` → `OrderResponseDto` | `orderResponseDtoSchema` | `mapOrderStatusUpdateRequest`, `mapOrderResponse` | `WorkOrder` |
| `PUT` | `/ordenes/{orden_id}/mecanico` | `ordersService.assignMechanic` | `AssignMechanicRequestDto` → `OrderResponseDto` | `orderResponseDtoSchema` | `mapOrderResponse` | `WorkOrder` |
| `GET` | `/ordenes/{orden_id}/historial` | `ordersService.getOrderHistory` | `OrderHistoryEntryDto[]` | — | — | `OrderHistoryEntryDto[]` |
| `GET` | `/ordenes/{orden_id}/bitacora` | `orderLogService.getOrderLog` | `OrderLogEntryResponseDto[]` | `orderLogResponseDtoSchema` | `mapOrderLogResponse` | `OrderLogEntry[]` |
| `POST` | `/ordenes/{orden_id}/bitacora` | `orderLogService.addOrderLogEntry` | `CreateOrderLogEntryRequestDto` → `OrderLogEntryResponseDto` | `orderLogEntryResponseDtoSchema` | `mapOrderLogEntryResponse` | `OrderLogEntry` |
| `GET` | `/ordenes/cancelaciones/pendientes` | `notificationsService.getNotices` | `CancellationRequestResponseDto[]` | — | `mapPendingCancellationNotices` | `PendingCancellationNotice[]` |
| `GET` | `/ordenes/cancelaciones/pendientes` | `adminDashboardService.getAdminSummary` | `CancellationRequestResponseDto[]` | — | `mapAdminCancellationSummary` | `AdminCancellationSummary` |
| `GET` | `/ordenes/configuracion/capacidad/mecanicos` | `notificationsService.getNotices` | `MechanicCapacityResponseDto` | — | `mapMechanicsOverLimitNotice` | `MechanicsOverLimitNotice` |
| `GET` | `/ordenes/configuracion/capacidad/mecanicos` | `adminDashboardService.getAdminSummary` | `MechanicCapacityResponseDto` | — | `mapAdminMechanicCapacitySummary` | `AdminMechanicCapacitySummary` |
| `GET` | `/ordenes/configuracion/capacidad/ingresos-diarios` | `notificationsService.getNotices` | `DailyIntakeCapacityResponseDto` | — | `mapDailyIntakeExceededNotice` | `DailyIntakeExceededNotice` |
| `GET` | `/ordenes/configuracion/capacidad/ingresos-diarios` | `adminDashboardService.getAdminSummary` | `DailyIntakeCapacityResponseDto` | — | `mapAdminDailyIntakeSummary` | `AdminDailyIntakeSummary` |

## Presupuestos (MS3)

| Método | Ruta | Función | DTO | Esquema Zod | Mapper | Modelo |
|---|---|---|---|---|---|---|
| `GET` | `/presupuestos` | `budgetsService.getBudgetsPage`, `getBudgets`, `getBudgetByOrderId` | `BudgetQueryParamsDto` (parámetros) → `BudgetPageResponseDto` | `budgetPageResponseDtoSchema` | `mapBudgetPageResponse`, de `budget-management.mapper.ts` | `PaginatedList<BudgetSummary>` |
| `GET` | `/presupuestos` | `budgetsService.getBudgetForOrder` | `BudgetsPageDto` | `budgetPageResponseDtoSchema` | — (solo toma el `presupuesto_id` de la orden) | — |
| `GET` | `/presupuestos` | `adminDashboardService.getAdminSummary` | `BudgetPageResponseDto` | — | `mapAdminBudgetSummary` | `AdminBudgetSummary` |
| `GET` | `/presupuestos/{presupuesto_id}` | `budgetsService.getBudgetById`, `getBudgetByOrderId` | `BudgetDetailResponseDto` | `budgetDetailResponseDtoSchema` | `mapBudgetDetailResponse`, de `budget-management.mapper.ts` | `ManagedBudget` |
| `GET` | `/presupuestos/{presupuesto_id}` | `budgetsService.getBudgetForOrder` | `BudgetDetailResponseDto` | `budgetDetailResponseDtoSchema` | `mapBudgetDetailResponse`, de `budget.mapper.ts` | `Budget`, de `budget.model.ts` |
| `GET` | `/presupuestos/{presupuesto_id}/versiones/{numero}` | `budgetsService.getBudgetVersion` | `BudgetVersionResponseDto` | `budgetVersionResponseDtoSchema` | `mapBudgetVersionResponse` | `ManagedBudgetVersion` |
| `POST` | `/presupuestos` | `budgetsService.createBudget` | `CreateBudgetRequestDto` → `BudgetDetailResponseDto` | `budgetDetailResponseDtoSchema` | `mapBudgetDetailResponse`, de `budget-management.mapper.ts` | `ManagedBudget` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones` | `budgetsService.createBudgetVersion` | `CreateBudgetVersionRequestDto` → `BudgetDetailResponseDto` | `budgetDetailResponseDtoSchema` | `mapBudgetDetailResponse`, de `budget-management.mapper.ts` | `ManagedBudget` |
| `PUT` | `/presupuestos/{presupuesto_id}/versiones/{numero}/items` | `budgetsService.updateBudgetVersionItems` | `UpdateBudgetVersionItemsRequestDto` → `BudgetVersionResponseDto` | `budgetVersionResponseDtoSchema` | `mapBudgetVersionResponse` | `ManagedBudgetVersion` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones/{numero}/envio` | `budgetsService.sendBudgetVersion` | `BudgetOperationResultDto` | `budgetDetailResponseDtoSchema`, en `presupuesto` | `mapBudgetDetailResponse`, de `budget-management.mapper.ts` | `ManagedBudget` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones/{numero}/decision` | `budgetsService.submitBudgetDecision` | `BudgetDecisionRequestDto` → `BudgetOperationResultDto` | `budgetDetailResponseDtoSchema`, en `presupuesto` | `mapBudgetDetailResponse`, de `budget-management.mapper.ts` | `ManagedBudget` |
| `POST` | `/presupuestos/{presupuesto_id}/versiones/{numero}/decision` | `budgetsService.decideBudgetVersion` | `BudgetDecisionRequestDto` → `BudgetOperationResultDto` | `budgetDetailResponseDtoSchema`, en `presupuesto` | `mapBudgetOperationResult` | `BudgetDecisionResult` |
| `POST` | `/presupuestos/decisiones/{decision_id}/aplicacion` | `budgetsService.retryDecisionApplication` | Sin cuerpo; la respuesta no se lee | — | — | `void` |

## Repuestos, proveedores e inventario (MS3)

| Método | Ruta | Función | DTO | Esquema Zod | Mapper | Modelo |
|---|---|---|---|---|---|---|
| `GET` | `/repuestos` | `partsService.getPartsPage`, `getParts` | `PartQueryParamsDto` (parámetros) → `PartPageResponseDto` | — | `mapPartPageResponse` | `PaginatedList<Part>` |
| `GET` | `/repuestos` | `partsService.getSpareParts` | `SparePartsPageDto` | — | `mapSparePartsPage` | `PagedList<SparePart>` |
| `GET` | `/repuestos/{repuesto_id}` | `partsService.getPartById` | `PartResponseDto` | — | `mapPartResponse` | `Part` |
| `POST` | `/repuestos` | `partsService.createPart` | `CreatePartRequestDto` → `PartResponseDto` | — | `mapPartResponse` | `Part` |
| `PATCH` | `/repuestos/{repuesto_id}` | `partsService.updatePart` | `UpdatePartRequestDto` → `PartResponseDto` | — | `mapPartResponse` | `Part` |
| `DELETE` | `/repuestos/{repuesto_id}` | `partsService.deletePart` | Sin cuerpo | — | — | `void` |
| `GET` | `/proveedores` | `providersService.getProvidersPage`, `getProviders` | `ProviderQueryParamsDto` (parámetros) → `ProviderPageResponseDto` | — | `mapProviderPageResponse` | `PaginatedList<Provider>` |
| `GET` | `/proveedores` | `partsService.getSuppliers` | `SuppliersPageDto` | — | `mapSuppliersPage` | `PagedList<Supplier>` |
| `GET` | `/proveedores/{proveedor_id}` | `providersService.getProviderById` | `ProviderDetailResponseDto` | — | `mapProviderDetailResponse` | `ProviderDetail` |
| `GET` | `/proveedores/{proveedor_id}` | `partsService.getSupplierById` | `SupplierDetailResponseDto` | — | `mapSupplierDetailResponse` | `SupplierDetail` |
| `POST` | `/proveedores` | `providersService.createProvider` | `CreateProviderRequestDto` → `ProviderResponseDto` | — | `mapProviderResponse` | `Provider` |
| `PATCH` | `/proveedores/{proveedor_id}` | `providersService.updateProvider` | `UpdateProviderRequestDto` → `ProviderResponseDto` | — | `mapProviderResponse` | `Provider` |
| `DELETE` | `/proveedores/{proveedor_id}` | `providersService.deleteProvider` | Sin cuerpo | — | — | `void` |
| `GET` | `/inventario/alertas` | `notificationsService.getNotices` | `StockAlertPageResponseDto` | — | `mapLowStockNotices` | `LowStockNotice[]` |
| `GET` | `/inventario/alertas` | `adminDashboardService.getAdminSummary` | `StockAlertPageResponseDto` | — | `mapAdminInventorySummary` | `AdminInventorySummary` |

## Evidencias (MS4)

| Método | Ruta | Función | DTO | Esquema Zod | Mapper | Modelo |
|---|---|---|---|---|---|---|
| `POST` | `/evidencias` (`multipart/form-data`) | `evidenceService.uploadEvidence` con la entrada `UploadEvidenceInput`, de `evidence.service.ts` (pantallas) | `FormData` con `orden_id`, `contexto` y `archivo` → `EvidenceResponseDto` | `evidenceResponseDtoSchema` | `mapEvidenceResponse` | `Evidence` |
| `POST` | `/evidencias` (`multipart/form-data`) | `evidenceService.uploadEvidence` con `UploadEvidenceRequestDto` | `UploadEvidenceRequestDto` (`FormData` de `buildEvidenceFormData`) → `EvidenceResponseDto` | `evidenceResponseDtoSchema` | `mapEvidenceResponse` | `Evidence` |
| `GET` | `/evidencias?orden_id={orden_id}[&desde={desde}&limite={limite}]` | `evidenceService.listEvidence`, `findUploadedEvidence` | `EvidenceResponseDto[]` | `evidenceListResponseDtoSchema` | `mapEvidenceListResponse` | `Evidence[]` |
| `GET` | `/evidencias?orden_id={orden_id}` | `evidenceService.getEvidencesByOrder` | `EvidenceResponseDto[]` | `evidenceListResponseDtoSchema` | `mapEvidenceListResponse` | `Evidence[]` |
| `GET` | `/evidencias/{evidencia_id}` | `evidenceService.getEvidenceById` | `EvidenceResponseDto` | `evidenceResponseDtoSchema` | `mapEvidenceResponse` | `Evidence` |
| `GET` | `/evidencias/{evidencia_id}/descarga` | `evidenceService.getDownloadUrl` (pantallas) | `EvidenceDownloadResponseDto` | `evidenceDownloadResponseDtoSchema` | `mapEvidenceDownloadResponse` | `LegacyEvidenceDownloadUrl` (`url` y `expiresAt`) |
| `GET` | `/evidencias/{evidencia_id}/descarga` | `evidenceService.getEvidenceDownloadUrl` | `EvidenceDownloadUrlResponseDto` | — | `mapEvidenceDownloadUrlResponse` | `EvidenceDownloadUrl` (`url` y `expiresInSeconds`) |

Las pantallas usan `uploadEvidence` con `UploadEvidenceInput`, `listEvidence`, `findUploadedEvidence` y `getDownloadUrl`. `getEvidencesByOrder`, `getEvidenceById` y `getEvidenceDownloadUrl` (de `RealEvidenceAdapter`) no los usa ninguna pantalla.

## Diferencias pendientes

| Ruta o módulo | Diferencia |
|---|---|
| `PATCH /notificaciones/{id}/leida` y `POST /notificaciones/leer-todas` | No existen en el contrato, que publica `PATCH /notificaciones/{notificacion_id}/leer` y `PATCH /notificaciones/leer-todas`, ambas con 204 sin cuerpo (ver [Diferencias con OpenAPI](catalogo-endpoints-gateway.md#diferencias-con-openapi)) |
| `GET /notificaciones` | Los parámetros de `NotificationQueryParamsDto` no coinciden con los del contrato, salvo `solo_no_leidas` |
| `GET /ordenes/{orden_id}/historial` | La respuesta no se comprueba con un esquema ni se convierte: la función entrega el DTO |
| Vehículos, repuestos, proveedores, avisos operativos y resumen del administrador | Las respuestas se convierten sin esquema Zod; solo `mapVehicleResponse` las comprueba por sí mismo |
| Repuestos y proveedores | Las mismas rutas se convierten a dos modelos según la función: `GET /repuestos` a `Part` (`getPartsPage`) y a `SparePart` (`getSpareParts`); `GET /proveedores` y su detalle, a `Provider` (`providersService`) y a `Supplier` (`partsService`) |
| Presupuestos | El detalle se convierte con dos mappers según la función: `budget-management.mapper.ts` (`ManagedBudget`) y `budget.mapper.ts` (`Budget`) |

## Pendientes de MS4

| Pendiente | Detalle | Depende de |
|---|---|---|
| Tamaño máximo del archivo | El contrato declara 413, pero no publica el tamaño máximo de foto ni de video. La subida que usan las pantallas aplica un límite local antes de enviar el archivo (`validateEvidenceFile`, 10 MB por omisión, configurable con `EXPO_PUBLIC_EVIDENCE_MAX_BYTES`); la de `RealEvidenceAdapter` no lo aplica | MS4 |
| Error 400 de la subida | El contrato declara 400 cuando el archivo no se puede leer; la app no tiene un mensaje propio y muestra el `detail` del backend o el mensaje genérico | App |
| Cuerpos de error 403, 500 y 503 | Solo se comprobaron con los ejemplos del contrato. Los de MS4 llegan con `detail`, y los de la Gateway, con `ErrorRespuesta` (`ERROR_INTERNO`, `ERROR_MICROSERVICIO` y `GATEWAY_SATURADA`). El fallo de almacenamiento se reconoce solo por el texto de `detail`, porque el contrato no le asigna un código propio (ver [Códigos HTTP y origen de los errores](contratos-reales-gateway-evidencias.md#códigos-http-y-origen-de-los-errores)) | MS4 y API Gateway |
| Paginación del listado | Las órdenes del entorno de pruebas tienen como máximo 3 evidencias, así que el recorrido de páginas de `listEvidence` solo se comprobó con listas ficticias (ver [Paginación del listado](contratos-reales-gateway-evidencias.md#paginación-del-listado)) | Entorno de pruebas de MS4 |
| `getEvidencesByOrder` | Envía solo `orden_id`, por lo que entrega como máximo la primera página (50 evidencias) | App |
| `getEvidenceById` y `getEvidenceDownloadUrl` | Envían el identificador sin comprobar que sea un UUID; `getDownloadUrl` sí lo comprueba y rechaza un identificador inválido con `EVIDENCE_INVALID_ID` sin consultar al servidor. Además, `getEvidenceDownloadUrl` convierte la respuesta sin comprobarla con `evidenceDownloadUrlResponseDtoSchema` | App |
