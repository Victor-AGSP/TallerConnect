# Tipos de dominio duplicados en vehículos, órdenes y presupuestos

Este documento lista las definiciones repetidas de tipos, catálogos y reglas de contrato en los módulos de vehículos y órdenes (MS2) y de presupuestos (MS3), dentro de `src/models/`, `src/dto/`, `src/schemas/`, `src/mappers/`, `src/constants/` y `src/services/`. Cada duplicación se prioriza según cuántas copias deben mantenerse iguales y qué ocurre si dejan de coincidir, y se indica si puede unificarse sin cambiar los modelos que usan las pantallas y las pruebas.

Una propiedad que se repite no es por sí sola una duplicación. Se considera duplicada cuando representa el mismo dato del contrato, con el mismo significado y las mismas reglas.

## Prioridades

| Prioridad | Criterio |
|---|---|
| Alta | Un catálogo o una regla del contrato está escrito a mano en varios archivos que usa la app. Si el backend lo cambia y una copia queda desactualizada, la app acepta o rechaza una misma respuesta de forma distinta según dónde se valide |
| Media | Regla o código repetido cuyo riesgo está acotado: puede unificarse manteniendo la compatibilidad actual, o su unificación requiere decidir antes qué comportamiento se conserva |
| Baja | Diferencia de nombre o de representación que se conserva por compatibilidad o porque es intencional |

## Listado priorizado

| # | Duplicación | Prioridad | Unificación compatible |
|---|---|---|---|
| 1 | Catálogos de valores de presupuestos | Alta | Sí |
| 2 | Códigos de estado de órdenes en dos tablas | Alta | Sí |
| 3 | Resumen y página de presupuestos en dos mappers | Media | Con decisión sobre la validación |
| 4 | Regla de identificador entero positivo | Media | Sí |
| 5 | Paginación local de vehículos y órdenes | Media | Sí |
| 6 | Nombre del proveedor en los ítems de presupuesto | Baja | No por ahora |
| 7 | Representaciones que se conservan | Baja | No corresponde |

## 1. Catálogos de valores de presupuestos

Los valores que publica el contrato de MS3 están escritos en hasta cuatro lugares:

| Catálogo | Modelo (`budget.model.ts`) | DTO (`budget.dto.ts`) | Zod (`budget-dto.schema.ts`) | Mapper (`budget.mapper.ts`) |
|---|---|---|---|---|
| Estado de versión: `borrador`, `enviada`, `aprobada`, `rechazada` | `BudgetVersionStatus` | `BudgetVersionStatusDto` | `budgetVersionStatusSchema` | `VERSION_STATUSES` |
| Decisión: `aprobado`, `rechazado` | `BudgetDecisionValue` | `BudgetDecisionValueDto` | `z.enum` de `budgetDecisionResponseDtoSchema` | Comparación en `mapBudgetDecisionResponse` |
| Efecto en la orden: `esperando_aprobacion`, `en_reparacion`, `esperando_repuestos`, `cancelado` | `BudgetOrderEffect` | `BudgetOrderEffectDto` | — | `ORDER_EFFECTS` |
| Tipo de ítem: `repuesto`, `mano_de_obra` | `BudgetItem['type']` (`BudgetItemType`) | `BudgetItemResponseDto['tipo']` | `z.enum` de `budgetItemResponseDtoSchema` | Condición en `mapBudgetItemResponse` |

- Hoy los valores coinciden en todas las copias. Si MS3 agrega un valor, hay que cambiarlo en tres o cuatro archivos.
- El esquema Zod define la validación del tipo de ítem y rechaza un valor fuera del contrato cuando se ejecuta, pero el servicio de presupuestos no lo ejecuta sobre las respuestas. Los dos mappers que sí se usan tratan distinto ese valor: `budget.mapper.ts`, que convierte el presupuesto de la orden y el resultado de la decisión del cliente, transforma cualquier valor distinto de `repuesto` en `mano_de_obra`, y `budget-management.mapper.ts`, que usa la gestión de presupuestos, asigna `tipo` sin comprobarlo.
- **Unificación compatible:** una sola lista por catálogo, de la que se derivan el tipo, el `z.enum` y las validaciones de ambos mappers. Los nombres actuales se mantienen como alias, porque los importan servicios, `admin.model.ts` y pruebas.
- `BudgetOrderEffect` no es una copia de `WorkOrderStatus`: `esperando_aprobacion` es el nombre del efecto en MS3 y no equivale al estado de orden `esperando_aprobacion_presupuesto` de MS2. No se unifican.

## 2. Códigos de estado de órdenes en dos tablas

MS2 entrega el estado como número (`estado_codigo`) y lo recibe como número al cambiarlo (`estado_destino`). Las dos conversiones se escriben a mano por separado:

| Tabla | Archivo | Conversión |
|---|---|---|
| `ORDER_STATUS_BY_CODE` | `src/constants/orderStatus.ts` | Código → estado de la app (lectura) |
| `STATUS_TO_CODE` | `src/mappers/order.mapper.ts` | Estado de la app → código (cambio de estado) |

- Ambas tablas tienen los mismos 8 pares. Si cambia un código y solo se actualiza una tabla, la app leería un estado con un código y lo enviaría con otro.
- `CODE_TO_STATUS` no es una tercera copia: apunta a `ORDER_STATUS_BY_CODE`.
- **Unificación compatible:** derivar `STATUS_TO_CODE` de `ORDER_STATUS_BY_CODE`, conservando su nombre y su tipo `Partial<Record<WorkOrderStatus, number>>`. `pausado_por_presupuesto_rechazado` y `control_calidad` no tienen código en MS2 y siguen sin él.

## 3. Resumen y página de presupuestos en dos mappers

`mapBudgetSummaryResponse` y `mapBudgetPageResponse` existen en `budget.mapper.ts` y en `budget-management.mapper.ts`. Las dos versiones convierten el mismo DTO al mismo modelo (`BudgetSummary` y `PaginatedList<BudgetSummary>`), pero no validan lo mismo:

| | `budget.mapper.ts` | `budget-management.mapper.ts` |
|---|---|---|
| Uso | Solo en pruebas (`ms3-gateway-response.test.ts`, `mapper-regression.test.ts`) | `budgets.service.ts` y `src/mocks/budgets.mock.ts` |
| Validación | Identificadores y contadores enteros, estado dentro del catálogo y total decimal | Solo el formato decimal del total |
| Patrón decimal | Escrito en línea (`/^\d+(\.\d+)?$/`) | `DECIMAL_TEXT_PATTERN` de `budget-dto.schema.ts` |

- La prioridad es media porque solo una de las dos copias se usa en la app. El riesgo es que las pruebas de la copia sin uso no garantizan el comportamiento de la que sí se usa.
- La copia en línea del patrón decimal se puede reemplazar por `DECIMAL_TEXT_PATTERN` sin cambiar el comportamiento.
- Dejar una sola implementación obliga a decidir qué validación se conserva. Adoptar la más permisiva quitaría comprobaciones que hoy prueban las pruebas, y adoptar la más estricta cambiaría qué respuestas acepta la app. Los dos nombres exportados deben seguir disponibles mientras las pruebas los importen, aunque deleguen en una implementación común.
- `mapBudgetDetailResponse` también existe en los dos archivos, pero produce modelos distintos (punto 7).

## 4. Regla de identificador entero positivo

La misma regla, un texto con un entero mayor que cero (`/^[1-9]\d*$/`), está copiada como `requirePositiveId` en tres servicios:

| Servicio | Error que lanza |
|---|---|
| `budgets.service.ts` | `Error` con el mensaje que recibe como parámetro |
| `order-log.service.ts` | `Error` "El identificador de la orden no es válido." |
| `evidence.service.ts` | `EvidenceServiceError` con código `EVIDENCE_INVALID_ORDER` |

- **Unificación compatible:** compartir solo la regla de validación. Cada servicio conserva su propio error, su mensaje y, en evidencias, el código `EVIDENCE_INVALID_ORDER`.

## 5. Paginación local de vehículos y órdenes

`filterVehiclesByParams` (`vehicles.service.ts`) y `filterOrdersByParams` (`orders.service.ts`) recortan la lista con el mismo código:

```ts
const start = params.skip && params.skip > 0 ? params.skip : 0;
const end =
  params.limit && params.limit > 0 ? start + params.limit : undefined;

return filtered.slice(start, end);
```

- `skip` y `limit` significan lo mismo en ambos módulos: cuántos elementos se omiten y cuántos se devuelven como máximo. MS2 no define paginación (`docs/parametros-consulta-contratos.md`), así que el recorte se hace en la app, tanto en los adaptadores simulados como sobre las respuestas reales.
- **Unificación compatible:** un helper compartido para el recorte y, si se quiere, un tipo de la app (no del contrato HTTP) con `skip` y `limit`, del que extiendan `VehicleQueryParamsDto` y `OrderQueryParamsDto` sin cambiar los nombres de los parámetros. El helper debe conservar la regla actual: un `skip` o un `limit` en `0` o negativo no se aplica.
- En presupuestos, `skip` y `limit` no son este caso: son alias de `desde` y `limite` y se envían a MS3, que es quien pagina.

## 6. Nombre del proveedor en los ítems de presupuesto

| Modelo | Propiedad |
|---|---|
| `BudgetItem` (`budget.model.ts`) | `supplierName`, además de un alias opcional `providerName` |
| `ManagedBudgetItem` (`budget-management.model.ts`) | `providerName` |

- Ambos modelos reciben `proveedor_nombre` del contrato con nombres distintos, pero son modelos distintos (punto 7) y cada vista lee el suyo: `OrderBudgetView` lee `supplierName`.
- El alias `providerName` de `BudgetItem` no lo asigna `mapBudgetItemResponse` ni lo lee ninguna pantalla del repositorio. Se conserva: quitar una propiedad de una interfaz exportada puede romper a quien la construya o la lea, y solo conviene retirarla en una limpieza que lo confirme.

## 7. Representaciones que se conservan

| Caso | Por qué no se unifica |
|---|---|
| `Budget`, `BudgetVersion`, `BudgetItem` (importes como texto) frente a `ManagedBudget`, `ManagedBudgetVersion`, `ManagedBudgetItem` (importes como número) | Es intencional: el presupuesto de la orden conserva el decimal exacto que entrega MS3, y la gestión de presupuestos trabaja con números. Fusionarlos cambiaría la precisión de los importes o las propiedades que leen las vistas |
| `Budget.latestStatus` y `latestTotal` frente a `BudgetSummary.latestVersionStatus` y `latestVersionTotal` | Son los mismos campos del contrato con otro nombre, pero cada modelo lo leen vistas distintas. `ManagedBudget` extiende `BudgetSummary` y `Budget` no |
| `WorkOrder.clientId` | No es una copia de `Vehicle.ownerId`: el cliente de una orden se obtiene por su vehículo (`vehicleId` → `Vehicle.ownerId`), que sí viene del contrato (`cliente_id`). `clientId` es una propiedad heredada que `OrdenRespuesta` no entrega y `mapOrderResponse` no asigna. Se conserva porque `OrderDetailView` la consulta y muestra "No disponible" cuando no existe, y varias pruebas construyen órdenes con ella. No se usa para filtrar: `filterOrdersByParams` rechaza el filtro por `clientId` porque el contrato no entrega ese dato |
| Identificadores y fechas (`id`, `createdAt`, `updatedAt`) | Comparten tipo (`string`) pero no significado ni reglas. Una interfaz común no evitaría ninguna copia de reglas |