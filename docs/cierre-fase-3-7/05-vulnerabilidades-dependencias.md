# Bloque D — Dependencias y riesgo residual

## Resultado actualizado

Se consultó npm por separado con los dos lockfiles, sin `audit fix`, `--force`, downgrades ni overrides. Los intentos fallidos por DNS/cuota se conservan; los JSON válidos finales son `victor-audit-red.log` y `expo-cierre-audit.log`.

| Medida | Victor | Expo |
|---|---:|---:|
| Entradas npm audit moderadas | 22 | 22 |
| Altas / críticas | 0 / 0 | 0 / 0 |
| Advisories raíz únicos | 2 | 2 |
| Paths afectados del lock | 55 | 55 |
| Salida audit completo | 1 | 1 |

En Expo también se consultó `npm audit --omit=dev`: **20 entradas moderadas**, salida 1. Omitir dev no elimina toda la exposición del grafo instalado y no equivale a analizar el bundle móvil. [dependencias-comparacion.json](evidencias/dependencias-comparacion.json) enumera versiones, cadenas `via`, paths, condición directa/transitiva, flags dev y correcciones sugeridas. `expo-explain-*` y los árboles npm de ambas ramas conservan las cadenas completas.

## Dos causas raíz

| Advisory | Instaladas en ambas ramas | Condición, impacto y corrección |
|---|---|---|
| **CVE-2026-118773 / GHSA-3g3m-2fjr-6pw4**, glob | 10.5.0 y 13.0.6; afectadas >=9.0.0 <=14.0.1 | El recorrido puede continuar tras abortar, consumiendo I/O/CPU con patrones/árboles influenciables. Corregido en 14.0.2. [Fuente primaria](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) |
| **CVE-2026-118764 / GHSA-g3hv-75wg-m249**, minimatch | 9.0.9 y 10.2.6; afectadas >=7.0.0 <11.0.1 | Amplificación de patrones, particularmente con optimizationLevel >=2, puede agotar CPU/memoria. Corregido en 11.0.1. [Fuente primaria](https://github.com/advisories/GHSA-g3hv-75wg-m249) |

Los otros veinte nombres de audit son principalmente propagación por dependientes; no se contabilizan como veinte vulnerabilidades independientes. No se ejecutaron exploits ni pruebas de agotamiento del host.

## Cadenas, clasificación y alcanzabilidad

| Ruta representativa | Clasificación y alcance |
|---|---|
| expo → @expo/fingerprint → minimatch 10.2.6 | Expo es dependencia directa de producción; fingerprint es transitiva y se usa en construcción/cálculo de fingerprints y runtimeVersion |
| jest → @jest/core/reporters → glob 13.0.6 → minimatch | Jest es directa declarada dev; partes del grafo instalado aparecen con dev:false. Tooling Node, pruebas/cobertura |
| babel-plugin-istanbul → test-exclude/glob/minimatch en paths anidados | Transitivas de instrumentación; las versiones exactas varían por path, no por el nombre raíz hoisted |
| jest-expo → jest-watch-typeahead/Jest | Directa dev y transitivas de pruebas |

Se conservaron los paths concretos porque hay múltiples versiones coexistentes. No se atribuye al test-exclude o glob hoisted seguro la vulnerabilidad de una copia anidada. Tampoco se llama a todo «solo dev»: hay nodos dev:false y Expo pertenece a dependencies. El lock describe instalación; no demuestra inclusión ni invocación en el bundle servido.

No se identificó un flujo de campos de TallerConnect hacia patrones glob/minimatch. La superficie plausible es construcción, fingerprint, pruebas, cobertura o CI con entradas del repositorio/árboles no confiables. No se acreditó explotación desde web/Android ni se evaluó una imagen de producción externa; no se declara invulnerabilidad de esos entornos.

## Compatibilidad y decisión

Expo 58.1.0 sigue usando fingerprint 0.22.0, que declara minimatch ^10.2.6. @jest/reporters 30.5.2 declara glob ^13.0.6. Las correcciones publicadas de las raíces requieren mayores fuera de esos rangos. La actualización SDK compatible ejecutada no elimina los advisories. No se acreditó un backport compatible en las versiones seleccionadas.

Npm propone incluso bajar Expo a 52 y Jest a 29; esa sugerencia automática no se acepta para SDK 58. Forzar glob 14 o minimatch 11 sin soporte de sus consumidores no está autorizado como actualización compatible. No se añadió una dependencia directa ficticia para alterar el contador ni se ocultó audit.

Riesgo residual: **abierto, moderado, centrado en tooling**, con alcanzabilidad remota desde la app no demostrada. Mitigaciones propuestas para la infraestructura de build: entradas/patrones revisados, jobs aislados con límites de CPU/memoria y terminación del proceso; no confiar solo en AbortSignal para detener trabajo de glob. Son propuestas, no cambios ejecutados en infraestructura.

Reconsiderar cuando Expo/fingerprint/Jest y sus consumidores publiquen una cadena compatible corregida o un backport respaldado. Entonces preparar otro lock independiente, repetir npm ci, pruebas, Doctor, exports y audit; evaluar binarios si cambian módulos nativos. Responsable de paquetes: frontend; de CI/aislamiento: infraestructura; de aceptación del riesgo: liderazgo/QA. **CODEX-16 permanece abierto.**
