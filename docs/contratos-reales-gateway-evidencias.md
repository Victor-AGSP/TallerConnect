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
- El contrato declara `contexto`, `tipo_archivo` y `estado` como texto, sin publicar sus valores posibles. `evidenceResponseDtoSchema` los acepta como texto no vacío. Los valores de `contexto` observados están entre los cuatro que admite la subida (`diagnostico`, `presupuesto`, `reparacion` y `resultado_final`).
- `creada_en` llega con microsegundos (`2026-03-01T10:00:00.000000Z`), formato que acepta el esquema de la app.
- Las evidencias comprobadas de los tres roles coinciden con el contrato y con `EvidenceResponseDto`: cada una trae los once campos y ninguno adicional.
- La Gateway llama al esquema `EvidenciaRespuesta`. El comentario de `EvidenceResponseDto` cita `EvidenciaLeida`, el nombre que usaba el contrato de MS4 consultado antes; los campos son los mismos.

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