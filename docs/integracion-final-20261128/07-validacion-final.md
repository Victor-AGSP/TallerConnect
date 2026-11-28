# 07 — Validación inicial y final

Todas las ejecuciones finales se registraron con `exit_code`, duración, HEAD y UTC en
[evidencias/final/](evidencias/final/) (runner externo al repositorio). Entorno: Linux,
Node 26.13.1, npm 12.2.3, Firefox 160.0.1 headless, `CI=1`, `EXPO_NO_DOTENV=1` (no se lee
el `.env` local).

## Resultados

| Comprobación | Comando | Inicial (Victor `ec3ad0b`) | Final | Salida |
|---|---|---|---|---|
| Instalación limpia | `rm -rf node_modules && npm ci` | — | OK | 0 |
| Dependencias Expo | `npx expo install --check` | — | al día | 0 |
| Expo Doctor | `npx expo-doctor` | 19/20 | **20/20** | 0 |
| TypeScript | `npx tsc --noEmit` | 0 errores | 0 errores | 0 |
| Jest completo | `npx jest --runInBand` | 122 / 1801 | **140 / 2007**, 0 fallos, 0 omitidas | 0 |
| Regresión | `npx jest --runInBand --config jest.regression.config.cjs` | 85 / 1333 | **89 / 1412** | 0 |
| ESLint | `npx expo lint` | 0 / 46 | 0 errores / 46 avisos | 0 |
| Export web (fixtures) | `expo export --platform web` (dev, API loopback 8099) | PASS | PASS | 0 |
| Export web (Kubero) | mismos ARG que el Dockerfile | — | PASS | 0 |
| Export Android | `expo export --platform android` (integration) | PASS | PASS | 0 |
| Bundle (Javier) | `node scripts/verify-integration-build.mjs` | — | Gateway oficial presente; sin referencias locales | 0 |
| Smoke API (Javier) | `node scripts/smoke-api.mjs --dry-run` | — | 4 GET listados, **ninguna solicitud enviada** | 0 |
| Firefox fase 3.7 | `qa-phase37-browser.mjs` | 24 PASS | **24 PASS**, 0 errores, 0 destinos externos | 0 |
| Firefox Develop | `qa-integracion-final-browser.mjs` | — | **11 PASS**, 0 errores, 0 destinos externos | 0 |
| npm audit | `npm audit --json` | 22 mod. / 0 altas | 22 mod. / 0 altas | 1 (esperado) |
| Git | `git fsck`; refs; stash | OK | OK; solo cambió la rama de integración; stash idéntico | 0 |
| Backend | SHA-256 del manifiesto | 1027 OK | 1027 OK, 0 altas/bajas, 0 escribibles | 0 |

## Observaciones

- **Avisos ESLint:** mismo total (46), con un cambio de composición: Develop eliminó
  `colors` sin uso en `ConnectivityBanner.tsx` (Juan) y aporta `watch` sin uso en
  `MechanicUpdatePanel.tsx` (archivo de Javier `dcd2f36`, idéntico a origin/Develop). Es un
  aviso heredado, no introducido por la integración; no se modificó el archivo.
- **Firefox:** en la primera ejecución de cada suite tras arrancar Firefox apareció una vez
  `no such request` (carrera del protocolo BiDi al continuar una petición ya finalizada; los
  casos dieron PASS). Las ejecuciones siguientes y las finales quedaron limpias. El harness
  nuevo lo registra en `bidi_races`, aparte de los errores de la app. Ejecuciones intermedias en
  `evidencias/firefox-base*`, `firefox-develop*`.
- **Firefox mide fixtures locales, no integración autenticada:** `remote_integration: false`;
  los destinos externos se bloquean y se informan (0).
- **`npm audit` sale con 1** porque existen avisos moderados; es el mismo resultado documentado
  en la fase 3.7 (05-vulnerabilidades-dependencias).
- Durante la fase se agotó la cuota de `/tmp/claude-1000`; el perfil temporal de Firefox
  creado en esta sesión se **movió** (no se borró) a `../TallerConnect-qa-tmp/`.

## Evolución durante la integración

| Punto | Jest | Regresión |
|---|---|---|
| Tras resolver conflictos de Develop (1.ª corrida) | 1986, 35 fallos | — |
| Merge Develop `30f15bd` | 138 / 1988 | 89 / 1412 |
| Merge Leo `7dd6117` | 139 / 2002 | — |
| Merge Kubero + Expo `87f64f8` | 140 / 2007 | 89 / 1412 |

Los 35 fallos iniciales se resolvieron en código o con las adaptaciones documentadas en 04;
ninguna prueba se eliminó ni se omitió.
