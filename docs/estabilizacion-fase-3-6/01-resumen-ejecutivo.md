# Fase 3.6 — Verificación independiente y estabilización

Revisión diferencial del frontend móvil, iniciada sobre `Victor@c6758739cf76ac631c8225765f10c6c9d03b4498`. No es una nueva auditoría integral. La evidencia fue obtenida localmente el 27 de noviembre de 2026, con ejecuciones que terminan el 28 en UTC. Se conservan los informes anteriores.

La base exacta de la fase 3.5 es **`6d2e0cc83f517c1741833171fb6f2b8cd4aab833`**. El rango contiene **diez commits**, incluidos B (`935f60c`) y C (`1ddad69`), no solo los siete de recuperación. El árbol inicial estaba limpio; había treinta commits por delante de `origin/Victor`. `git fsck` no encontró corrupción; los objetos sin referencias no se eliminaron. Véase [inventario inicial](evidencias/repositorio-inicial.json).

Se reprodujeron los antecedentes antes de corregir: **113 suites/1722 pruebas**, regresión **76/1254**, TypeScript sin errores y ESLint con **49 advertencias**. Doctor, con acceso de red, reproduce **19/20** y salida **1** por siete paquetes desalineados. Las ejecuciones fallidas por DNS o por el sandbox se conservan y no cuentan como validaciones satisfactorias.

Se corrigieron seis grupos de regresiones, sin funcionalidades nuevas:

| Commit local | Corrección |
|---|---|
| `65ffc95` | Tres advertencias nuevas; recuperación del envío aislada por presupuesto, reconsulta al actualizar, cancelación y descarte de respuestas tardías |
| `ae4f913` | Metadatos de paginación hasta las pantallas, páginas repetidas, totales incompatibles, aislamiento de sesión y límites operacionales |
| `5077926` | Recorrido de notificaciones acotado y rechazo de bandejas/conteos de sesiones anteriores |
| `d9a48ef` | Presupuesto de retry que incluye transporte y reduce el timeout al tiempo restante |
| `32cd477` | Página MS3 enteramente repetida informada como error; límite de acumulación |
| `36701dc` | Identificadores exactos antes de consultar/reintentar aplicaciones de envío |

Cada grupo tiene reproducción roja, comprobación verde y controles completos con códigos de salida registrados. La corrección de importaciones de Axios se acredita con ESLint, además de las pruebas de sesión; no se inventó una prueba funcional para una advertencia de estilo.

La candidata de código es **`36701dc`**; los commits posteriores de esta fase registran documentación y herramientas de reproducción. Validación final: **119 suites/1763 pruebas**, regresión **82/1295**, TypeScript **0**, ESLint **0 errores/46 advertencias**, exportaciones web y Android satisfactorias. Doctor conserva **19/20**, salida **1**. Los JSON `final-*.json` y sus logs son la fuente de los resultados.

Firefox real con HTTP local de fixtures acredita los recorridos existentes por rol, recarga, enlaces directos, retorno y errores simulados. Esto **no acredita integración autenticada con MS1–MS4**. La bandeja Cliente no existe en el modo real y ese recorrido queda bloqueado; no se agregó una pantalla. No hubo ejecución Android en dispositivo ni generación de APK/AAB.

| Evaluación independiente | Veredicto |
|---|---|
| Preparación para QA dirigido | **GO CON CONDICIONES**, en entorno aislado y con los pendientes enumerados |
| Aceptación de integración | **NO GO** |
| Preparación para producción | **NO GO** |

D-4 y B-01 a B-11 siguen abiertos. CODEX-02/06/11 siguen parciales; CODEX-17 se reclasifica parcial por conversiones antiguas fuera del alcance autorizado. CODEX-16 conserva 22 entradas moderadas en la consulta actualizada. No se modificaron backend, gateway, bases, infraestructura, dependencias, configuración de producción ni `.env`; no hubo push, merge, rebase o integración de Expo.

La integridad inicial del backend acredita 1027 registros SHA-256, sin diferencias de archivos ni entradas con bits de escritura. La comprobación de cierre y los hashes de los entregables se registran en `evidencias/backend-final.json`, `evidencias/repositorio-final.json` y `evidencias/SHA256SUMS.txt`.
