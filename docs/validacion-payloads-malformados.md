# Validación Zod de respuestas incompletas y malformadas

Pruebas en `__tests__/gateway-malformed-payloads.test.ts`. Cubren las respuestas de la API Gateway para órdenes (MS2), presupuestos (MS3) y evidencias (MS4), y comprueban que los esquemas Zod de `src/schemas/` rechacen una respuesta que no cumple el contrato OpenAPI.

## Cómo están construidas

- La mayoría de los casos parte de una respuesta real anonimizada de `src/mocks/gateway/` (`ordersGatewayResponse[0]`, `budgetDetailsGatewayResponse[0]`, `budgetsPageGatewayResponse` y `evidencesGatewayResponse[0]`) y cambia un solo campo: lo quita o le pone un valor fuera del contrato. Las respuestas que no son un objeto (`null`, texto o una lista) y los enlaces de descarga se construyen directamente en la prueba.
- Antes de los casos, una prueba confirma que las cuatro respuestas originales cumplen su esquema, de modo que el rechazo se debe solo al campo cambiado. También se comprueba que `mecanico_actual_id` y `presupuesto_id` en `null` se aceptan, porque el contrato lo permite.
- Cada caso exige que Zod informe exactamente un error, con la ruta del campo y el problema. Las pruebas existentes (`gateway-missing-fields.test.ts`, `order-schema.test.ts`, `budget-schema.test.ts`) siguen vigentes; estas agregan los campos anidados, las listas, los valores con tipo o formato incorrecto y el mensaje que recibe el usuario.

## Cómo informa Zod el error

| Problema | Ejemplo | Resultado de la prueba |
| --- | --- | --- |
| Falta un campo | orden sin `creado_en` | `creado_en (esperaba string, recibió undefined)` |
| Tipo incorrecto | `orden_id` como `'201'` | `orden_id (esperaba number, recibió string)` |
| Número con decimales donde se espera un entero | `tamano_bytes` en `70.5` | `tamano_bytes (esperaba int, recibió number)` |
| Formato incorrecto | `creado_en` sin zona horaria, `evidencia_id` que no es UUID, decimal `'52.000,00'` | `formato datetime inválido`, `formato uuid inválido`, `formato regex inválido` |
| Valor fuera de un enum | `estado_ultima_version` en `'pendiente'` | `valor fuera del contrato` |
| Por debajo del mínimo | `orden_id` en `0`, `contexto` vacío, `expira_en` en `0` | `menor que el mínimo` |

La ruta incluye los campos anidados y la posición en las listas, por ejemplo `versiones[0].items[1].cantidad`, `presupuestos[1].orden_id`, `[1].creado_en` en una lista de órdenes o `[1].creada_en` en una lista de evidencias. Si falta un campo con un enum (`estado_ultima_version`), Zod 4 lo informa como un valor fuera del contrato y no como un tipo incorrecto.

## Casos por módulo

| Módulo | Esquema | Casos |
| --- | --- | --- |
| Órdenes | `orderResponseDtoSchema`, `orderListResponseDtoSchema` | Cada uno de los 8 campos obligatorios ausente; identificador como texto o con decimales; `estado_codigo` en `null`; `mecanico_actual_id` como booleano; fechas como número, sin zona horaria o sin hora; `devuelto_en` y `devuelto_por_id`, que son opcionales, con un valor inválido; una orden incompleta dentro de una lista; una respuesta que es `null`, texto o una lista |
| Presupuestos | `budgetDetailResponseDtoSchema`, `budgetPageResponseDtoSchema` | Cada uno de los 9 campos obligatorios del detalle ausente; versión sin `total` o sin `items`; ítem sin `cantidad` o sin `repuesto_id`; decisión sin `cliente_usuario_id`; valores decimales como número, con separador de miles o negativos; estado, tipo de ítem y decisión fuera del contrato; fecha con otro formato; `versiones` como objeto; `es_modificacion` como texto; un presupuesto incompleto dentro de una página; `total` de la página como texto |
| Evidencias | `evidenceResponseDtoSchema`, `evidenceListResponseDtoSchema`, `evidenceDownloadResponseDtoSchema` | Cada uno de los 11 campos ausente; `evidencia_id` que no es UUID; identificadores como texto o en `0`; `contexto`, `tipo_archivo`, `estado` y `content_type` vacíos; `visible_cliente` como texto o `null`; `nombre_original` en `null`; `tamano_bytes` negativo o con decimales; fecha sin hora; una evidencia incompleta dentro de una lista; enlace de descarga sin `url`, con una `url` que no es http ni https, sin `expira_en` o con `expira_en` en `0` |

## Mensaje que recibe el usuario

Los detalles de Zod sirven para las pruebas y la depuración; la app no se los muestra al usuario.

| Módulo | Dónde se valida | Mensaje |
| --- | --- | --- |
| Órdenes | `mapOrderResponse` (`src/mappers/order.mapper.ts`) lanza `InvalidOrderResponseError`; el servicio lo convierte en un error con código `ORDER_INVALID_RESPONSE` | "El servidor devolvió una orden de trabajo incompleta o inválida." |
| Evidencias | `mapEvidenceResponse`, `mapEvidenceListResponse` y `mapEvidenceDownloadResponse` (`src/mappers/evidence.mapper.ts`) lanzan `InvalidEvidenceResponseError`; el servicio lo convierte en un `EvidenceServiceError` con código `EVIDENCE_INVALID_RESPONSE` | "La respuesta del servicio de evidencias no es válida." |
| Presupuestos | `src/services/budgets.service.ts` comprueba la respuesta con su esquema antes de convertirla (ver [Presupuestos: validación en el servicio](#presupuestos-validación-en-el-servicio)); una respuesta que no lo cumple se rechaza con el código `BUDGET_INVALID_RESPONSE` | "La respuesta del servicio de presupuestos no es válida." |

Las pruebas comprueban el mensaje de órdenes y de evidencias llamando al mapper con una respuesta a la que le falta un campo. El de presupuestos lo comprueba `__tests__/budget-response-validation.test.ts`, llamando al servicio.

## Presupuestos: validación en el servicio

`src/services/budgets.service.ts` comprueba cada respuesta del MS3 con su esquema antes de convertirla al modelo:

| Respuesta | Esquema | Métodos del servicio |
| --- | --- | --- |
| Página de presupuestos | `budgetPageResponseDtoSchema` | `getBudgetsPage`, `getBudgets`, `getBudgetByOrderId` y `getBudgetForOrder` |
| Presupuesto con sus versiones | `budgetDetailResponseDtoSchema` | `getBudgetById`, `createBudget`, `createBudgetVersion` y `getBudgetForOrder`; en `sendBudgetVersion`, `submitBudgetDecision` y `decideBudgetVersion`, el campo `presupuesto` del resultado |
| Versión de un presupuesto | `budgetVersionResponseDtoSchema` | `getBudgetVersion` y `updateBudgetVersionItems` |

- Una respuesta fuera de contrato no llega a los mappers: un identificador ausente no queda como el texto `"undefined"`, un tipo de ítem desconocido no se convierte en mano de obra y la falta de `versiones` no termina en un error de JavaScript (`TypeError`).
- En la gestión de presupuestos (`BudgetsService` con el adaptador HTTP real), el error es un `ServiceError` con código `BUDGET_INVALID_RESPONSE`. En el presupuesto de la orden y la decisión del cliente (`getBudgetForOrder` y `decideBudgetVersion`), es un `Error` con el mismo mensaje, como los demás errores de esos métodos.
- Los demás campos del resultado de una decisión (`efecto_en_orden`, `repuestos_faltantes` y `decision_id`) no tienen esquema Zod. `mapBudgetOperationResult` los convierte con sus propias reglas, que no los validan como el esquema: por ejemplo, un `efecto_en_orden` desconocido queda como `null`.
- Si la respuesta a una decisión del cliente no cumple el contrato, la app muestra el error aunque el MS3 pudo haber registrado la decisión. Repetirla no la duplica, porque el MS3 responde 409 sobre una versión ya decidida, pero tampoco recupera el resultado de la primera. El estado real se ve al consultar de nuevo el presupuesto con el botón "Actualizar" de `OrderBudgetView`, siempre que el detalle del presupuesto cumpla el contrato.
- La prueba `__tests__/budget-response-validation.test.ts` comprueba que las respuestas reales anonimizadas se aceptan y que una respuesta con un campo ausente o fuera de contrato se rechaza con ese mensaje.