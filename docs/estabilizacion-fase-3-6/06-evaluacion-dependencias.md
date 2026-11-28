# Reevaluación de CODEX-16

Se consultó `npm audit --json` con el lock actual sin instalar ni cambiar paquetes. El primer intento falló por DNS dentro del sandbox; el segundo, autorizado con red, devolvió **salida 1 por vulnerabilidades**, con JSON de auditoría válido: [consulta actual](evidencias/dependencias-audit-red.log). Esto no se confunde con el fallo de conectividad anterior.

Resultado: **22 entradas moderadas, 0 altas y 0 críticas**. Corresponden a dos advisories raíz y sus dependientes, no a veintidós fallos independientes. Se identifican **55 paths afectados del lock** con nombre, versión, flag dev, condición directa/transitiva y vía en [dependencias-detalle.json](evidencias/dependencias-detalle.json). No se ejecutó `npm audit fix`, override, downgrade, instalación ni `--force`.

| Raíz | Rango afectado / instalado | Condición y corrección publicada |
|---|---|---|
| glob — GHSA-3g3m-2fjr-6pw4 | >=9.0.0 <=14.0.1; instalados 10.5.0 y 13.0.6 | Un recorrido abortado puede seguir consumiendo I/O/CPU; requiere árboles/patrones influenciables y un consumidor que confíe en abortar para acotar trabajo. Corregido en 14.0.2. [Advisory primario](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) |
| minimatch — GHSA-g3hv-75wg-m249 | >=7.0.0 <11.0.1; instalados 9.0.9 y 10.2.6 | Amplificación de patrones, especialmente con optimizationLevel >=2, puede agotar CPU/memoria; requiere entrada de patrón controlable. Corregido en 11.0.1. [Advisory primario](https://github.com/advisories/GHSA-g3hv-75wg-m249) |

Las fuentes primarias se consultaron durante esta revisión. No se ejecutaron sus exploits. La superficie identificada es tooling Node de build, pruebas, cobertura, fingerprint y CI. No se identificó una ruta desde campos de la aplicación a glob/minimatch ni se demostró explotación en un bundle web/Android; ello no acredita que las imágenes o pipelines externos sean inmunes.

| Dependencias directas afectadas | Declaración en package.json | Alcance |
|---|---|---|
| expo 58.0.26 | dependencies | Vía @expo/fingerprint/minimatch; tooling y código nativo requieren evaluación separada |
| jest 30.5.2 | devDependencies | Cadena Jest/transform/cobertura; aparece también con `dev:false` en el lock por rutas del grafo |
| jest-expo 58.0.15 | devDependencies | Vía jest-watch-typeahead/Jest |

Transitivas afectadas: @expo/fingerprint, @jest/core, @jest/expect, @jest/globals, @jest/reporters, @jest/transform, babel-jest, babel-plugin-istanbul, glob, jest-circus, jest-cli, jest-config, jest-resolve-dependencies, jest-runner, jest-runtime, jest-snapshot, jest-watch-typeahead, minimatch y test-exclude. Sus versiones y rutas concretas están enumeradas en el JSON; no se omiten las instalaciones repetidas.

No corresponde etiquetar todo como «solo desarrollo»: Expo y ESLint están en dependencies, y varios nodos afectados tienen `dev:false`. El flag del lock describe el grafo de instalación; no demuestra inclusión en JavaScript servido o en una app móvil. Esa alcanzabilidad debe verificarse por artefacto y pipeline.

Npm propone cambios mayores incompatibles, incluidos Expo 52.0.49 y Jest 29.7.0; no se aceptan como solución para este proyecto. Existen versiones corregidas de las dos raíces, pero pasar glob 10/13→14 y minimatch 9/10→11 exige compatibilidad de sus consumidores. Procedimiento propuesto: identificar rutas con `npm explain glob`/`npm explain minimatch`, preferir actualización/backport soportado por Expo/Jest/ESLint, evaluar en rama aislada con lock reproducible y repetir pruebas/exportaciones/Doctor/audit. No hay una solución compatible acreditada en esta fase.

**CODEX-16 permanece abierto.** La rama Expo por sí sola no constituye cierre de seguridad. Responsables: frontend móvil por selección y validación de paquetes; infraestructura por aislamiento de build/CI y aceptación del riesgo; liderazgo por priorización.
