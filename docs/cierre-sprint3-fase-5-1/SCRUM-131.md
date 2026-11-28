# SCRUM-131 — Entregar catálogo final de endpoints y diferencias pendientes

## Hallazgo de auditoría y reproducción

El catálogo mantenía como pendientes rutas/métodos, paginación y respuestas 204 de notificaciones ya corregidas en el código. La matriz asociada citaba rutas retiradas, schemas inexistentes y una URL histórica como base vigente.

Se extrajeron llamadas del frontend mediante AST TypeScript:96 puntos concretos,61 operaciones únicas;13 puntos dinámicos son wrappers revisados. Las 61 coinciden por método/ruta con OpenAPI Gateway 3.1.0 del backend readonly 9 e 4 df 5428 d 171 be 4 b 5 c 1 ed 507 f 2620 ae 7438 e 461. No se importaron servicios Python ni se consultó el despliegue.

Verificador documental antes: exit 1,17 operaciones omitidas, dos obsoletas, campos/contexto de notificaciones ausentes. Después: exit 0,61/61 operaciones documentadas, sin omisiones ni rutas obsoletas. Esta prueba mide correspondencia documental, no permisos ni comportamiento de producción.

## Corrección aplicada

Reconciliados docs/catalogo-endpoints-gateway.md y docs/matriz-endpoint-dto-modelo.md. Se documentan paginación/conteos, PATCH individual/global sin cuerpo y respuesta 204→void, campos actuales, esquema/mapper efectivos, identidad del destinatario, generación de sesión, activación opcional y fallback derivado sin persistencia de bandeja. Se distinguen proyecciones intencionales y limitaciones de snapshot/validación runtime.

Se conservan como pendientes D-4 y B-01…B-11, el storage/QA autenticado de MS 4 y las incertidumbres de efectos entre servicios. Los registros históricos no se declaran mediciones actuales. La base activa es institucional; los documentos históricos no se borran. No se agrega funcionalidad ni se realizan escrituras o consultas autenticadas.

## Archivos y pruebas

- docs/catalogo-endpoints-gateway.md: inventario completo y clasificación de diferencias.
- docs/matriz-endpoint-dto-modelo.md: cadenas contractuales actuales y límites.
- evidencias/SCRUM-131-endpoints.json y .csv, llamadas AST y scripts de lectura/verificación.
- evidencias/SCRUM-131-antes* y despues*: contraejemplo documental y resultado posterior.
- Pruebas existentes de notificaciones, seguridad de sesión, entrada/ruta cliente y regresión de mappers: **6 suites/78 PASS,0 FAIL**, exit 0.
- TypeScript exit 0; ESLint exit 0,0 errores/46 advertencias previas. Revisión de diff sin cambios de código en este ticket.

Los comandos exactos, fecha, entorno y código de salida están en cada JSON/TXT de evidencia. Los extractores usan la ruta de este worktree y requieren TypeScript de las dependencias existentes; no hacen peticiones de red.

## Commit, limitaciones y estado

Commit: `docs(SCRUM-131): reconciliar catalogo final de endpoints y diferencias`; SHA fijado en resumen final.

**Estado técnico final: COMPLETADA**, con validación global satisfactoria registrada en 05. La tarea es documental: no requiere resolver los defectos externos ni acreditar consultas autenticadas. Estado explícito del catálogo: **SIN_VERIFICACION_AUTENTICADA**.

Comentario Jira: «Se reconciliaron catálogo y matriz con 61 operaciones del frontend y OpenAPI Gateway 3.1.0 del backend readonly. Se corrigieron 17 omisiones y dos operaciones obsoletas, y se documentaron paginación/conteos/204 e identidad de notificaciones. Verificación documental 61/61 y 78 pruebas locales satisfactorias; D-4/B-01…B-11 y QA autenticado siguen identificados. Commit y evidencias en cierre-sprint 3-fase-5-1». No se modificó Jira.

## Referencia definitiva Fase 5.1

Commit independiente: `04921b1f66dc0dd657306a7589a4c924ff4897e8`. Validación global: [05-validacion-final.md](05-validacion-final.md). Sin cambios de Jira ni publicación.
