# Auditoría independiente de TallerConnect — Fase 3

Fecha: 2026-11-27. Revisión de `3704c78..d986634`, rama `Victor`. Auditor: Codex. No se implementaron correcciones.

**QA: GO CON CONDICIONES para validación dirigida en un entorno QA aislado. Producción: NO GO.** La aprobación para QA no afirma que el producto esté correcto ni habilita escrituras en el gateway real durante esta auditoría. Las condiciones previas y los criterios de salida están en [10-readiness-release.md](10-readiness-release.md).

La implementación agrega funcionalidades reales y supera los controles originales, pero no acredita un ciclo de negocio completo y consistente. Hay fallos reproducibles en idempotencia del cliente, inicialización del perfil, interpretación de resultados distribuidos, recuperación y paginación. El consumo y la liberación de inventario siguen sin un responsable y un automatismo demostrados. Ese bloqueo impide autorizar producción.

## Estado contrastado

| Afirmación | Resultado independiente |
|---|---|
| Rama/HEAD/base | `Victor`, `d986634de2502d5d2ccbe64839a6c840ae74d519`, base `3704c78` |
| Árbol original limpio | Sí, antes de escribir este directorio; al finalizar solo deben aparecer estos informes |
| Diferencia con origin | 19 commits por delante, 0 detrás de la **referencia local** `origin/Victor=5de503b`; no se actualizó la referencia remota |
| Integridad | `git fsck --full --no-dangling`, salida 0; la primera comprobación sin suprimir objetos colgantes no mostró corrupción |
| Diferencial | 18 commits posteriores a la base; 79 archivos: 41 agregados, 38 modificados, ninguno eliminado; +7186/−111 líneas |
| Jest original | 104 suites, 1611 pruebas, todas satisfactorias |
| Regresión original | 67 suites, 1143 pruebas satisfactorias; es un subconjunto de Jest, no 1143 verificaciones adicionales independientes |
| TypeScript / ESLint | 0 errores / 0 errores y 46 avisos; los 46 provienen de commits anteriores al rango auditado |
| Expo Doctor Victor | 19/20, siete versiones desalineadas; resultado online final, separado de los fallos iniciales de red |
| npm audit | 22 entradas moderadas; dos advisories raíz, no 22 CVE distintos |
| Exportación web / Android | Ambas satisfactorias en copias aisladas. Exportar Android no produce una validación nativa en dispositivo |
| Rama Expo | Existe `chore/expo-58.1=7c002ae`; base común `08c2316`; no está integrada |
| Rama Expo revalidada | `npm ci --offline` satisfactorio; 104/1610 y 67/1142; tipos/lint/exportaciones satisfactorios; Doctor 20/20; mismas 22 entradas moderadas |
| Integración autenticada | Cero operaciones acreditadas; faltan cuentas y dataset QA |
| Web local independiente | Firefox real: tres repeticiones de validación del formulario compartido y tres accesos anónimos por rol redirigidos a login; cero solicitudes privadas observadas |
| Gateway público | Un GET de health devolvió 503: MS2/MS3 `ok`, MS1/MS4 `tiempo_agotado`; observación puntual, sin atribuir causa ni permanencia |

## Riesgos determinantes

1. **CODEX-01:** D-4 bloqueado. No está demostrado quién consume piezas, libera remanentes o reconcilia fallos entre servicios. La ausencia de llamadas del frontend no demuestra que el backend tampoco actúe.
2. **CODEX-02:** una respuesta perdida más un remontaje duplica un movimiento en un servidor simulado que sí implementa idempotencia por clave. Incluso pulsar de nuevo el tipo seleccionado descarta la clave pendiente.
3. **CODEX-03/04:** el store anuncia autenticación antes de completar el perfil, libera el estado de carga y carece de recuperación al rehidratar. Un 401 tardío de esa solicitud puede cerrar otra sesión posterior válida.
4. **CODEX-08/09/10:** se afirman reservas o envíos persistidos sin la evidencia correspondiente; la salida de recuperación del envío desaparece con una actualización o recarga.
5. **CODEX-05/06/07:** respuestas inválidas pueden convertirse en listas parciales exitosas; la paginación offset duplica u omite con cambios concurrentes; exactamente 5000 registros produce error.
6. **CODEX-11/12/13:** versiones expuestas a duplicación tras respuestas ambiguas; cancelaciones y usuarios tienen truncamientos no anunciados.

El [inventario de hallazgos](02-hallazgos.md) distingue defectos confirmados en simulación/código de bloqueos externos. Una demostración local de duplicación no prueba que una base de datos remota ya haya sido corrompida.

## Qué demuestra la auditoría de pruebas

Se conservaron los resultados de las 104 suites y un índice por archivo y caso. Se añadieron únicamente en `/tmp` 26 casos adversariales, incluidos controles positivos, y cinco verificaciones de ruta. Los contraejemplos están escritos para **confirmar el comportamiento defectuoso observado**; los controles positivos fijan casos que ya funcionan. Que pase este conjunto no es un criterio de aceptación del producto.

Una mutación que desconecta el panel de ciclo de vida de la ruta de administración deja pasar cinco suites existentes, 97 casos. Una prueba independiente que renderiza la ruta real y espera la acción de asignación falla con esa mutación. Esto demuestra un hueco de integración local que el número agregado de pruebas oculta.

## Límites y protección

No se tocaron código, pruebas originales, dependencias, configuración ni `.env` de Victor. Se utilizaron archivos extraídos con `git archive` en `/tmp`, sin crear ni modificar worktrees Git. No hubo push, merge, rebase, reset ni escrituras al gateway. Los dos worktrees preexistentes se conservaron.

Las conclusiones sobre roles y stock del servidor permanecen bloqueadas donde necesitan autenticación, trazas de backend o confirmación de responsables. No hay prueba de APK/AAB, permisos nativos, cámara, botón físico de retorno, EAS Update o despliegue Kubero. Véanse [evidencias](09-evidencias-validacion.md), [inventario](04-integridad-inventario.md), [contratos](07-contratos-integracion.md) y [plan de correcciones](08-plan-correcciones.md).
