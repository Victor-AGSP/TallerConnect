# SCRUM-151 — Normalizar errores y ocultar secretos en logs

## Hallazgo y reproducción

Auditoría Fase 5.0 sobre e 8 c 089 d: retry/401 volcaban query; VehicleDetail y fallo de logout imprimían errores crudos con config/Authorization en originalError. Se repitieron las dos sondas del auditor usando el mismo marcador artificial, sin red: SCRUM-151-sonda-logs-antes.json y SCRUM-151-originalError-antes.json. Antes: redacción retry=false,401=false; cabecera artificial visible=true.

Se añadió src/__tests__/diagnostic-logging.test.tsx y se ejecutó contra la fuente sin corregir: **5 FAIL/5 PASS**, exit 1. Fallos: retry,401, error de manejador, serialización ServiceError y logging del componente. 403/5xx/red ya tenían trace seguro y se mantienen como conservación, no falsos contraejemplos.

## Corrección mínima

- diagnostics.ts centraliza whitelist de metadatos y destino sin query/fragmento/userinfo. No registra mensajes libres, headers, cookies, cuerpos ni objetos anidados. Tipos/códigos desconocidos se omiten o clasifican genéricamente.
- Retry conserva método/ruta/status/código/retryCount/maxRetries/delayMs. 401 conserva diagnóstico de transporte sin interpolar requestUrl crudo; error del manejador y VehicleDetail usan el mismo sanitizador.
- Trace reexporta safeHttpTarget para conservar compatibilidad.
- ServiceError conserva originalError por identidad para recuperación, pero no enumerable; toJSON produce metadatos públicos seguros. No se cambian mensaje funcional, status, clasificación o generación de sesión.

Archivos: src/services/api/diagnostics.ts, trace.ts, retry.ts, interceptors.ts; src/services/service-error.ts; src/components/vehicles/VehicleDetailScreen.tsx; src/__tests__/diagnostic-logging.test.tsx.

## Pruebas y resultados

Focal final: **9 suites/137 PASS,0 FAIL**, exit 0. Incluye diez casos nuevos: retry,401/403/500/503/red, headers/cookies/query/cuerpos/objetos anidados, fallo del manejador, ServiceError, componente y 401 tardío. Suites existentes auth-session/auth-phase 35 preservan expireSession/generación. Sondas después: redacción retry=true,401=true; cabecera en objeto impreso=false; originalError interno sigue siendo el mismo objeto.

TypeScript final exit 0. Primer intento detectó tipo de Set-Cookie de la fixture nueva (string en vez de string[]); se corrigió la fixture, sin cambiar aserciones. Lint exit 0,0 errores/46 avisos heredados. git diff --check pasó. Todos los comandos, resultados y sondas se conservan en evidencias/SCRUM-151-*; no se suprimieron avisos globalmente.

## Commit, límites y estado

Commit de implementación: `fix(SCRUM-151): sanitizar errores y evitar exposicion de secretos en logs`; resolver SHA con `git log -1 --format=%H -- src/services/api/diagnostics.ts`. El resumen final fija el SHA completo después de crearlo.

**Estado técnico final: COMPLETADA**, con cierre global satisfactorio registrado en05-validacion-final.md. Diagnóstico de lista permitida; se omiten campos desconocidos deliberadamente. originalError continúa disponible internamente y nunca debe pasarse crudo a nuevos sinks de diagnóstico. No se autenticaron cuentas ni se usaron secretos reales.

Comentario Jira: «Se centralizó sanitización de logs de retry/401 y errores de componente/logout. Se conserva diagnóstico y causa interna sin exponer query, cabeceras o cuerpos. Contraejemplos fallan antes (5) y pasan después; regresión de sesión preservada. Ver docs/cierre-sprint3-fase-5-1/SCRUM-151.md y evidencias. Commit: consultar resumen final». No se modificó Jira.

## Referencia definitiva Fase 5.1

Commit independiente: `5110f70689179cde2241ab4610b24abf26935fd1`. Validación global: [05-validacion-final.md](05-validacion-final.md). Sin cambios de Jira ni publicación.
