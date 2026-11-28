# 04 — QA autenticado: Mecánico (`mecanico@pruebas.cl`)

Ejecución: `scripts/qa-autenticado.mjs` el 2026-11-28 a las 19:18 UTC (16:18 hora de Chile) contra `https://api-tallerconnect.inf.uct.cl/api`, desde la rama `fix/sprint3-qa-navegacion-fase-5-3` (código de aplicación idéntico a `origin/main` 5a64b61 en lo que concierne a servicios; el runner no usa el código de la app). Solo `POST /auth/login` (una vez por rol) y GET secuenciales con 400 ms de pausa. Resultados completos: `evidencias/qa-autenticado/qa-autenticado-resultados.{csv,json}` (58/58 PASS). Una primera ejecución del mismo día dio 8 FAIL atribuibles al runner (leía `id`/`estado` en lugar de `orden_id`/`estado_codigo` y esperaba `iat`, que MS1 no emite); se corrigió el runner, no los criterios, y se repitió.

Categoría de evidencia: **HTTP real** (no es evidencia Android ni de navegador).

## Resultados

| ID | Ticket | Rol | Método | Ruta | HTTP | ms | Esperado | Obtenido | Resultado |
|---|---|---|---|---|---|---|---|---|---|
| AUTH-MEC-01 | SCRUM-158 | mecanico | POST | `/auth/login` | 200 | 1063 | 200 con access_token y user | token emitido (no registrado) | PASS |
| AUTH-MEC-02 | SCRUM-158 | mecanico | GET | `/auth/me` | 200 | 66 | email mecanico@pruebas.cl, roles[0]=mecanico, activo | roles=["mecanico"]; is_active=true; email coincide=true | PASS |
| MEC-01 | SCRUM-158 | mecanico | GET | `/vehiculos/asignados?limite=100&desde=0` | 200 | 102 | vehículos asignados (array) | 6 vehículo(s); X-Total-Count=6 | PASS |
| MEC-02 | SCRUM-158 | mecanico | GET | `/vehiculos?limite=1&desde=0` | 403 | 119 | 403: listado general reservado a Cliente/Administrador | HTTP 403 | PASS |
| MEC-03 | SCRUM-158 | mecanico | GET | `/ordenes?limite=100&desde=0` | 200 | 209 | órdenes asignadas, incluye la 1 | 6 orden(es); estados={"en_reparacion":2,"entregado":2,"cancelado":1,"esperando_diagnostico":1} | PASS |
| MEC-04 | SCRUM-158 | mecanico | GET | `/ordenes/1` | 200 | 111 | detalle orden 1 | estado=en_reparacion; vehiculo_id=1; mecanico_asignado=true | PASS |
| PRE-MEC-01 | SCRUM-158 | mecanico | GET | `/presupuestos?orden_id=1` | 200 | 110 | presupuesto de la orden 1 | 1 presupuesto(s) para orden_id=1 | PASS |
| PRE-MEC-02 | SCRUM-158 | mecanico | GET | `/presupuestos/1` | 200 | 111 | versión aprobada con ítems y total coherentes | presupuesto 1; estado_ultima_version=aprobada; vigente=1; versión=1 (aprobada); 2 ítem(s); total=52000.00; suma ítems=52000 | PASS |
| EVI-MEC-01 | SCRUM-148 | mecanico | GET | `/evidencias?orden_id=1` | 200 | 90 | no eliminadas de la orden 1 | 3 evidencia(s); X-Total-Count=3; orden correcta=true; UUID=true; alcance cliente=true | PASS |
| MEC-05 | SCRUM-158 | mecanico | GET | `/repuestos?limite=100&desde=0` | 200 | 55 | repuestos (lectura personal) | 1 repuesto(s); total=1; filtro aceite=Filtro de aceite Toyota | PASS |
| MEC-06 | SCRUM-158 | mecanico | GET | `/inventario/stock/1` | 200 | 81 | stock del filtro de aceite | stock={"stock":1,"bajo_umbral":true} | PASS |
| MEC-07 | SCRUM-158 | mecanico | GET | `/inventario/alertas` | 200 | 114 | alertas de stock | umbral_general=3; alertas=1 | PASS |
| MEC-08 | SCRUM-158 | mecanico | GET | `/proveedores?limite=10&desde=0` | 200 | 108 | proveedores (lectura personal) | 1 proveedor(es) | PASS |
| MS4-03 | SCRUM-148 | mecanico | GET | `/evidencias/{uuid}` | 200 | 208 | 200: personal ve evidencia interna | visible_cliente=false; estado=confirmada | PASS |
| MS4-07 | SCRUM-164 | mecanico | GET | `/evidencias/{uuid}/descarga` | 200 | 122 | URL https firmada, host público, expira_en>0, Cache-Control no-store | host=ms4-tallerconnect.inf.uct.cl; https=true; firmada=true; expira_en=300s; cache-control=no-store | PASS |
| MS4-07-F | SCRUM-164 | mecanico | GET | `GET https://ms4-tallerconnect.inf.uct.cl/{objeto-firmado}` | 206 | 111 | 200/206 imagen | content-type=image/png; tamaño=70 B; leídos=70 B; firma binaria imagen=true | PASS |
| SES-06-MEC | SCRUM-144 | mecanico | — | `(claims JWT)` |  |  | exp declarado; TTL MS1 por defecto 3600 s | ttl≈ (sin iat; exp − hora local del login)=3601s; exp=2026-11-28T20:17:59.000Z | PASS |

## Contraste con la observación manual Android (informada)

| Dato | Captura informada | API real | Coincide |
|---|---|---|---|
| Órdenes asignadas | 6 | 6 | Sí |
| Activas | 3 | 3 no cerradas (2 en reparación, 1 esperando diagnóstico) | Sí |
| En reparación | 2 | 2 | Sí |
| Listas para entrega | 0 | 0 | Sí |
| Vehículos asignados | listado | 6 (`/vehiculos/asignados`) | — |
| Inventario filtro de aceite Toyota | stock 1, umbral general 3 | `stock`=1, `bajo_umbral`=true, `umbral_general`=3, 1 alerta | Sí |
| Evidencias orden 1 | 3: diagnóstico (no visible Cliente), presupuesto y reparación (visibles) | 3 confirmadas: diagnóstico `visible_cliente=false`, presupuesto y reparación `true` | Sí |

## Permisos

- `/vehiculos` (listado general) → 403: el contrato MS2 lo reserva a Cliente/Administrador; la app del Mecánico usa `/vehiculos/asignados`.
- Lectura de `/repuestos`, `/proveedores`, `/inventario/stock/{id}` y `/inventario/alertas` → 200 (lectura del personal según MS3).
- Detalle y descarga de la evidencia interna de diagnóstico → 200 (personal ve no eliminadas).
