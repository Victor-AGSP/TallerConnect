# Resultados de las pruebas de mappers, DTO y esquemas

Este documento resume la ejecución de las suites dedicadas a la capa de contratos: mappers (`src/mappers/`), esquemas Zod (`src/schemas/`) y DTO y modelos (`src/dto/`, `src/models/`). Registra el resultado, las alertas que dejan las pruebas aprobadas y las incidencias que siguen abiertas, con enlace al documento donde se describe cada una.

## Suites revisadas

| Módulo | Suite | Pruebas |
|---|---|---|
| Autenticación | `auth-contract.test.ts`, `auth-mapper.test.ts`, `auth-me-gateway-response.test.ts`, `auth-schema.test.ts` | 64 |
| Vehículos | `vehicle-schema.test.ts`, `vehicle-gateway-response.test.ts`, `plate-normalization.test.ts` | 41 |
| Órdenes | `order-schema.test.ts`, `order-status-equivalence.test.ts` | 44 |
| Presupuestos | `budget-amounts.test.ts`, `budget-mapper.test.ts`, `budget-schema.test.ts` | 141 |
| Repuestos y proveedores | `part-provider-mapper.test.ts`, `part-provider-schema.test.ts` | 61 |
| Evidencias | `evidence-gateway-response.test.ts` | 3 |
| Avisos y resumen del administrador | `notice-schema.test.ts`, `admin-notice-validation.test.ts` | 90 |
| Varios módulos | `gateway-contract-contrast.test.ts`, `gateway-malformed-payloads.test.ts`, `gateway-missing-fields.test.ts`, `gateway-schema-conformity.test.ts`, `mapper-ids-dates-nulls.test.ts`, `mapper-regression.test.ts`, `ms3-gateway-response.test.ts` | 179 |

Todas están en `__tests__/`. Se incluyeron las suites que prueban directamente mappers, esquemas Zod, DTO o modelos, y se excluyeron las que tienen como objetivo principal probar servicios o pantallas. Dos suites incluidas son mixtas:

- `budget-amounts.test.ts` prueba los importes de los dos mappers de presupuestos y, además, su presentación con `formatBudgetAmount`, de `OrderBudgetView`.
- `auth-schema.test.ts` prueba los esquemas de la app (`authResponseSchema`, `userSchema` y `loginSchema`), no los de las respuestas de la Gateway.

## Resultado

| | Cantidad |
|---|---|
| Suites | 24 aprobadas de 24 |
| Pruebas aprobadas | 623 |
| Pruebas fallidas | 0 |
| Pruebas omitidas o pendientes (`skip`, `todo`) | 0 |
| Mensajes en consola (advertencias o errores) | 0 |

Las pruebas no se conectan a la Gateway: usan las fixtures de `src/mocks/gateway/` y `src/mocks/payloads/`.

## Alertas

Que todas las pruebas aprueben no significa que no haya nada pendiente. Estas pruebas aprobadas confirman comportamientos que se aceptaron a propósito, o lo hacen junto con la revisión del código que usa la app:

| Alerta | Pruebas | Qué evidencia aportan |
|---|---|---|
| Respuestas fuera de contrato que se aceptan | `gateway-contract-contrast.test.ts` (casos O2 y V3) y `mapper-ids-dates-nulls.test.ts` ("Compatibilidad que se mantiene fuera de contrato") | Las pruebas comprueban que una orden sin `devuelto_en` ni `devuelto_por_id` pasa el esquema, y que un vehículo con los nombres del formato anterior pasa el mapper. Se mantienen por compatibilidad con datos de prueba existentes |
| Esquemas que la app no ejecuta | `budget-schema.test.ts` y la parte de presupuestos de `gateway-malformed-payloads.test.ts` | Las pruebas comprueban que los esquemas de presupuestos rechazan las respuestas fuera de contrato. La revisión del código muestra que ni `budgets.service.ts` ni los dos mappers de presupuestos los ejecutan (no llaman a `safeParse` ni a `parse`) |
| Copias que se prueban sin estar en uso | `ms3-gateway-response.test.ts` y `mapper-regression.test.ts` | Prueban `mapBudgetPageResponse` de `budget.mapper.ts`, que construye los resúmenes con `mapBudgetSummaryResponse`. La app usa la versión de `budget-management.mapper.ts`, así que estas pruebas no garantizan por sí solas el comportamiento de la que usa el servicio |

## Incidencias abiertas

| Incidencia | Documento |
|---|---|
| Orden sin campos de devolución y vehículo con el formato anterior aceptados fuera de contrato (O2 y V3) | [Casos incompatibles](contratos-reales-gateway-vehiculos-ordenes.md#casos-incompatibles) |
| `WorkOrder.clientId` no se completa desde el contrato, y la consecuencia se ve en la interfaz: el detalle de la orden muestra siempre "No disponible" en la fila "Cliente" | [Cliente en el detalle de la orden](contratos-reales-gateway-vehiculos-ordenes.md#cliente-en-el-detalle-de-la-orden) |
| El servicio de presupuestos no aplica el esquema Zod a las respuestas | [Presupuestos: el esquema no se aplica en la app](validacion-payloads-malformados.md#presupuestos-el-esquema-no-se-aplica-en-la-app) |
| Catálogos de presupuestos, códigos de estado de órdenes y mappers de presupuestos escritos más de una vez | [Tipos de dominio duplicados](tipos-duplicados-dominio.md) |
| Campos de MS3 que no llegan al modelo y modelos paralelos de repuestos y proveedores | [Hallazgos de las respuestas reales de MS3](fixtures-anonimizadas-y-regresion-mappers.md#hallazgos-de-las-respuestas-reales-de-ms3) |
| `refreshToken` sigue en `AuthResponse`, aunque la API no lo entrega (E9) | [Ajustes pendientes en la app](discrepancias-integracion.md#ajustes-pendientes-en-la-app) |

## Ejecución

```powershell
npx jest --runInBand __tests__/admin-notice-validation.test.ts __tests__/auth-contract.test.ts __tests__/auth-mapper.test.ts __tests__/auth-me-gateway-response.test.ts __tests__/auth-schema.test.ts __tests__/budget-amounts.test.ts __tests__/budget-mapper.test.ts __tests__/budget-schema.test.ts __tests__/evidence-gateway-response.test.ts __tests__/gateway-contract-contrast.test.ts __tests__/gateway-malformed-payloads.test.ts __tests__/gateway-missing-fields.test.ts __tests__/gateway-schema-conformity.test.ts __tests__/mapper-ids-dates-nulls.test.ts __tests__/mapper-regression.test.ts __tests__/ms3-gateway-response.test.ts __tests__/notice-schema.test.ts __tests__/order-schema.test.ts __tests__/order-status-equivalence.test.ts __tests__/part-provider-mapper.test.ts __tests__/part-provider-schema.test.ts __tests__/plate-normalization.test.ts __tests__/vehicle-gateway-response.test.ts __tests__/vehicle-schema.test.ts
```