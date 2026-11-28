# Índice de evidencia — Fase 3.7

Cada comando de `phase37-check.py` conserva `.log` y `.json` con comando, cwd, salida real, duración y fecha UTC. Las salidas 1 de audit válido/Doctor de Victor son pendientes explícitos, no controles verdes. Los fallos de DNS/cuota y las pruebas rojas se conservan con su alcance.

## Entrada y correcciones

| Grupo | Evidencia |
|---|---|
| Antecedentes | `inicial-{jest,regresion,tipos,lint}.*`, `backend-inicial.json`; el manifiesto previo 3.6 se verificó sin modificarlo |
| Bloqueo web inicial | `bandeja-baseline/result.json`: 23 PASS y 1 FAIL por acceso ausente; capturas de recorridos previos al fallo |
| A, prueba discriminante | `A-rojo.*`, fallo esperado del inicio sin acceso |
| A, cierre | `A-rutas.*`, `A-jest.*`, `A-regresion.*`, `A-tipos.*`, `A-lint.*`, `A-firefox/result.json` |
| B, contraejemplos | `B-rojo-confirmado.*`, `B-limites-rojo.*` |
| B, cierre | `B-verde-final.*` y `B-cierre-{jest,regresion,tipos,lint}.*` |

`B-rojo.log` incluyó inicialmente una aserción de nombre de propiedad incorrecta en el harness; se utiliza `B-rojo-confirmado` después de corregirla. `B-final-*` detectó la expectativa histórica de enviar un proveedor no entero y un mock encolado sobrante; `B-cierre-*` acredita el ajuste correcto, conservando el caso 404. No se creó ningún commit con esos fallos activos.

## Validación final por candidata

| Control | Victor | Expo |
|---|---|---|
| Jest | `victor-final-jest.*` | `expo-cierre-jest.*` |
| Regresión | `victor-final-regresion.*` | `expo-cierre-regresion.*` |
| Tipos | `victor-final-tipos.*` | `expo-final-tipos.*` |
| Lint | `victor-final-lint.*` | `expo-final-lint.*` |
| Doctor | `victor-final-doctor.*` | `expo-final-doctor.*` |
| Export web | `victor-final-web.*` | `expo-final-web.*` |
| Export Android | `victor-final-android.*` | `expo-cierre-android.*` |
| Firefox | `victor-final-firefox/result.json` y `*-ejecucion.json` | `expo-final-firefox/result.json` y `*-ejecucion.json` |
| Audit completo | `victor-audit-red.*` | `expo-cierre-audit.*` |

El índice estructurado es `validacion-final.json`. Las capturas finales incluyen `cliente-notificaciones.png`. Los JSON del navegador guardan peticiones, respuestas HTTP, consola, tiempos y 24 casos. Los registros de ejecución conservan el código de salida observado del proceso del harness. Son sesiones Firefox reales con HTTP **simulado**, sin integración desplegada.

## Dependencias, entorno e integridad

- `expo-plan-dependencias.json`, `expo-native-modules-publicado.json`, `expo-lock-diferencias.json`: fuente/versiones e integridad de la selección.
- `expo-lock-red.*`, `expo-ci-red.*`: generación del lock e instalación congelada con salidas 0; los nombres `red` aquí significan **acceso de red**, no una prueba roja.
- `expo-nativos-tooling.*`: carga satisfactoria de los dos paquetes cuyos scripts bloqueó la política npm; no es prueba de hardware.
- `dependencias-comparacion.json`, `expo-arbol.*`, `victor-arbol.*`, `expo-explain-*`, `expo-audit-produccion.*`: dos advisories raíz, versiones y paths; omit=dev de Expo da 20 entradas moderadas.
- `android-entorno.json`: disponibilidad de herramientas/dispositivo; no hay ejecución Android acreditada.
- `repositorio-y-candidatas.json`, `repositorio-final.json`: referencias, ramas preservadas, lock y controles de Git/protección de archivos.
- `backend-final.json`: segunda comprobación completa de 1027 hashes, conjuntos de archivos y permisos.
- `exportaciones-sha256.json`: hashes de los exports concretos bajo `/tmp`; no se incluyen los bundles voluminosos en Git.

Los primeros `expo-final-jest`, `expo-final-regresion` y `expo-final-android` fallaron por cuota de temporales/cachés. `expo-audit-red` también falló al escribir su caché. No son resultados finales. Se eliminó exclusivamente la caché npm creada por la tarea y se repitieron los controles afectados, conservando sus logs y sin tocar código para hacerlos pasar. Los procesos que ni siquiera pudieron iniciar por el montaje del sandbox se distinguen de comandos ejecutados con salida real.

## Manifiesto

Desde la raíz del repositorio:

```bash
sha256sum --quiet -c docs/cierre-fase-3-7/evidencias/SHA256SUMS.txt
```

Incluye informes, evidencias y los tres scripts de fase 3.7; excluye únicamente el propio manifiesto. Los logs se incluyen explícitamente en Git pese a la regla global `*.log`. No se eliminan los informes de fases anteriores.
