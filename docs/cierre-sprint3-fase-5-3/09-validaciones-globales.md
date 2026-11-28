# 09 — Validaciones globales

## Sobre `main` (sin cambios)

| Comprobación | Resultado |
|---|---|
| `git fetch origin`; `origin/main` | `5a64b61b8bcfd69bf0cdd6a1fe96b13dcb7cd8ab`, igual al SHA esperado |
| CI 46173950067 | `completed` / `success`, `headSha` 5a64b61 (consulta `gh run view`) |
| `npm run lint` sobre 5a64b61 (worktree desacoplado temporal) | exit 0; 0 errores, 47 advertencias (`evidencias/validaciones/lint-oficial-base.txt`). La fase 5.1 informó 46; en este equipo la misma base da 47 |
| Suite nueva `back-navigation-unified` sobre 5a64b61 | 17 PASS / 37 FAIL (esperado: demuestra el defecto) |

Ninguna rama original cambió (ver `00-resumen-ejecutivo.md`, integridad).

## Sobre la rama `fix/sprint3-qa-navegacion-fase-5-3`

Árbol validado = árbol de los commits 8a97a9a y 7968ee8 (no hubo cambios de código entre la segunda ronda y los commits). Entorno: Linux, Node 26.13.1, Expo 58.1.0; `node_modules` enlazado desde el worktree QA (sin instalación nueva ni cambios de dependencias); `CI=1`, `EXPO_NO_DOTENV=1`, `EXPO_NO_TELEMETRY=1`, variables `EXPO_PUBLIC_*` heredadas eliminadas; `TMPDIR` y caché de Jest fuera de `/tmp`.

| Comprobación | Comando | Exit | Resultado |
|---|---|---|---|
| Jest completo | `npx jest --runInBand` | 0 | 145 suites / 2119 pruebas PASS, 0 FAIL, 0 pendientes. Vigentes: 143 / 2087. Archivadas (`Entrega-S3-TallerConnect/`): 2 / 32, sin cambios ni eliminación |
| Regresión | `jest --config jest.regression.config.cjs` | 0 | 89 suites / 1412 PASS (sin archivadas) |
| TypeScript | `npx tsc --noEmit` | 0 | 0 errores |
| ESLint | `npm run lint` | 0 | 0 errores, 47 advertencias: idénticas a la base, ninguna en archivos de esta fase |
| Expo Doctor | `npx expo-doctor` | 0 | 20/20 |
| Exportación Android (integración) | `expo export --platform android` con Gateway institucional y mocks desactivados | 0 | 29 archivos; Gateway oficial presente |
| Exportación web (integración) | `expo export --platform web` | 0 | 61 archivos |
| Navegación focalizada | `back-navigation-unified` | 0 | 54/54 (antes 17/54) |
| Navegación previa | `cliente-navigation-flow`, `navigation-deep-links`, `client-notifications-route-phase37`, `route-registry`, `protected-routes` | 0 | incluidas en Jest completo, PASS |
| Autenticación y sesión | 15 suites `auth*`, `interceptors`, `authStore`, `services-session-navigation` | 0 | PASS (incluidas en Jest completo) |
| Separación por rol | `role-access-restrictions`, `order-role-access`, `order-client-scope`, `evidence-role-visibility` | 0 | PASS |
| Contratos | `auth-contract`, `auth-me-gateway-response`, `mapper-regression`, `services-response-scenarios` | 0 | PASS |
| QA autenticado real | `scripts/qa-autenticado.mjs` | 0 | 58/58 PASS (ver `03`–`07`) |
| Caducidad natural | `scripts/qa-autenticado.mjs --expiry` | ver `06` | ver `06` |
| Verificación visual local | `scripts/qa-navegacion-browser.mjs` (Firefox 160, 390×844, fixtures loopback) | 0 | 20/20; 0 solicitudes externas. 1 mensaje del protocolo BiDi («no such request» al cerrar la pestaña con una petición interceptada ya finalizada), no es un error de la aplicación |
| Integridad backend | `sha256sum -c AUDIT_SHA256SUMS.txt` antes y después | 0 | 1027/1027 OK; metadatos (modo, tamaño, mtime) sin cambios |

Una primera ronda (antes de corregir el inventario del Mecánico) dio los mismos totales; se repitió íntegra tras ese cambio. En la primera ronda se ejecutó también `eslint .` (más amplio que `expo lint`): 7 errores preexistentes en `Entrega-S3-TallerConnect/` y scripts antiguos (`Buffer` sin importar), ninguno en archivos de esta fase. El nuevo `qa-autenticado.mjs` importa `Buffer` explícitamente.

Durante la fase se agotó la cuota de `/tmp`; con autorización del usuario se borraron solo cachés regenerables (`/tmp/jest_rs`, `/tmp/tc51-jest-cache`, `/tmp/node-compile-cache`).

Resúmenes y registros: `evidencias/validaciones/`.
