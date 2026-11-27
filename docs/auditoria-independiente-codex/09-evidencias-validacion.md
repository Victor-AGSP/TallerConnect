# Evidencias y reproducción

Fecha: 2026-11-27. Repositorio original: `/home/victor/Documents/Proyectos/TallerConnect`. Entorno: Node 26.13.1, npm 12.2.3, Linux. La versión de Node satisface engines del repo; esto no valida otras versiones de Node.

## Protección y procedencia

Se ejecutaron antes de intervenir: `pwd`, `git status --short --branch`, `git rev-parse HEAD`, `git branch -avv`, `git worktree list`, `git fsck --full --no-reflogs`, log del rango y reflog. Se leyó primero `handoff-codex.md` y después los demás documentos de `docs/auditoria-integral/`. No se consideraron evidencia primaria de comportamiento remoto.

Resultados: Victor/d986634, árbol limpio, base 3704c78, origin local 5de503b,0 detrás/19 delante. `git fsck --full --no-dangling` terminó 0. Los objetos dangling de la primera comprobación no son corrupción. Se conservaron los dos worktrees iniciales; no se creó un tercero ni se cambió de rama. El scratchpad Expo existente se leyó, no se modificó.

La evidencia está en [repository-state.json](evidencias/repository-state.json), [worktrees.txt](evidencias/worktrees.txt), [commit-review-stat.txt](evidencias/commit-review-stat.txt), [commits.txt](evidencias/commits.txt) y [archivos-diferenciales.csv](evidencias/archivos-diferenciales.csv). El estado posterior se registra en `repository-final.json`. No se actualizó origin con fetch; “19 delante” se refiere a la referencia local.

Las validaciones usan extracciones aisladas por `git archive`, sin `.env` ni `.env.local` no versionados. La primera extracción Victor usa enlace a node_modules instalado; se cotejaron las versiones presentes contra lock sin diferencias. La extracción Expo tiene instalación limpia propia. No se declaró una instalación limpia de Victor que no se hubiera ejecutado. Los resultados de export no certifican la configuración privada de despliegue.

## Comandos originales reproducidos

El runner conserva stdout/stderr, código y duración en `victor-commands.jsonl` y `expo-commands.jsonl`. Para esas ejecuciones se fijaron `CI=1` y `EXPO_NO_DOTENV=1` en el entorno del proceso. Se usaron los scripts reales del repositorio. Los directorios de salida son temporales.

| Rama/label | Comando exacto | Exit | Segundos | Log |
|---|---|---:|---:|---|
| victor/jest | `npm test -- --json --outputFile=/tmp/tc-codex-audit/evidence/victor-jest.json` | 0 | 139.6 | [victor-jest.log](evidencias/victor-jest.log) |
| victor/regression | `npm run test:regression -- --json --outputFile=/tmp/tc-codex-audit/evidence/victor-regression.json` | 0 | 34.29 | [victor-regression.log](evidencias/victor-regression.log) |
| victor/typecheck | `npm run typecheck` | 0 | 3.32 | [victor-typecheck.log](evidencias/victor-typecheck.log) |
| victor/lint | `npm run lint` | 0 | 7.13 | [victor-lint.log](evidencias/victor-lint.log) |
| victor/doctor | `npx --no-install expo-doctor` | 1 | 70.41 | [victor-doctor.log](evidencias/victor-doctor.log) |
| victor/web | `npx --no-install expo export --platform web --output-dir /tmp/tc-codex-audit/victor-web` | 0 | 13.02 | [victor-web.log](evidencias/victor-web.log) |
| victor/android | `npm run export:android -- --output-dir /tmp/tc-codex-audit/victor-android` | 0 | 13.0 | [victor-android.log](evidencias/victor-android.log) |
| victor/audit | `npm audit --json` | 1 | 0.42 | [victor-audit.log](evidencias/victor-audit.log) |
| expo/jest | `npm test -- --json --outputFile=/tmp/tc-codex-audit/evidence/expo-jest.json` | 0 | 38.7 | [expo-jest.log](evidencias/expo-jest.log) |
| expo/regression | `npm run test:regression -- --json --outputFile=/tmp/tc-codex-audit/evidence/expo-regression.json` | 0 | 33.65 | [expo-regression.log](evidencias/expo-regression.log) |
| expo/typecheck | `npm run typecheck` | 0 | 3.22 | [expo-typecheck.log](evidencias/expo-typecheck.log) |
| expo/lint | `npm run lint` | 0 | 6.98 | [expo-lint.log](evidencias/expo-lint.log) |
| expo/doctor | `npx --no-install expo-doctor` | 1 | 70.4 | [expo-doctor.log](evidencias/expo-doctor.log) |
| expo/web | `npx --no-install expo export --platform web --output-dir /tmp/tc-codex-audit/expo-web` | 0 | 2.37 | [expo-web.log](evidencias/expo-web.log) |
| expo/android | `npm run export:android -- --output-dir /tmp/tc-codex-audit/expo-android` | 0 | 9.14 | [expo-android.log](evidencias/expo-android.log) |
| expo/audit | `npm audit --json` | 1 | 0.31 | [expo-audit.log](evidencias/expo-audit.log) |

Los primeros Doctor/audit fallaron por DNS/red. Se solicitó ejecución con acceso de red y se repitieron: el resultado final distingue la falla del entorno de una incompatibilidad o advisory. `expo install --check` inicial terminó 0 pero advirtió validación offline no fiable; **no** se usó para afirmar alineación online.

| Comando adicional exacto | Directorio | Exit | Resultado |
|---|---|---:|---|
|`npm ci --offline --cache /home/victor/.npm`|`/tmp/tc-codex-audit/expo`|0|1341 paquetes agregados; scripts de @parcel/watcher/unrs-resolver bloqueados; “0 vulnerabilities” offline no sustituye audit online|
|`npx --yes --cache /tmp/tc-codex-audit/npm-cache expo-doctor`|`/tmp/tc-codex-audit/source`|1|Primer intento online 19/20 con fallo de React Native Directory; intento final 19/20 por 7 versiones, ver `victor-doctor-final.log`|
|`npx --yes --cache /tmp/tc-codex-audit/npm-cache expo-doctor`|`/tmp/tc-codex-audit/expo`|0|20/20, `expo-doctor-online.log`|
|`npm audit --json --cache /tmp/tc-codex-audit/npm-cache`|`/tmp/tc-codex-audit/source`|1|Consulta final válida: 22 moderadas, código 1 por vulnerabilidades|
|`npm audit --json --cache /tmp/tc-codex-audit/npm-cache`|`/tmp/tc-codex-audit/expo`|1|Mismas 22 moderadas; JSON final|
|`npx expo install --check`|`/tmp/tc-codex-audit/source`|0|Fallback offline con advertencia explícita, no garantía online|
|`node node_modules/eslint/bin/eslint.js src --format json`|`/tmp/tc-codex-audit/expo`|0|46 avisos y blame posterior de origen; código igual a Victor salvo flag D-1|
|`npm ls jest glob minimatch @expo/fingerprint --all --json`|`/tmp/tc-codex-audit/source`|0|Cadenas instaladas, `dependency-tree.json`|

## Contraejemplos, rutas y mutación

```bash
# En /tmp/tc-codex-audit/source, tras copiar los fixtures independientes:
npm test -- --runTestsByPath __tests__/codex-adversarial.test.tsx --json --outputFile=/tmp/tc-codex-audit/evidence/adversarial.json
npm test -- --runTestsByPath __tests__/codex-routes.test.tsx --json --outputFile=/tmp/tc-codex-audit/evidence/routes.json

# En cada extracción histórica fb43f57 y 3f48c43:
npm test -- --runTestsByPath __tests__/order-functional.test.tsx __tests__/auth-client-profile.test.ts --json --outputFile=/tmp/tc-codex-audit/evidence/fb43f57.json
# Para 3f48c43, el outputFile fue /tmp/tc-codex-audit/evidence/3f48c43.json

# En /tmp/tc-codex-audit/mutant, con el panel retirado solo de la copia:
npm test -- --runTestsByPath __tests__/order-lifecycle-panel.test.tsx __tests__/navigation-deep-links.test.tsx __tests__/order-role-access.test.tsx __tests__/budget-views-integration.test.tsx __tests__/order-functional.test.tsx --json --outputFile=/tmp/tc-codex-audit/evidence/mutation-existing.json
npm test -- --runTestsByPath __tests__/codex-routes.test.tsx -t 'real admin route mounts lifecycle' --json --outputFile=/tmp/tc-codex-audit/evidence/mutation-route.json
```

| Ejecución final | Exit | Resultado |
|---|---:|---|
|Adversarial|0|26 casos, incluidos contraejemplos y controles positivos; no aceptación del producto|
|Rutas|0|Cinco verificaciones de rutas reales con HTTP simulado|
|fb43f57|1|Dos suites: 3 fallos,17 satisfactorios|
|3f48c43|0|Dos suites: 20 satisfactorios|
|Mutante + originales focales|0|5 suites,97 casos verdes|
|Mutante + prueba Admin nueva|1|Un fallo esperado y cuatro casos no seleccionados|

El primer intento focal de paginación usó `node node_modules/jest/bin/jest.js --runInBand __tests__/ms2-pagination.test.ts --watchman=false`:exit 0,seis casos. No equivale a los ocho tamaños de la prueba independiente posterior. Los intentos iniciales del harness independiente que fallaron se corrigieron solo en /tmp; los JSON/logs conservados de adversarial/rutas son los finales.

La mutación es exactamente sustituir la línea `<OrderLifecyclePanel order={order} role="administrador" onChanged={() => void refresh()} />` por `{null /* audit mutation: disconnected lifecycle */}` en la copia de `src/app/(admin)/ordenes/[id].tsx`. No se tocaron pruebas ni fuente originales.

## Red y navegador local

La descarga inicial del OpenAPI falló DNS (`curl` exit 6). Tras habilitar acceso:

```bash
curl -L --fail --max-time 45 -o /tmp/tc-codex-audit/evidence/openapi-current.json -w 'HTTP %{http_code}\n' https://api-tallerconnect.inf.uct.cl/openapi.json
curl -sS --max-time 20 -D /tmp/tc-codex-audit/evidence/health.headers -o /tmp/tc-codex-audit/evidence/health.json -w 'HTTP %{http_code}\n' https://api-tallerconnect.inf.uct.cl/api/health/servicios
```

OpenAPI: exit 0/HTTP 200. Health: exit 0/HTTP 503, porque ese comando no usa `--fail`; no se confunde exit 0 de curl con servicio sano. Fecha de respuesta: 2026-11-27 14:26:02 GMT. Request ID: `7538882a60496fc5e16c8b65d6ec324f`. No se hicieron POST/PUT/PATCH/DELETE al gateway.

Se iniciaron únicamente servicios locales con perfil nuevo:

```bash
python3 /tmp/tc-codex-audit/serve_web.py
firefox --headless --no-remote --profile /tmp/tc-codex-audit/firefox-profile --remote-debugging-port 9237
TALLERCONNECT_FORM_OUTPUT=/tmp/tc-codex-audit/evidence/browser node scripts/qa-web-login-form.mjs
```

Servidor/Firefox son procesos de larga duración, por lo que no se les asigna un exit 0 de validación. El primer servidor fue bloqueado por bind del sandbox y el primer Firefox no encontró perfil; se preparó el perfil y se repitieron con permiso del entorno. El guion final termina 0. Se conserva `browser/result.json` y tres capturas, una inspeccionada visualmente. Son tres repeticiones del mismo formulario, no logins de tres roles.

El servidor de prueba agrega resolución `.html`/fallback index para servir la exportación local; esto no valida rewrites de Kubero. Se probaron inputs inválidos/vacíos y acceso anónimo a cliente/mecanico/administrador: todos vuelven a login sin token ni requests privados. No se enviaron credenciales; no hubo sesión autenticada, prueba funcional manual completa ni Android.

La consulta GET de diagnóstico al registro npm agotó 20 s(exit 28), antes de que las consultas npm finales se recuperaran. No se usó ese timeout ni el mensaje offline “0 vulnerabilities” para sustituir el audit actual. Se consultaron los dos advisories raíz y los changelogs oficiales enlazados en 06.

## Reproducción por otro desarrollador

Usar [reproducir-auditoria.sh](evidencias/reproducir-auditoria.sh) desde un checkout que contenga estos informes. Extrae el SHA auditado a /tmp, instala dependencias del lock, ejecuta controles y copia los fixtures documentales. No toca el checkout original ni backend; no usa cuentas QA. Requiere acceso de instalación y Node compatible. Conserva todos los logs y códigos; los contraejemplos actuales deben pasar y la prueba de ruta sobre la mutación debe fallar.

Los hashes de artefactos se encuentran en [sha256.json](evidencias/sha256.json). Las extracciones/bundles grandes permanecen en /tmp; los resultados, los fixtures y las capturas necesarios para revisión están dentro de este directorio. No se incluyeron `.env`, credenciales ni tokens reales.

Al terminar se detuvieron el servidor HTTP y Firefox temporales mediante interrupción controlada (exit 130 en ambos). Ese código corresponde a la limpieza de procesos propios y no a un fallo del guion de navegador, que terminó 0. El reproducer se verificó con `bash -n` (exit 0); no se afirma una ejecución adicional completa de ese script empaquetado.
