# Contratos reales de la Gateway: evidencias

Este documento contrasta las respuestas de evidencias que entrega la API Gateway (`https://api-tallerconnect.inf.uct.cl/api`) con el contrato OpenAPI que publica la propia Gateway (`/openapi.json`, "SGTM — API Gateway", versión 3.1.0) y con los tipos de la app. Las respuestas se obtuvieron con las cuentas de prueba de cada rol, usando solo consultas de lectura.

## Campos de la lista de evidencias

`GET /api/evidencias?orden_id={orden_id}` devuelve una lista de `EvidenciaRespuesta` con la misma forma para los tres roles. Cada elemento contiene los metadatos de una evidencia: no incluye el contenido del archivo ni su enlace de descarga, que se pide aparte con `GET /api/evidencias/{evidencia_id}/descarga`. Por eso el inventario de su estructura se hace con el contrato de la Gateway y las respuestas de consulta, sin descargar archivos ni depender de su almacenamiento.

Con la cuenta del cliente, las consultas devolvieron 3 evidencias, todas con `visible_cliente` en `true`. Con la del mecánico y con la del administrador devolvieron 4 cada una, una de ellas con `visible_cliente` en `false`. La estructura se comprobó campo por campo en las 4 evidencias del mecánico, en las 4 del administrador y en 1 del cliente. Cada evidencia tiene estos campos:

| Campo | Tipo en el contrato | Obligatorio | Admite `null` | Respuesta real | `EvidenceResponseDto` |
|---|---|---|---|---|---|
| `evidencia_id` | `string` (`uuid`) | Sí | No | UUID | `string` |
| `orden_id` | `integer` | Sí | No | Entero | `number` |
| `presupuesto_id` | `integer \| null` | Sí | Sí | Entero o `null` | `number \| null` |
| `contexto` | `string` | Sí | No | `diagnostico`, `presupuesto` y `reparacion` | `string` |
| `tipo_archivo` | `string` | Sí | No | `foto` | `string` |
| `visible_cliente` | `boolean` | Sí | No | `true` y `false` | `boolean` |
| `estado` | `string` | Sí | No | `confirmada` | `string` |
| `nombre_original` | `string` | Sí | No | Nombre de archivo con extensión | `string` |
| `content_type` | `string` | Sí | No | `image/png` | `string` |
| `tamano_bytes` | `integer` | Sí | No | Entero | `number` |
| `creada_en` | `string` (`date-time`) | Sí | No | Fecha ISO 8601 en UTC, con microsegundos y `Z` | `string` |

- El contrato declara los once campos como `required`: ninguno es opcional. Un campo ausente significa una respuesta fuera de contrato.
- Solo `presupuesto_id` admite `null`. En las respuestas revisadas, el único valor entero corresponde a la evidencia de contexto `presupuesto`; las demás llegan con `null`.
- El contrato declara `contexto`, `tipo_archivo` y `estado` como texto, sin `enum`, y enumera sus valores en la descripción de cada campo: `contexto` es `diagnostico`, `presupuesto`, `reparacion` o `resultado_final`; `tipo_archivo`, `foto` o `video`, y `estado`, `pendiente`, `confirmada` o `anulada`. `evidenceResponseDtoSchema` los acepta como texto no vacío. Los valores observados están entre los publicados.
- `creada_en` llega con microsegundos (`2026-03-01T10:00:00.000000Z`), formato que acepta el esquema de la app.
- Las evidencias comprobadas de los tres roles coinciden con el contrato y con `EvidenceResponseDto`: cada una trae los once campos y ninguno adicional.
- La Gateway llama al esquema `EvidenciaRespuesta`. Los comentarios del código citan `EvidenciaLeida`, el nombre del contrato de MS4 consultado antes (ver [Nombres de los esquemas](#nombres-de-los-esquemas)).

### Ejemplo anonimizado

Respuesta de `GET /api/evidencias?orden_id={orden_id}` con la cuenta del rol mecánico para una orden con tres evidencias, disponible como fixture en `src/mocks/gateway/evidences.gateway.ts`. Los identificadores de evidencia se reemplazaron por UUID ficticios; la orden y el presupuesto, por identificadores ficticios; los nombres de archivo, por `evidencia-N` con su extensión original, y las fechas, por valores ficticios que conservan su formato y su orden. Contexto, tipo de archivo, visibilidad, estado, tipo MIME y tamaño se conservan.

```json
[
  {
    "evidencia_id": "a0000000-0000-4000-8000-000000000001",
    "orden_id": 207,
    "presupuesto_id": null,
    "contexto": "diagnostico",
    "tipo_archivo": "foto",
    "visible_cliente": false,
    "estado": "confirmada",
    "nombre_original": "evidencia-1.png",
    "content_type": "image/png",
    "tamano_bytes": 70,
    "creada_en": "2026-03-01T10:00:00.000000Z"
  },
  {
    "evidencia_id": "a0000000-0000-4000-8000-000000000002",
    "orden_id": 207,
    "presupuesto_id": 405,
    "contexto": "presupuesto",
    "tipo_archivo": "foto",
    "visible_cliente": true,
    "estado": "confirmada",
    "nombre_original": "evidencia-2.png",
    "content_type": "image/png",
    "tamano_bytes": 70,
    "creada_en": "2026-03-02T10:00:00.000000Z"
  },
  {
    "evidencia_id": "a0000000-0000-4000-8000-000000000003",
    "orden_id": 207,
    "presupuesto_id": null,
    "contexto": "reparacion",
    "tipo_archivo": "foto",
    "visible_cliente": true,
    "estado": "confirmada",
    "nombre_original": "evidencia-3.png",
    "content_type": "image/png",
    "tamano_bytes": 70,
    "creada_en": "2026-03-03T10:00:00.000000Z"
  }
]
```

La fixture usa la respuesta del mecánico para una orden con tres evidencias porque reúne `presupuesto_id` con valor y con `null`, y `visible_cliente` en `true` y en `false`.

La prueba `__tests__/evidence-gateway-response.test.ts` comprueba que el ejemplo trae exactamente los campos del contrato, que cumple el esquema `evidenceListResponseDtoSchema` y que cada evidencia tiene un identificador distinto.

## Detalle de una evidencia

`GET /api/evidencias/{evidencia_id}` devuelve una `EvidenciaRespuesta` y aplica la misma visibilidad que el listado. Se consultó el detalle de las 5 evidencias existentes al momento de esta revisión (una más que en la del listado), con los tres roles:

- Cada respuesta 200 trae los once campos y es idéntica al elemento correspondiente del listado.
- Según el contrato, una evidencia inexistente, eliminada o fuera del alcance del usuario responde el mismo `404 {"detail": "Evidencia no encontrada"}`, sin revelar si existe. Se comprobó con un UUID inexistente y con la evidencia privada consultada por el cliente.
- Un identificador que no es UUID responde 422 con el formato de validación de FastAPI (`detail` como lista, tipo `uuid_parsing`).

## Enlace de descarga

`GET /api/evidencias/{evidencia_id}/descarga` devuelve `UrlDescargaRespuesta`:

| Campo | Tipo en el contrato | Obligatorio | Respuesta real |
|---|---|---|---|
| `url` | `string` | Sí | URL `https` del almacenamiento |
| `expira_en` | `integer` | Sí | `300` en todas las respuestas |

- Según el contrato, `url` es una URL prefirmada del almacenamiento que vence a los `expira_en` segundos (5 minutos por defecto) y fuerza el tipo de archivo validado y la descarga como adjunto. Quien la recibe la abre directamente, sin pasar por la Gateway, y pide una nueva cuando vence.
- En las respuestas reales, el host de la URL es el del almacenamiento, distinto del de la Gateway. La ruta sigue el formato `/evidencias/ordenes/{orden_id}/{clave}.{extensión}`, y sus parámetros son `response-content-type`, `response-content-disposition` y los de la firma (`X-Amz-Algorithm`, `X-Amz-Credential`, `X-Amz-Date`, `X-Amz-Expires`, `X-Amz-SignedHeaders` y `X-Amz-Signature`).
- Al abrir una de las URL se obtuvo el archivo: respuesta 200, tipo `image/png` y 70 bytes, igual al `tamano_bytes` de la evidencia.
- El contrato indica que la respuesta lleva `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`. Esas cabeceras no se revisaron.
- La descarga aplica la misma visibilidad que el detalle y responde el mismo 404.
- El contrato declara `url` como texto y `expira_en` como entero, sin formato ni mínimo. `evidenceDownloadResponseDtoSchema` es más estricto: exige una URL `http` o `https` y un `expira_en` positivo. Las respuestas reales cumplen ambas condiciones.

## Permisos por rol

Según el contrato, MS4 comprueba primero que la orden sea visible para el usuario y después aplica este alcance:

| Rol | Evidencias que recibe |
|---|---|
| Cliente | Solo las visibles para él (`visible_cliente: true`), confirmadas y no eliminadas |
| Mecánico | Todas las no eliminadas de las órdenes que atiende |
| Administrador | Todas, incluidas las eliminadas |

Un usuario con varios roles recibe el alcance más amplio.

Resultados con las cuentas de prueba:

| Caso | Cliente | Mecánico | Administrador |
|---|---|---|---|
| Listado de una orden con una evidencia privada | 200, sin la evidencia privada | 200, con todas | 200, con todas |
| Detalle y descarga de la evidencia privada | 404 `Evidencia no encontrada` | 200 | 200 |
| Detalle y descarga de una evidencia visible | 200 | 200 | 200 |
| Listado de una orden ajena | 404 `Orden no encontrada` | No se probó | No aplica |

- El contrato no declara 403 para las consultas, solo para la subida (`POST /api/evidencias`). La falta de permiso en una consulta se presenta como 404, igual que un recurso inexistente.
- Todas las evidencias que ve el administrador están en estado `confirmada`, así que su alcance sobre evidencias eliminadas no se pudo comprobar.

## Lista vacía y evidencia no visible al cliente

Según el contrato, estas son las respuestas que recibe el cliente al consultar las evidencias de una orden:

| Situación | Respuesta | Fixture | Lo que muestra la app |
|---|---|---|---|
| Orden propia sin evidencias (ausencia real) | `200 []` (ejemplo `sin_evidencias`) | `evidenceEmptyListPayload`, en `src/mocks/payloads/evidence.payload.ts` | "Sin evidencias", sin error |
| Orden ajena o inexistente (falta de permiso) | `404 {"detail": "Orden no encontrada"}` (ejemplo `orden_no_encontrada`) | `evidenceNotFoundPayloads.orden`, en `src/mocks/payloads/evidence-error.payload.ts` | El error con el mensaje del servidor, nunca "Sin evidencias" |
| Orden propia con evidencias visibles y no visibles para el cliente | `200` solo con las visibles (regla del ejemplo `vista_cliente`) | `evidencesClientGatewayResponse`, en `src/mocks/gateway/evidences.gateway.ts` | Solo las evidencias recibidas, sin su visibilidad ni su estado |
| Detalle o descarga de una evidencia no visible o inexistente | `404 {"detail": "Evidencia no encontrada"}` en los dos casos (ejemplo `evidencia_no_encontrada`) | `evidenceNotFoundPayloads.evidencia`, en `src/mocks/payloads/evidence-error.payload.ts` | El mismo error en los dos casos |

- `evidencesClientGatewayResponse` es la orden de `evidencesGatewayResponse` vista por el cliente: sus evidencias visibles y confirmadas, con los mismos campos. No incluye la evidencia de contexto `diagnostico`, que no es visible para el cliente. No es una respuesta capturada ni una copia del ejemplo `vista_cliente`: se deriva de la respuesta real del mecánico aplicando el alcance del cliente, que se comprobó con respuestas reales (ver [Permisos por rol](#permisos-por-rol)).
- Las pruebas de la lista vacía y de la orden sin acceso usan las órdenes ficticias 208 y 209, distintas de la orden 207 de la fixture, que sí tiene evidencias.
- El mecánico y el administrador reciben también las evidencias no visibles para el cliente, y la app se las muestra con "Visible para el cliente: No".
- Si una respuesta al cliente incluyera una evidencia no visible, la app tampoco la mostraría: `OrderEvidenceList` la descarta cuando el rol es cliente.
- En `evidenceService`, la lista vacía se entrega como `[]`, y un 404 como `EvidenceServiceError` con `status` 404, `code` `EVIDENCE_HTTP_404`, `outcome` `rejected` y como mensaje el `detail` del cuerpo. Un 404 no se reintenta automáticamente.
- La falta de permiso solo se distingue de la ausencia real a nivel de orden. MS4 solo entrega al cliente las evidencias que puede ver: si todas las evidencias de una orden propia fueran no visibles, le respondería `200 []`, igual que a una orden sin evidencias, y la app mostraría "Sin evidencias" en los dos casos. Del mismo modo, un 404 no indica si la orden o la evidencia existe. El contrato lo define así para no revelar información.
- La prueba `__tests__/evidence-empty-vs-private.test.tsx` comprueba las fixtures y estos casos en `evidenceService` y en la lista de evidencias de la orden (`OrderEvidenceList`).

## Códigos HTTP y origen de los errores

Los errores llegan en dos formatos:

- **`detail`**: `{"detail": ...}`, el formato con que responde MS4. `detail` es un texto, o una lista en los errores de validación (422).
- **`ErrorRespuesta`**: `detail` como texto y un objeto `error` con `codigo`, `estado`, `ruta` y `request_id`. Según el contrato, es el formato de los errores que construye la Gateway.

El formato indica quién construyó la respuesta, no necesariamente dónde se originó la falla. Por ejemplo, `ERROR_MICROSERVICIO` es la Gateway informando un error de un microservicio.

| Código | Formato | Cuerpo | Comprobado con |
|---|---|---|---|
| 401 | `detail` | `{"detail": "No autenticado"}` | Respuesta real (sin token y con token inválido) |
| 403 | `detail` | `{"detail": "No tienes permiso para realizar esta operación"}`, solo en la subida | Contrato |
| 404 | `detail` | `{"detail": "Orden no encontrada"}` o `{"detail": "Evidencia no encontrada"}` | Respuesta real |
| 404 | `ErrorRespuesta` | `error.codigo: RUTA_NO_ENCONTRADA` | Respuesta real, en una ruta que la Gateway no enruta |
| 422 | `detail` | Lista de errores de validación | Respuesta real |
| 500 | `detail` | Error del microservicio | Contrato |
| 500 | `ErrorRespuesta` | `error.codigo: ERROR_INTERNO` o `ERROR_MICROSERVICIO` | Contrato |
| 502 | `ErrorRespuesta` | `error.codigo: MICROSERVICIO_INALCANZABLE` | Contrato |
| 503 | `detail` | `{"detail": "El almacenamiento de evidencias no está disponible"}` | Contrato |
| 503 | `detail` | `{"detail": "El servicio de órdenes no está disponible"}` | Contrato |
| 503 | `ErrorRespuesta` | `error.codigo: GATEWAY_SATURADA` | Contrato |
| 503 | `detail` | `{"detail": "No se pudo guardar la evidencia, intenta nuevamente"}`, solo en la subida | Contrato |
| 504 | — | Declarado como `TiempoAgotado`; su cuerpo no se revisó | Contrato |

- Un 503 de MS4 llega en formato `detail`, y su texto indica si falló el almacenamiento, el servicio de órdenes o, en la subida, el guardado en la base de datos. Un 503 con `error.codigo: GATEWAY_SATURADA` corresponde a la saturación de la Gateway, no al almacenamiento.
- Solicitar la URL de descarga y abrirla son operaciones distintas. Un error al solicitarla lo responde la Gateway o MS4; un error al abrirla lo responde el almacenamiento, porque esa solicitud no pasa por la Gateway.
- Durante la revisión, MS4 informaba su proceso, su base de datos y su almacenamiento como operativos (`GET /api/health/servicios/ms4_evidencias`). No se forzaron fallos, así que los códigos 500, 502, 503 y 504 solo están contrastados con el contrato.

## Respuesta 503 en la app

La fixture de `src/mocks/payloads/evidence-error.payload.ts` contiene los cuatro ejemplos 503 que publica el contrato para las rutas de evidencias. Tres se declaran en las cuatro rutas (listado, detalle, descarga y subida) y están en `evidenceServiceUnavailablePayloads`. El cuarto se declara solo en la subida (`POST /api/evidencias`) y `evidenceUploadUnavailablePayloads` lo reúne con los otros tres:

| Caso | Rutas | Formato | Cuerpo | Descripción en el contrato |
|---|---|---|---|---|
| `almacenamiento` | Las cuatro | `detail` (MS4) | `{"detail": "El almacenamiento de evidencias no está disponible"}` | El almacenamiento de archivos no responde; no se guarda ninguna fila ni queda archivo suelto |
| `servicioOrdenes` | Las cuatro | `detail` (MS4) | `{"detail": "El servicio de órdenes no está disponible"}` | MS2 no respondió al verificar la orden |
| `gatewaySaturada` | Las cuatro | `ErrorRespuesta` (Gateway) | `detail` "La Gateway está ocupada. Intente más tarde." y `error.codigo: GATEWAY_SATURADA` | El pool de conexiones está agotado; la Gateway no llegó a reenviar la petición |
| `guardado` | Solo la subida | `detail` (MS4) | `{"detail": "No se pudo guardar la evidencia, intenta nuevamente"}` | La base de datos falló al guardar; el archivo ya subido se borra (compensación) y se puede reintentar |

Son ejemplos del contrato, no respuestas reales, porque MS4 estaba operativo durante la revisión. En el ejemplo de la Gateway, el contrato usa la ruta `/api/vehiculos` y el `request_id` `abc-123`; en la fixture, `ruta` se ajustó a `/api/evidencias` y `request_id` se reemplazó por un UUID ficticio.

Resultado esperado en `evidenceService`, con los métodos que usan las pantallas de evidencias:

| Operación | Cuerpos probados | Solicitudes enviadas | Error que entrega |
|---|---|---|---|
| Listado (`listEvidence`) | Los tres comunes | 3: la original y dos reintentos automáticos, tras 1 y 2 segundos | `EvidenceServiceError` con `status` 503, `code` `EVIDENCE_HTTP_503`, `outcome` `retryable` y como mensaje el `detail` del cuerpo |
| Descarga (`getDownloadUrl`) | Los tres comunes | 3, igual que el listado | El mismo |
| Subida (`uploadEvidence`) | Los cuatro | 1 | El mismo |

- Los reintentos del listado y la descarga los hace el cliente HTTP (`attachRetryInterceptor`, en `src/services/api/retry.ts`), que repite las solicitudes `GET` ante 502, 503, 504, 429, timeouts y fallos de red. Cada reintento repite el mismo método, la misma ruta y los mismos parámetros. Si uno de los reintentos responde bien, la app no recibe el error. La subida es un `POST` y nunca se reintenta automáticamente.
- `outcome: retryable` es la clasificación que el servicio entrega a las pantallas e indica que la operación puede repetirse. El servicio la asigna a todo 503, y es independiente de los reintentos automáticos: la subida la recibe aunque no se reintente sola.
- Según el contrato, cuando MS4 responde 503 a una subida, la compensa: no quedan archivos ni filas a medias. Cuando la Gateway responde `GATEWAY_SATURADA`, la solicitud no llegó a MS4.
- El mensaje es el `detail` del cuerpo. Además, el error indica qué falló (`failure`: `storage` en el caso del almacenamiento y `unavailable` en los otros tres) y conserva `error.codigo` en `gatewayCode` (ver [Clasificación de errores en la app](#clasificación-de-errores-en-la-app)).
- La prueba `__tests__/evidence-503.test.ts` comprueba los tres cuerpos comunes en el listado y la descarga, y los cuatro en la subida.

## Clasificación de errores en la app

`src/schemas/evidence-error.schema.ts` modela los dos formatos de error del contrato:

- `errorDetailBodySchema`: `ErrorDetalle`, el formato `{"detail": ...}`, con `detail` como texto o como lista.
- `gatewayErrorBodySchema`: `ErrorRespuesta`, el formato de la Gateway, con `detail` como texto y `error` con `codigo`, `estado`, `ruta` y `request_id`.

`classifyEvidenceError` clasifica cada respuesta de error según su código HTTP y su cuerpo:

| Respuesta | `failure` |
|---|---|
| 403 | `permission` (falta de permiso) |
| 404 con formato `ErrorDetalle` y `detail` como texto, como `Orden no encontrada` o `Evidencia no encontrada` | `not_found` (inexistente o fuera del alcance del usuario) |
| Cualquier otro 404: con formato `ErrorRespuesta` (incluido `RUTA_NO_ENCONTRADA`), sin cuerpo o con un cuerpo no reconocido | `other` (la respuesta no permite determinar que falte la orden o la evidencia) |
| 503 con formato `ErrorDetalle` y `detail` "El almacenamiento de evidencias no está disponible" | `storage` (fallo de almacenamiento) |
| Los demás 502, 503 y 504 | `unavailable` (otro servicio no disponible o sin respuesta) |
| 500 | `internal` (error interno de la Gateway o de un microservicio) |
| Cualquier otro código | `other` |

- Cuando el cuerpo tiene el formato de la Gateway, la clasificación incluye su `error.codigo` como `gatewayCode`.
- Un cuerpo que trae `error` tiene la forma de `ErrorRespuesta` aunque esté incompleto, así que no se toma como `ErrorDetalle`: un 404 así se clasifica como `other`, y un 503 así, como `unavailable`.
- `EvidenceServiceError` incluye `failure` y `gatewayCode` en las respuestas de error del servidor, de las consultas y de la subida. Sus demás campos (`status`, `code`, `outcome` y el mensaje) no cambian. Los errores sin respuesta (timeout, red y cancelación) y los 200 no válidos no llevan clasificación: ya se distinguen por su `code`.
- El fallo de almacenamiento solo se reconoce por el texto de `detail`, porque el contrato no le asigna un código propio. Si MS4 cambiara ese texto, el error se clasificaría como `unavailable`.
- Una consulta sin evidencias no es un error: llega como `200 []` y el servicio la entrega como lista vacía (ver [Lista vacía y evidencia no visible al cliente](#lista-vacía-y-evidencia-no-visible-al-cliente)).

Fixtures de los errores, en `src/mocks/payloads/evidence-error.payload.ts`:

| Fixture | Código | Origen |
|---|---|---|
| `evidenceForbiddenPayload` | 403 | Ejemplo `rol_insuficiente`, declarado solo en la subida |
| `evidenceNotFoundPayloads` | 404 | Ejemplos `orden_no_encontrada` y `evidencia_no_encontrada` |
| `evidenceInternalErrorPayloads` | 500 | Ejemplos `error_interno` y `error_microservicio`, con el formato de la Gateway |
| `evidenceServiceUnavailablePayloads` y `evidenceUploadUnavailablePayloads` | 503 | Ver [Respuesta 503 en la app](#respuesta-503-en-la-app) |

- En los ejemplos 500, el contrato usa la ruta `/api/vehiculos` y el `request_id` `abc-123`; en la fixture, `ruta` se ajustó a `/api/evidencias` y `request_id` se reemplazó por un UUID ficticio.
- El contrato declara que un 500 también puede llegar con el formato `ErrorDetalle`, pero no publica un ejemplo de ese caso. La prueba usa un cuerpo sintético para comprobar que se clasifica como `internal`.

Ningún error ni respuesta inesperada se convierte en una lista vacía:

- Los errores 403, 404, 500 y 503 llegan como `EvidenceServiceError`, con su clasificación.
- Un 403 en una consulta, que el contrato no declara, se clasifica igualmente como `permission`.
- Un 500 sin cuerpo JSON se clasifica como `internal`, y el mensaje no muestra el cuerpo recibido.
- Un 200 cuyo cuerpo no es una lista de evidencias válida (`null`, un objeto, texto o una evidencia incompleta) llega como `EvidenceServiceError` con `code` `EVIDENCE_INVALID_RESPONSE` y el mensaje "La respuesta del servicio de evidencias no es válida.".
- En todos estos casos, la lista de evidencias de la orden muestra el error y nunca "Sin evidencias".
- La prueba `__tests__/evidence-http-errors.test.tsx` comprueba los cuerpos de error, la clasificación y estos casos en `evidenceService` y en la lista de evidencias de la orden (`OrderEvidenceList`).

## Paginación del listado

El contrato publica dos parámetros opcionales para `GET /api/evidencias`, y el listado viene ordenado por fecha de creación ascendente:

| Parámetro | Por defecto | Rango |
|---|---|---|
| `limite` | 50 | 1 a 100 |
| `desde` | 0 | 0 o más |

- Con respuestas reales, `limite=1` devolvió 1 de las 3 evidencias de la orden, y `limite=0`, `limite=100000` y `desde=-1` respondieron 422.
- `listEvidence`, en `src/services/evidence.service.ts`, pide el listado por páginas de 50. La primera solicitud lleva solo `orden_id`, de modo que el servidor aplica `limite` 50 y `desde` 0. Mientras una página llegue completa, pide la siguiente con `desde` y `limite` (`desde=50&limite=50`, `desde=100&limite=50`, etc.), hasta recibir una página incompleta. Así, una orden con más de 50 evidencias no queda limitada a la primera página.
- Si una evidencia aparece repetida, en la misma página o en una anterior, las páginas no son coherentes entre sí: el servidor pudo no avanzar de página o, con evidencias de igual fecha de creación, cambiar su orden entre solicitudes. La respuesta se rechaza como inválida (`EVIDENCE_INVALID_RESPONSE`) en vez de seguir pidiendo páginas. Un error en cualquier página se informa como error de la consulta, sin entregar una lista parcial.
- `findUploadedEvidence` usa ese listado para comprobar si una subida incierta ya quedó guardada antes de reenviarla, así que encuentra la evidencia aunque quede después de la primera página.
- `getEvidencesByOrder`, de `RealEvidenceAdapter`, sigue enviando solo `orden_id`, por lo que entrega como máximo la primera página. Ninguna pantalla lo usa: la lista de evidencias de la orden usa `listEvidence`.
- Las órdenes del entorno de pruebas tienen como máximo 3 evidencias, así que la paginación se comprueba con listas ficticias en `__tests__/evidence-list-pagination.test.ts`.

## Nombres de los esquemas

El contrato vigente de la Gateway usa nombres distintos de los del contrato de MS4 consultado antes, que son los que citan los comentarios del código. Los campos son los mismos:

| Contrato vigente de la Gateway | Nombre citado en el código |
|---|---|
| `EvidenciaRespuesta` | `EvidenciaLeida` |
| `UrlDescargaRespuesta` | `UrlDescarga` |


## Estado de la integración en Victor

Los resultados de consultas anteriores se conservan como evidencia
histórica. La paginación, los permisos y los errores HTTP deben
revalidarse sobre el código unificado antes de acreditar su
funcionamiento en el despliegue actual.
