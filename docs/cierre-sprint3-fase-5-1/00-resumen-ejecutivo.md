# Cierre focalizado Sprint 3 — Fase 5.1

**Las cuatro tareas autorizadas quedan COMPLETADAS en la rama aislada. Cumplimiento técnico provisional:92/112 (82,14 %), antes 88/112 (78,57 %).** Jira y main publicado no cambian. Se preservan los otros 108 veredictos de la auditoría; quedan 20 tareas para fases posteriores.

Rama:`fix/sprint3-cierre-pendientes-fase-5-1`. Worktree:`/tmp/tallerconnect-fase-5-1-20261128`. Fetch confirmó origin/main sin avances respecto a `e8c089d18657fd2cb90294cb919234ba59309bb0`; esta es la base inicial. Código final validado:`04921b1f66dc0dd657306a7589a4c924ff4897e8`. El commit documental posterior recoge estas verificaciones; obtener SHA de entrega con `git rev-parse HEAD`.

## Cambios y commits independientes

|Ticket|Corrección mínima|Antes|Después focal|Commit|
|---|---|---|---|---|
|SCRUM-151|Sanitizador reutilizable por lista permitida en retry/401/componente/logout; causa interna no enumerable y JSON público seguro; generación de sesión preservada.|5 FAIL/5 PASS; queries retry/401 y error crudo reproducidos|9 suites 137 PASS|`5110f70689179cde2241ab4610b24abf26935fd1`|
|SCRUM-196|Catálogo existente consumido por pantallas equivalentes y mensajes por rol; errores, permisos, búsqueda y carga siguen diferenciados.|6 FAIL/1 PASS en catálogo consumido por pantallas|10 suites 197 PASS|`ec3832b504f71d8dd99d2e37cc76bcb5d9ed5613`|
|SCRUM-129|Enum/tipo y schema distribuidor únicos, DTO equivalentes como alias; proyecciones UI delegan en mappers canónicos sin fusionar conceptos distintos.|2 FAIL/4 PASS: proyecciones no delegaban|12 suites 239 PASS|`e2e19e47710bcf89cfec9137d61a45ab7f2a265e`|
|SCRUM-131|Catálogo y matriz reconciliados:61 operaciones, paginación/conteos/204/identidad de notificaciones; diferencias resueltas separadas de D-4/B-01…B-11 y QA real pendiente.|17 omisiones+2 rutas obsoletas en catálogo|61/61 documentadas;6 suites 78 PASS|`04921b1f66dc0dd657306a7589a4c924ff4897e8`|

## Validación global

Jest bruto 144 suites/2065 PASS; vigentes 142/2033; archivadas 2/32;25 cuerpos duplicados demostrados. Regresión 89/1412 PASS. Focal final 9/101 PASS. TypeScript 0 errores; ESLint 0 errores/46 avisos; ExpoDoctor 20/20 tras reintento fuera de sandbox. Exportaciones web y Android satisfactorias; Android es bundle, no APK. Detalle y comandos:[05-validacion-final.md](05-validacion-final.md).

El escaneo adicional Android pasa con una ocurrencia conocida de Metro; el escaneo estricto web falla por dos literales localhost de tooling preexistente, con contextos conservados. No se oculta ni se corrige SCRUM-203, excluida. No se acredita una instalación nueva npm ci: se reutilizaron dependencias existentes, sin modificar lockfile ni versiones. Se conservan tanto fallos previos deliberados como el primer intento fallido de Doctor.

## Archivos y evidencias

- 151:diagnostics.ts,interceptors.ts,retry.ts,trace.ts,service-error.ts, VehicleDetailScreen y suite nueva de secretos sintéticos.
- 196:17 consumidores efectivos del catálogo existente y nueva suite de rutas/roles; sin rediseño.
- 129: DTO part/provider/parts, schemas part/provider/distributor, constante distribuidor, mapper de proyección y suite de centralización.
- 131: catálogo y matriz de endpoints, extractor estático/verificador y resultados. Sin cambio funcional.

Documentos individuales:[151](SCRUM-151.md),[196](SCRUM-196.md),[129](SCRUM-129.md),[131](SCRUM-131.md). La lista exacta de archivos por commit se obtiene con `git show --stat <SHA>`;[archivos-modificados.txt](evidencias/archivos-modificados.txt) lista el diff de las cuatro correcciones. Registros originales bajo [evidencias/](evidencias/).

## Pendientes e integridad

[06-matriz-actualizada.md](06-matriz-actualizada.md) contiene la matriz 112 y las 20 tareas restantes.143 requiere APK;19 requieren evidencias, QA, excepción 203 o acuerdos según sus títulos. No se modifica su clasificación. D-4, B-01…B-11, vulnerabilidades, Android físico, consultas autenticadas y publicación permanecen fuera de esta fase.

Backend 1027/1027 hashes,0 faltantes/adicionales/modificaciones, permisos de solo lectura intactos. Referencias main/Develop/remotas y worktrees originales preservados; git fsck: exit 0. Sin cambios .env,app.json, dependencias, Jest, microservicios, Gateway, BD, Kubero ni Jira. **Sin push ni merge.** No se envían comentarios ni mensajes al equipo.

## Comentarios listos para Jira (no enviados)

**SCRUM-151**: «Sanitizador reutilizable por lista permitida en retry/401/componente/logout; causa interna no enumerable y JSON público seguro; generación de sesión preservada. Pruebas antes/después y validación global satisfactorias; ver docs/cierre-sprint3-fase-5-1/SCRUM-151.md y 05-validacion-final.md. Commit:5110f70689179cde2241ab4610b24abf26935fd1. Entorno local; sin validación autenticada/Android físico.»

**SCRUM-196**: «Catálogo existente consumido por pantallas equivalentes y mensajes por rol; errores, permisos, búsqueda y carga siguen diferenciados. Pruebas antes/después y validación global satisfactorias; ver docs/cierre-sprint3-fase-5-1/SCRUM-196.md y 05-validacion-final.md. Commit:ec3832b504f71d8dd99d2e37cc76bcb5d9ed5613. Entorno local; sin validación autenticada/Android físico.»

**SCRUM-129**: «Enum/tipo y schema distribuidor únicos, DTO equivalentes como alias; proyecciones UI delegan en mappers canónicos sin fusionar conceptos distintos. Pruebas antes/después y validación global satisfactorias; ver docs/cierre-sprint3-fase-5-1/SCRUM-129.md y 05-validacion-final.md. Commit:e2e19e47710bcf89cfec9137d61a45ab7f2a265e. Entorno local; sin validación autenticada/Android físico.»

**SCRUM-131**: «Catálogo y matriz reconciliados:61 operaciones, paginación/conteos/204/identidad de notificaciones; diferencias resueltas separadas de D-4/B-01…B-11 y QA real pendiente. Pruebas antes/después y validación global satisfactorias; ver docs/cierre-sprint3-fase-5-1/SCRUM-131.md y 05-validacion-final.md. Commit:04921b1f66dc0dd657306a7589a4c924ff4897e8. Entorno local; sin validación autenticada/Android físico.»
