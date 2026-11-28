# 07 — MS4: listado, permisos y descarga de evidencias (orden 1)

Fuente: `evidencias/qa-autenticado/qa-autenticado-resultados.csv` (IDs `EVI-*` y `MS4-*`), 2026-11-28 19:18 UTC. Contrato: `services/ms4_evidencias/routers/evidencias.py` del backend de solo lectura (SHA 9e4df54), funciones `listar`, `detalle` y `descarga`. Categoría: **HTTP real**. Los identificadores se registran abreviados (8 caracteres) y las URL firmadas nunca se escriben completas.

## Evidencias de la orden 1

| UUID (abreviado) | Contexto | Estado | `visible_cliente` |
|---|---|---|---|
| 7b5b5227… | diagnostico | confirmada | false |
| 5b70b8e4… | presupuesto | confirmada | true |
| 4f6dcb48… | reparacion | confirmada | true |

Coincide con la captura del Mecánico informada por el usuario.

## Resultados por capa

| Capa | Cliente | Mecánico | Administrador | Resultado |
|---|---|---|---|---|
| Listado `GET /evidencias?orden_id=1` | 200, 2 (solo visibles y confirmadas) | 200, 3 | 200, 3 | PASS: UUID válidos, `orden_id`=1 en todas, `X-Total-Count` coherente |
| Metadatos `GET /evidencias/{uuid}` interna | **404** | 200 (`visible_cliente=false`) | 200 | PASS: el Cliente no distingue una evidencia oculta de una inexistente |
| Metadatos de evidencia visible | 200 (`image/png`) | — | — | PASS |
| Enlace `GET /evidencias/{uuid}/descarga` | 200 visible; **404** interna | 200 interna | 200 visible | PASS: `https`, host `ms4-tallerconnect.inf.uct.cl` (público, no MinIO interno ni loopback), firma presente, `expira_en=300 s`, `Cache-Control: no-store` |
| Recuperación del archivo (Range 0–65535, sin seguir redirecciones, descartado en memoria) | 206, `image/png`, 70 B, firma PNG | 206, `image/png`, 70 B | 206, `image/png`, 70 B | PASS: el almacenamiento responde |
| Sin token | 401 | — | — | PASS |
| Separación visual en la app | Informada por el usuario (PASS manual, captura no disponible) + pruebas Jest existentes | — | — | Manual informada |
| Visualización efectiva de la fotografía en Android | Informada por el usuario (PASS manual) | — | — | Pendiente de captura inspeccionable |

Observación: las evidencias del dataset QA son imágenes PNG de 70 bytes (marcadores de prueba). La recuperación demuestra el camino MS4 → almacenamiento → cliente, no la calidad de una fotografía real.

## Estado del almacenamiento y SCRUM-147

El error histórico `/ms4/health/storage` HTTP 503 (28-10-2026, registrado en el sprint de evidencias) **ya no se reproduce**: el 28-11-2026 la generación de enlaces y la descarga funcionan para los tres roles. La corrección corresponde a la infraestructura/backend institucional, no al equipo móvil. No se encontró en el repositorio ni en esta sesión constancia del escalamiento (destinatario, fecha, respuesta), por lo que SCRUM-147 no se cierra con esta evidencia.

## SCRUM-226 — captura de error MS4 en Android

El error ya no ocurre y no se provocó ninguna caída. La captura debe obtenerse en Android con un escenario **simulado** explícito (servidor de fixtures local que responde 503 en `/api/evidencias`), según el paso 6 de `13-guia-manual-exacta-android.md`, y etiquetarse como simulada.

## Conclusión

- SCRUM-206 y SCRUM-148: verificados con cuentas autorizadas (respuesta, estructura y permisos permitidos/denegados por rol).
- SCRUM-164: consulta y descarga reales verificadas después de la corrección del almacenamiento; la **visualización en la app** cuenta solo con observación manual informada. Queda pendiente hasta disponer de una captura inspeccionable.
- No se afirma que todos los problemas de MS4 estén resueltos: no se probó la subida (prohibida en esta fase) ni evidencias eliminadas.
