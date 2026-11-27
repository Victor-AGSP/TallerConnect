**07-precios-y-notificaciones.md**

**Precio de catálogo**

No se encontró precio de catálogo en el modelo activo de repuestos, sus migraciones, DTO o endpoints.

| Ubicación | Resultado |
|---|---|
| MS3, entidad `Repuesto` | Nombre, proveedor, stock y umbral; sin precio |
| MS3, contratos de catálogo | Sin campo de precio |
| MS3, persistencia | Precio en `ItemPresupuesto.precio_unitario` |
| MS4 | Evidencias multimedia; sin catálogo de repuestos |
| MS1/MS2 | Sin precio de catálogo identificado |
| Endpoint público de repuestos | No entrega precio |
| Endpoint interno específico de precios | No identificado |
| Implementación alternativa `presupuestos-service` | Su entidad de repuesto tampoco declara precio; además no participa en el build examinado |

Evidencia: `backend/services/ms3_presupuestos/models/proveedor.py:93`, `schemas/catalogo.py:66`, `models/presupuesto.py:219`.

El presupuesto permite inicialmente precio cero y exige completar precios positivos antes de enviar (`P3:291`). El precio pertenece al ítem/versionado, no a una tarifa de catálogo.

Consecuencia: el frontend debe seguir solicitando precio manual. Los precios de mocks o de presupuestos anteriores no deben presentarse como catálogo vigente.

**Notificaciones activas**

La bandeja pertenece a MS1; el gateway dirige `/api/notificaciones` a ese servicio.

| Operación | Contrato implementado |
|---|---|
| Consultar | `GET /api/notificaciones` |
| Parámetros | `limite`, defecto 50, máximo 100; `offset`, defecto 0; `solo_no_leidas`, defecto false |
| Respuesta | 200, array de notificaciones propias |
| Totales | `X-Notificaciones-Total`, condicionado por filtro; `X-Notificaciones-No-Leidas`, total no leído |
| Orden | `creado_en DESC, notificacion_id DESC` |
| Marcar una | `PATCH /api/notificaciones/{id}/leer`, sin cuerpo, **204 sin contenido** |
| Marcar todas | `PATCH /api/notificaciones/leer-todas`, sin cuerpo, **204 sin contenido** |
| Permisos | Identidad autenticada; destinatario propio |
| ID ajeno/inexistente al marcar | 404 |
| Repetición | Conserva el primer marcado y su fecha |
| Desmarcar/eliminar | No identificado en estas operaciones |

Esquema real:

| Campo | Tipo | Nulabilidad |
|---|---|---|
| `notificacion_id` | integer | No |
| `tipo` | string | No |
| `orden_id`, `vehiculo_id` | integer | Sí |
| `titulo`, `mensaje` | string | No |
| `ocurrido_en`, `creado_en` | date-time | No |
| `leida` | boolean | No |
| `leida_en` | date-time | Sí |
| `solicitud_id`, `presupuesto_id`, `repuesto_id` | integer | Sí; valor predeterminado null |

Evidencia: [router MS1](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/backend/services/ms1_auth/routers/notificaciones.py:113>) y `schemas/notificacion.py:95`.

No existen en esa respuesta campos contractuales `categoria`, `prioridad` o `rol_destino`.

**Contraste móvil**

| Incompatibilidad | Evidencia móvil | Resultado |
|---|---|---|
| Mapear cuerpo después de 204 | `notifications.service.ts:300–303` | Error de validación después de una escritura que pudo completarse |
| Esperar `actualizadas` | `notifications.service.ts:318–323` | Devuelve cero ante éxito 204; ese contador no está contratado |
| Enviar aliases de query sin adaptación | `notifications.service.ts:243` | `unreadOnly`, `limit`, `skip`, `role` no corresponden a los parámetros implementados |
| Ignorar `tipo` | `notification.mapper.ts:82` | Las categorías terminan por defecto en `system` |
| Ignorar `solicitud_id` | DTO/esquema/mapeador | Se pierde contexto de nuevas atenciones |
| Contar solo elementos cargados | `notifications.service.ts:273` | Conteo incompleto, limitado por la página |
| Filtrar localmente después de paginar servidor | :255 | Puede omitir avisos relevantes de otras páginas |

Los parámetros desconocidos no se declaran como filtros en el handler. No hay base para afirmar que necesariamente producirán 422; lo comprobado es que no implementan el filtro solicitado.

**Revalidación**

AUD-04: **defecto de integración confirmado estáticamente**, pendiente de prueba real.

AUD-14: **abierto**, con adaptación de query y paginación pendiente.

Debe retirarse la afirmación previa «esquema 200 no publicado»: el JSON conservado sí contiene `NotificacionRespuesta`, y coincide con el contrato backend examinado.
