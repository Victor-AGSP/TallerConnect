# 08 — Consolidación de evidencias por rol (SCRUM-156)

Entorno común: Gateway `https://api-tallerconnect.inf.uct.cl/api` (backend SHA 9e4df54, Kubero `sha-9e4df54`), cuentas QA autorizadas, 28-11-2026. SHA de la app: `origin/main` 5a64b61 para la observación Android del usuario; rama `fix/sprint3-qa-navegacion-fase-5-3` para todo lo automatizado.

## Categorías (no se mezclan)

| Código | Categoría | Qué acredita | Qué no acredita |
|---|---|---|---|
| MI | Manual informada | Lo que el usuario declara haber visto en su Android (Expo Go, 15:28–15:31, mocks desactivados, entorno de integración) | No fue inspeccionada: las 12 capturas no están en este equipo; no se calcularon hashes |
| MV | Manual inspeccionada | — | Ninguna en esta fase |
| HTTP | HTTP real | Respuesta del backend institucional a las cuentas QA | Renderizado en la app |
| NAV | Navegador | Firefox real con viewport móvil, export web y fixtures loopback | Android, teclado nativo, SafeArea física, datos reales |
| AND | Android | — | Ninguna ejecución automatizada Android: `adb devices -l` sin dispositivos |
| SIM | Automatizada simulada | Jest sobre el árbol real de rutas con HTTP sustituido | Backend real, dispositivo |

## Cliente

| Prueba | Endpoint | Resultado | Categoría / evidencia | Limitaciones |
|---|---|---|---|---|
| Login y rol | `POST /auth/login`, `GET /auth/me` | PASS, `roles=["cliente"]` | HTTP AUTH-CLI-01/02 | — |
| Portal: 8 órdenes, 4 activas, 0 por aprobar, 7 vehículos | `/ordenes`, `/vehiculos` | PASS, coincide | MI + HTTP CLI-01/03 | Captura no inspeccionada |
| Detalle ABCD12 | `/vehiculos` | PASS (Toyota Yaris 2015, 80000 km) | MI + HTTP CLI-01 | — |
| Orden 1 en reparación | `/ordenes/1` | PASS | MI + HTTP CLI-04 | — |
| Orden ajena | `/ordenes/8` | 404 | HTTP CLI-05 | Una solicitud |
| Rutas de otros roles | `/vehiculos/asignados`, `/repuestos`, `/auth/usuarios` | 403 | HTTP CLI-02/06/07 | — |
| Presupuesto aprobado orden 1 | `/presupuestos?orden_id=1`, `/presupuestos/1` | PASS, $52.000, 1,5 × 18.000, aprobado 15-11-2026 | MI + HTTP PRE-CLI-01/02 | — |
| Evidencias visibles | `/evidencias?orden_id=1` | 2 visibles | MI + HTTP EVI-CLI-01 | — |
| Evidencia privada | `/evidencias/{uuid}`, `/descarga` | 404 | HTTP MS4-01/02 | — |
| Fotografía pública | `/evidencias/{uuid}/descarga` + objeto | 200 → 206 `image/png` | HTTP MS4-06; apertura en app: MI | Visualización no inspeccionada |
| Navegación Atrás | — | 54/54 y 20/20 | SIM + NAV | Falta Android (guía 13, paso 1) |

## Mecánico

| Prueba | Endpoint | Resultado | Categoría / evidencia | Limitaciones |
|---|---|---|---|---|
| Login y rol | `/auth/login`, `/auth/me` | PASS | HTTP AUTH-MEC-01/02 | — |
| 6 asignadas, 3 activas, 2 en reparación, 0 listas | `/ordenes` | PASS | MI + HTTP MEC-03 | — |
| Vehículos asignados | `/vehiculos/asignados` | 200, 6 | MI + HTTP MEC-01 | — |
| Listado general de vehículos | `/vehiculos` | 403 (contrato) | HTTP MEC-02 | — |
| Detalle orden 1 | `/ordenes/1` | PASS | MI + HTTP MEC-04 | — |
| Presupuesto orden 1 | `/presupuestos/1` | PASS lectura | HTTP PRE-MEC-02 | — |
| Inventario filtro aceite: stock 1, umbral 3 | `/repuestos`, `/inventario/stock/1`, `/inventario/alertas` | PASS | MI + HTTP MEC-05/06/07 | — |
| 3 evidencias orden 1 (diagnóstico interna) | `/evidencias?orden_id=1`, `/evidencias/{uuid}` | PASS | MI + HTTP EVI-MEC-01, MS4-03/07 | — |

## Administrador

| Prueba | Endpoint | Resultado | Categoría / evidencia | Limitaciones |
|---|---|---|---|---|
| Login y rol | `/auth/login`, `/auth/me` | PASS | HTTP AUTH-ADM-01/02 | — |
| 8 vehículos, 5 activas, 0 por aprobar, 2 sin mecánico | `/vehiculos`, `/ordenes` | PASS | MI + HTTP ADM-01/02 | «1 mecánico asignado» no contrastado |
| Presupuestos, repuestos, proveedores, inventario, movimientos, usuarios | ver `05` | PASS | HTTP ADM-03..08, PRE-ADM | — |
| Evidencias (incluida interna) y descarga | `/evidencias` | PASS | HTTP EVI-ADM-01, MS4-04/08 | Sin evidencias eliminadas en el dataset |

## Sesión (todos)

Ver `06-autenticacion-caducidad.md`: rechazo de token inválido, firma alterada, `exp` manipulado, sin credenciales, identidades aisladas, TTL 3600 s y caducidad natural.

## Veredicto SCRUM-156

Las evidencias de los tres roles quedan consolidadas en este documento y en `evidencias/qa-autenticado/` con categoría explícita. La tarea es de consolidación y puede cerrarse técnicamente. Las comprobaciones Android que siguen pendientes pertenecen a sus propios tickets (164, 165, 187, 194, 195, 226, 228) y no se presentan aquí como cumplidas.
