# Regresión final de contratos y transformación de datos

Este documento registra la regresión que comprueba que los cambios en la capa de contratos no rompen la conversión de datos de vehículos, órdenes, presupuestos y evidencias. Compara las pruebas en el estado anterior a esos cambios (commit `979d29f`) y en el estado revisado (commit `7356c1a`).

## Cambios cubiertos

| Commit | Cambio |
|---|---|
| `75b9d99` | Catálogos de presupuestos en `src/constants/budget.ts`, `STATUS_TO_CODE` derivado de `ORDER_STATUS_BY_CODE` y regla de identificador entero positivo en `src/utils/ids.ts` |
| `cb9c516` | `listEvidence` recorre las páginas de `GET /api/evidencias` |
| `7356c1a` | El servicio de presupuestos comprueba cada respuesta con su esquema Zod antes de convertirla |

El chequeo de tipos de los mismos cambios está en [Chequeo de TypeScript tras los cambios de contratos](chequeo-typescript-contratos.md): 0 errores antes y después.

## Suites de mappers y Zod

Son las 24 suites que prueban directamente mappers, esquemas Zod, DTO y modelos, las mismas de [Resultados de las pruebas de mappers, DTO y esquemas](resultados-pruebas-mappers.md):

| Módulo | Suites | Pruebas | Resultado |
|---|---|---|---|
| Vehículos | `vehicle-schema.test.ts`, `vehicle-gateway-response.test.ts`, `plate-normalization.test.ts` | 41 | Aprobadas |
| Órdenes | `order-schema.test.ts`, `order-status-equivalence.test.ts` | 44 | Aprobadas |
| Presupuestos | `budget-amounts.test.ts`, `budget-mapper.test.ts`, `budget-schema.test.ts` | 141 | Aprobadas |
| Evidencias | `evidence-gateway-response.test.ts` | 3 | Aprobadas |
| Varios módulos | `gateway-contract-contrast.test.ts`, `gateway-malformed-payloads.test.ts`, `gateway-missing-fields.test.ts`, `gateway-schema-conformity.test.ts`, `mapper-ids-dates-nulls.test.ts`, `mapper-regression.test.ts`, `ms3-gateway-response.test.ts` | 179 | Aprobadas |
| Autenticación, repuestos y proveedores, avisos | 8 suites | 215 | Aprobadas |
| **Total** | **24** | **623** | **623 aprobadas, sin mensajes en consola** |

El resultado es el mismo que en el estado anterior: 24 suites y 623 pruebas aprobadas. Los cambios no modificaron ninguna de estas suites.

## Pruebas de los cambios

Cada cambio agregó una suite que lo comprueba:

| Suite | Pruebas | Qué comprueba |
|---|---|---|
| `__tests__/ids.test.ts` | 12 | `parsePositiveId` acepta solo un texto con un entero mayor que 0 |
| `__tests__/evidence-list-pagination.test.ts` | 9 | `listEvidence` pide las páginas siguientes mientras llegan completas, rechaza evidencias repetidas o de otra orden y no entrega una lista parcial ante un error; `findUploadedEvidence` encuentra una evidencia en la segunda página |
| `__tests__/budget-response-validation.test.ts` | 10 | El servicio de presupuestos acepta las respuestas reales anonimizadas y rechaza con `BUDGET_INVALID_RESPONSE` una respuesta con un campo ausente o fuera de contrato, en la gestión de presupuestos y en el presupuesto de la orden |

## Suite completa

| | Antes (`979d29f`) | Después (`7356c1a`) |
|---|---|---|
| Suites | 97 aprobadas de 97 | 100 aprobadas de 100 |
| Pruebas | 1676 aprobadas de 1676 | 1707 aprobadas de 1707 |
| Fallidas, omitidas o pendientes | 0 | 0 |

- Las 1676 pruebas del estado anterior siguen en el estado revisado, con el mismo nombre y en la misma suite, y todas aprueban. Las 31 que se suman son las de las tres suites nuevas.
- Entre los dos commits solo se agregaron archivos de prueba; no se modificó ni se eliminó ninguna prueba, fixture ni mock.

Suites de la suite completa por módulo, en el estado revisado:

| Módulo | Suites | Pruebas |
|---|---|---|
| Vehículos | 5 | 75 |
| Órdenes | 11 | 226 |
| Presupuestos | 8 | 236 |
| Evidencias | 16 | 312 |

Incluyen las suites de servicios y de pantallas de cada módulo, además de las de mappers y Zod. Las de servicios de presupuestos y evidencias ejecutan el código modificado con las fixtures reales anonimizadas.

## Entorno

Las pruebas usan las fixtures de `src/mocks/` y simulan el cliente HTTP o su adaptador de red. La suite completa también aprueba en un entorno sin acceso a la API Gateway, así que la regresión no depende del backend y no consulta ni modifica sus datos.

## Limitaciones

- **Respuestas reales.** Las fixtures se obtuvieron antes de esta regresión, y las de presupuestos con la cuenta del administrador. La regresión no vuelve a consultar la Gateway. El contrato declara la misma forma de respuesta para el cliente, pero no se comprobó con una respuesta real de ese rol.
- **Paginación de evidencias.** Las órdenes del entorno de pruebas tienen como máximo 3 evidencias, así que la paginación se comprueba solo con listas ficticias. `getEvidencesByOrder`, de `RealEvidenceAdapter`, sigue entregando solo la primera página; ninguna pantalla lo usa.
- **Identificadores muy grandes.** `parsePositiveId` acepta enteros mayores que `Number.MAX_SAFE_INTEGER` (9007199254740991) y los convierte con pérdida de precisión: `"9007199254740993"` se envía como `9007199254740992`. Ningún identificador del entorno de pruebas se acerca a ese valor.
- **Código repetido que se conserva.** La paginación local de vehículos y órdenes (`filterVehiclesByParams` y `filterOrdersByParams`) y el resumen y la página de presupuestos en dos mappers (`budget.mapper.ts` y `budget-management.mapper.ts`) siguen escritos dos veces (ver [Tipos de dominio duplicados](tipos-duplicados-dominio.md), puntos 3 y 5). Las suites `ms3-gateway-response.test.ts` y `mapper-regression.test.ts` prueban la copia de `budget.mapper.ts`, que la app no usa para los resúmenes.

## Ejecución

Las suites de mappers y Zod se ejecutan con el comando de [Resultados de las pruebas de mappers, DTO y esquemas](resultados-pruebas-mappers.md#ejecución). La suite completa y las suites de los cambios:

```powershell
npx jest --runInBand
npx jest --runInBand __tests__/ids.test.ts __tests__/evidence-list-pagination.test.ts __tests__/budget-response-validation.test.ts
```

Para repetir la suite completa en el estado anterior:

```powershell
git switch --detach 979d29f
npx jest --runInBand
git switch -
```
