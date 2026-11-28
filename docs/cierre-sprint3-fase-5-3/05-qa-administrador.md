# 05 — QA autenticado: Administrador (`administrador@pruebas.cl`)

Ejecución: `scripts/qa-autenticado.mjs` el 2026-11-28 a las 19:18 UTC (16:18 hora de Chile) contra `https://api-tallerconnect.inf.uct.cl/api`, desde la rama `fix/sprint3-qa-navegacion-fase-5-3` (código de aplicación idéntico a `origin/main` 5a64b61 en lo que concierne a servicios; el runner no usa el código de la app). Solo `POST /auth/login` (una vez por rol) y GET secuenciales con 400 ms de pausa. Resultados completos: `evidencias/qa-autenticado/qa-autenticado-resultados.{csv,json}` (58/58 PASS). Una primera ejecución del mismo día dio 8 FAIL atribuibles al runner (leía `id`/`estado` en lugar de `orden_id`/`estado_codigo` y esperaba `iat`, que MS1 no emite); se corrigió el runner, no los criterios, y se repitió.

Categoría de evidencia: **HTTP real** (no es evidencia Android ni de navegador).

## Resultados

| ID | Ticket | Rol | Método | Ruta | HTTP | ms | Esperado | Obtenido | Resultado |
|---|---|---|---|---|---|---|---|---|---|
| AUTH-ADM-01 | SCRUM-158 | administrador | POST | `/auth/login` | 200 | 741 | 200 con access_token y user | token emitido (no registrado) | PASS |
| AUTH-ADM-02 | SCRUM-158 | administrador | GET | `/auth/me` | 200 | 115 | email administrador@pruebas.cl, roles[0]=administrador, activo | roles=["administrador"]; is_active=true; email coincide=true | PASS |
| ADM-01 | SCRUM-158 | administrador | GET | `/vehiculos?limite=100&desde=0` | 200 | 110 | catálogo de vehículos | 8 vehículo(s); X-Total-Count=8 | PASS |
| ADM-02 | SCRUM-158 | administrador | GET | `/ordenes?limite=100&desde=0` | 200 | 111 | todas las órdenes | 9 orden(es); estados={"en_reparacion":2,"entregado":2,"cancelado":2,"esperando_diagnostico":1,"recibido":2}; sin mecánico (no cerradas)=2; no cerradas=5 | PASS |
| ADM-03 | SCRUM-158 | administrador | GET | `/ordenes/1` | 200 | 109 | detalle orden 1 | estado=en_reparacion | PASS |
| PRE-ADM-01 | SCRUM-158 | administrador | GET | `/presupuestos?orden_id=1` | 200 | 110 | presupuesto de la orden 1 | 1 presupuesto(s) para orden_id=1 | PASS |
| PRE-ADM-02 | SCRUM-158 | administrador | GET | `/presupuestos/1` | 200 | 112 | versión aprobada con ítems y total coherentes | presupuesto 1; estado_ultima_version=aprobada; vigente=1; versión=1 (aprobada); 2 ítem(s); total=52000.00; suma ítems=52000 | PASS |
| ADM-04 | SCRUM-158 | administrador | GET | `/repuestos?limite=100&desde=0` | 200 | 110 | repuestos | 1 repuesto(s); total=1 | PASS |
| ADM-05 | SCRUM-158 | administrador | GET | `/proveedores?limite=100&desde=0` | 200 | 110 | proveedores | 1 proveedor(es); total=1 | PASS |
| ADM-06 | SCRUM-158 | administrador | GET | `/inventario/alertas` | 200 | 111 | alertas de stock | umbral_general=3; alertas=1 | PASS |
| ADM-07 | SCRUM-158 | administrador | GET | `/inventario/movimientos?limite=5&desde=0` | 200 | 110 | movimientos (lectura) | total=9 | PASS |
| ADM-08 | SCRUM-158 | administrador | GET | `/auth/usuarios` | 200 | 111 | usuarios (panel) | 10 usuario(s); mecánicos=4 | PASS |
| EVI-ADM-01 | SCRUM-148 | administrador | GET | `/evidencias?orden_id=1` | 200 | 112 | no eliminadas de la orden 1 | 3 evidencia(s); X-Total-Count=3; orden correcta=true; UUID=true; alcance cliente=true | PASS |
| MS4-04 | SCRUM-148 | administrador | GET | `/evidencias/{uuid}` | 200 | 53 | 200: administrador ve evidencia interna | visible_cliente=false; estado=confirmada | PASS |
| MS4-08 | SCRUM-164 | administrador | GET | `/evidencias/{uuid}/descarga` | 200 | 111 | URL https firmada, host público, expira_en>0, Cache-Control no-store | host=ms4-tallerconnect.inf.uct.cl; https=true; firmada=true; expira_en=300s; cache-control=no-store | PASS |
| MS4-08-F | SCRUM-164 | administrador | GET | `GET https://ms4-tallerconnect.inf.uct.cl/{objeto-firmado}` | 206 | 107 | 200/206 imagen | content-type=image/png; tamaño=70 B; leídos=70 B; firma binaria imagen=true | PASS |
| SES-06-ADM | SCRUM-144 | administrador | — | `(claims JWT)` |  |  | exp declarado; TTL MS1 por defecto 3600 s | ttl≈ (sin iat; exp − hora local del login)=3600s; exp=2026-11-28T20:18:00.000Z | PASS |

## Contraste con la observación manual Android (informada)

| Dato | Captura informada | API real | Coincide |
|---|---|---|---|
| Vehículos registrados | 8 | 8 | Sí |
| Órdenes activas | 5 | 5 no cerradas de 9 | Sí |
| Pendientes de aprobación | 0 | 0 órdenes en `esperando_aprobacion_presupuesto` | Sí |
| Mecánicos | 1 asignado | 4 usuarios con rol mecánico en `/auth/usuarios` | No contrastado: el runner no registró cuántos mecánicos distintos tienen órdenes; la tarjeta no cuenta usuarios con rol. Pendiente de una consulta adicional si se requiere |
| Alertas sin mecánico | 2 | 2 órdenes no cerradas con `mecanico_actual_id = null` | Sí |

## Alcance verificado

Vehículos, órdenes, detalle de orden, presupuestos, repuestos, proveedores, alertas, movimientos (`limite=5`), usuarios y evidencias (incluida la interna, 200). Según el contrato MS4 el Administrador además ve evidencias eliminadas; en la orden 1 no hay eliminadas, de modo que esa diferencia no fue observable.
