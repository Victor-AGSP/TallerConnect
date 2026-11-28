# 03 — QA autenticado: Cliente (`cliente@pruebas.cl`)

Ejecución: `scripts/qa-autenticado.mjs` el 2026-11-28 a las 19:18 UTC (16:18 hora de Chile) contra `https://api-tallerconnect.inf.uct.cl/api`, desde la rama `fix/sprint3-qa-navegacion-fase-5-3` (código de aplicación idéntico a `origin/main` 5a64b61 en lo que concierne a servicios; el runner no usa el código de la app). Solo `POST /auth/login` (una vez por rol) y GET secuenciales con 400 ms de pausa. Resultados completos: `evidencias/qa-autenticado/qa-autenticado-resultados.{csv,json}` (58/58 PASS). Una primera ejecución del mismo día dio 8 FAIL atribuibles al runner (leía `id`/`estado` en lugar de `orden_id`/`estado_codigo` y esperaba `iat`, que MS1 no emite); se corrigió el runner, no los criterios, y se repitió.

Categoría de evidencia: **HTTP real** (no es evidencia Android ni de navegador).

## Resultados

| ID | Ticket | Rol | Método | Ruta | HTTP | ms | Esperado | Obtenido | Resultado |
|---|---|---|---|---|---|---|---|---|---|
| AUTH-CLI-01 | SCRUM-158 | cliente | POST | `/auth/login` | 200 | 651 | 200 con access_token y user | token emitido (no registrado) | PASS |
| AUTH-CLI-02 | SCRUM-158 | cliente | GET | `/auth/me` | 200 | 94 | email cliente@pruebas.cl, roles[0]=cliente, activo | roles=["cliente"]; is_active=true; email coincide=true | PASS |
| CLI-01 | SCRUM-158 | cliente | GET | `/vehiculos?limite=100&desde=0` | 200 | 111 | vehículos propios, incluye ABCD12 | 7 vehículo(s); ABCD12={"patente":"ABCD12","marca":"Toyota","modelo":"Yaris","anio":2015,"kilometraje":80000} | PASS |
| CLI-02 | SCRUM-158 | cliente | GET | `/vehiculos/asignados?limite=1&desde=0` | 403 | 111 | 403: ruta exclusiva de Mecánico | HTTP 403 | PASS |
| CLI-03 | SCRUM-158 | cliente | GET | `/ordenes?limite=100&desde=0` | 200 | 111 | órdenes propias, incluye la 1 | 8 orden(es); estados={"en_reparacion":2,"entregado":2,"cancelado":2,"esperando_diagnostico":1,"recibido":1} | PASS |
| CLI-04 | SCRUM-158 | cliente | GET | `/ordenes/1` | 200 | 62 | detalle orden 1 | estado=en_reparacion | PASS |
| CLI-05 | SCRUM-158 | cliente | GET | `/ordenes/8` | 404 | 160 | 404/403 orden ajena | HTTP 404 | PASS |
| CLI-06 | SCRUM-158 | cliente | GET | `/repuestos?limite=1&desde=0` | 403 | 106 | 403: inventario reservado al personal | HTTP 403 | PASS |
| CLI-07 | SCRUM-158 | cliente | GET | `/auth/usuarios` | 403 | 115 | 403: usuarios solo Administrador | HTTP 403 | PASS |
| PRE-CLI-01 | SCRUM-221 | cliente | GET | `/presupuestos?orden_id=1` | 200 | 213 | presupuesto de la orden 1 | 1 presupuesto(s) para orden_id=1 | PASS |
| PRE-CLI-02 | SCRUM-221 | cliente | GET | `/presupuestos/1` | 200 | 215 | versión aprobada con ítems y total coherentes | presupuesto 1; estado_ultima_version=aprobada; vigente=1; versión=1 (aprobada); 2 ítem(s); total=52000.00; suma ítems=52000 | PASS |
| EVI-CLI-01 | SCRUM-206 | cliente | GET | `/evidencias?orden_id=1` | 200 | 108 | solo visibles, confirmadas, orden 1 | 2 evidencia(s); X-Total-Count=2; orden correcta=true; UUID=true; alcance cliente=true | PASS |
| MS4-01 | SCRUM-148 | cliente | GET | `/evidencias/{uuid}` | 404 | 114 | 404: evidencia no visible para Cliente | HTTP 404 | PASS |
| MS4-02 | SCRUM-148 | cliente | GET | `/evidencias/{uuid}/descarga` | 404 | 115 | 404: descarga de evidencia privada denegada | HTTP 404 | PASS |
| MS4-05 | SCRUM-148 | cliente | GET | `/evidencias/{uuid}` | 200 | 170 | 200: evidencia visible | contexto=presupuesto; content_type=image/png; tamaño=70 | PASS |
| MS4-06 | SCRUM-164 | cliente | GET | `/evidencias/{uuid}/descarga` | 200 | 110 | URL https firmada, host público, expira_en>0, Cache-Control no-store | host=ms4-tallerconnect.inf.uct.cl; https=true; firmada=true; expira_en=300s; cache-control=no-store | PASS |
| MS4-06-F | SCRUM-164 | cliente | GET | `GET https://ms4-tallerconnect.inf.uct.cl/{objeto-firmado}` | 206 | 305 | 200/206 imagen | content-type=image/png; tamaño=70 B; leídos=70 B; firma binaria imagen=true | PASS |
| SES-02 | SCRUM-144 | cliente | GET | `/ordenes?limite=1&desde=0` | 401 | 111 | 401 firma alterada | HTTP 401 | PASS |
| SES-03 | SCRUM-144 | cliente | GET | `/auth/me` | 401 | 44 | 401 exp pasado simulado (firma inválida) | HTTP 401 | PASS |
| SES-06-CLI | SCRUM-144 | cliente | — | `(claims JWT)` |  |  | exp declarado; TTL MS1 por defecto 3600 s | ttl≈ (sin iat; exp − hora local del login)=3600s; exp=2026-11-28T20:18:01.000Z | PASS |

## Contraste con la observación manual Android (15:28–15:31, informada por el usuario)

| Dato | Captura informada | API real 16:18 | Coincide |
|---|---|---|---|
| Órdenes registradas | 8 | 8 (`/ordenes`) | Sí |
| Órdenes activas | 4 | 4 no cerradas (2 en reparación, 1 esperando diagnóstico, 1 recibida) | Sí |
| Presupuestos por aprobar | 0 | 0 (único presupuesto de la orden 1: aprobado) | Sí |
| Vehículos | 7 | 7 | Sí |
| ABCD12 | Toyota Yaris 2015, 80.000 km | Toyota Yaris 2015, 80000 km | Sí |
| Orden 1 | En reparación | `estado_codigo` 5 = en_reparacion | Sí |
| Presupuesto orden 1 | Aprobado, $52.000 (25.000 + 27.000), cantidad 1,5, aprobado 15-11-2026 | Ver `06`/SCRUM-221: versión 1 aprobada, total 52000.00, ítems 1.00×25000 y 1.50×18000, decisión `aprobado` 2026-11-15T04:55:32Z (= 15-11-2026 01:55 Chile) | Sí |
| Evidencias orden 1 | Pública visible, privada excluida | 2 visibles (presupuesto, reparación); la de diagnóstico responde 404 al Cliente | Sí |

Las capturas no están disponibles en este equipo: la columna «Captura informada» es **evidencia manual informada**, no inspeccionada.

## Permisos denegados verificados

- `/vehiculos/asignados` → 403 (exclusiva de Mecánico).
- `/repuestos` → 403 y `/auth/usuarios` → 403.
- `/ordenes/8` (orden existente que el Administrador ve y el Cliente no) → 404 sin revelar existencia. Una sola solicitud, sobre un identificador conocido del dataset QA.

## Datos nulos (SCRUM-187)

Los 7 vehículos reales del Cliente no tienen ningún campo `null`: el dataset real no permite observar el tratamiento de nulos. El tratamiento está cubierto por pruebas simuladas (`vehicleResponsePayloads.sinKilometraje/sinAnio`); la verificación Android sigue pendiente (guía 13).
