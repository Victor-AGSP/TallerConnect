# Compatibilidad de dependencias con Expo SDK 58

Fecha: 2026-11-24. Rama `Victor`, base `5de503b`. Continuación de [SCRUM-165](SCRUM-165.md), donde `expo-doctor` daba 19/20 con 12 paquetes desactualizados (O-05 en [SCRUM-167](SCRUM-167.md)). Autorizado: `npx expo install --fix` y las dependencias de Expo necesarias.

Resultado: **Expo Doctor 20/20, `expo install --check` sin pendientes, 1455 / 987 PASS sin cambios, lockfile reproducible con `npm ci`.** No se ejecutó en Android.

[Registro completo](evidencias/expo-sdk58-validacion.txt) · [Diferencias del lockfile](evidencias/expo-sdk58-lockfile-diff.txt)

## Comandos ejecutados

```bash
npx expo install --check        # online; antes: exit 1
npx expo-doctor                 # antes: 19/20
npx expo install --fix
npm run lint                    # tras --fix: exit 1 (ver «ESLint» abajo)
npx expo install eslint-config-expo "eslint@~9.39.5" -- --save-dev
npx expo install --check && npx expo-doctor
npm test && npm run test:regression && npm run typecheck && npm run lint
npx expo export --platform android --clear && npx expo export --platform web --clear
# Copia aislada de los archivos versionados (sin node_modules ni .env) + npm ci + validación
```

No se usaron `npm update`, `npm audit fix`, instalaciones globales ni otro SDK.

## Dependencias directas

Recomendaciones online vigentes iguales a la auditoría anterior. Única diferencia con la tabla histórica: `expo-symbols` está instalado en 58.0.4 y Expo espera ~58.0.5 (no 58.0.5 → ~58.0.6).

| Paquete | `package.json` antes | Instalado antes | Después |
| --- | --- | --- | --- |
| `expo` | `^58.0.21` | 58.0.23 | `~58.0.26` → 58.0.26 |
| `@expo/ui` | `~58.0.25` | 58.0.27 | `~58.0.29` |
| `expo-constants` | `~58.0.14` | 58.0.15 | 58.0.16 (rango sin cambio) |
| `expo-font` | `~58.0.11` | 58.0.11 | 58.0.12 (rango sin cambio) |
| `expo-linking` | `~58.0.15` | 58.0.16 | `~58.0.17` |
| `expo-router` | `~58.0.28` | 58.0.30 | `~58.0.32` |
| `expo-secure-store` | `~58.0.2` | 58.0.2 | `~58.0.3` |
| `expo-splash-screen` | `~58.0.12` | 58.0.13 | `~58.0.14` |
| `expo-status-bar` | `~58.0.4` | 58.0.4 | `~58.0.5` |
| `expo-symbols` | `~58.0.4` | 58.0.4 | `~58.0.5` |
| `expo-web-browser` | `~58.0.7` | 58.0.7 | `~58.1.0` (*minor*) |
| `jest-expo` (dev) | `~58.0.13` | 58.0.14 | `~58.0.15` |
| `react-native-safe-area-context` | `~5.10.1` | 5.11.1 | `~5.11.1` (alinea el rango a lo ya instalado) |
| `eslint` (dev) | **no declarado** | 9.39.5 (extraño) | `~9.39.5` |
| `eslint-config-expo` (dev) | **no declarado** | 58.0.4 (extraño) | `~58.0.4` |

`expo` pasa de `^` a `~`, como recomienda Expo (impide saltar a otro SDK). Sin cambios de versión mayor. `app.json`: `expo install` registró los config plugins de `expo-status-bar` y `expo-web-browser` (solo afectan a la configuración nativa al compilar); `npx expo config` resuelve `sdkVersion` 58.0.0.

## ESLint (problema previo descubierto)

`npm run lint` funcionaba únicamente porque `eslint`, `eslint-config-expo` y sus dependencias estaban en `node_modules` como **paquetes extraños** (340 en total), sin declarar en `package.json` ni en el lockfile. La CI no ejecuta lint, por eso no se había detectado; una instalación limpia del lockfile anterior no los incluía (deducción a partir del lockfile; no se ejecutó un `npm ci` de la versión anterior). `expo install --fix` ejecuta `npm install`, que eliminó los paquetes extraños y rompió el lint (`CommandError: npx expo lint requires ESLint version 8.57.0 or greater`).

Corrección: declaración con el comando de la guía oficial de Expo para ESLint, fijando ESLint a la misma rama 9.39.x para no cambiar las reglas. Resultado: las **mismas 46 advertencias**, línea por línea.

## Cambios transitivos relevantes

Lockfile: 1185 → 1186 entradas; 70 versiones cambiadas, 9 añadidas, 8 eliminadas; **ningún cambio de versión mayor**. Además, el lockfile anterior **no coincidía** con `node_modules` (registraba `expo` 58.0.21 con 58.0.23 instalado); ahora coinciden.

- Núcleo Expo: `expo-modules-core` 58.0.28 → 58.1.0, `expo-modules-autolinking` 58.0.16 → 58.1.0, `expo-server` 58.0.6 → 58.1.0, `babel-preset-expo` 58.0.22 → 58.0.26, `@expo/metro-config` 58.0.19 → 58.0.23, `@expo/cli` pasa a nivel superior.
- `expo-modules-macros` 0.27.1 → 0.33.0 (serie 0.x; herramienta de compilación).
- Babel 7.29.x en *patch*; `node-forge` 1.4.2 → 1.4.4; `postcss` 8.5.32 → 8.5.33.
- `npm audit` del lockfile: 27 (2 altas) → **22 moderadas, 0 altas**, sin `audit fix`.

## Validación

| Verificación | Antes (SCRUM-165 / D-11) | Después |
| --- | --- | --- |
| `expo install --check` | 12 desactualizados (exit 1) | «Dependencies are up to date» (exit 0) |
| `expo-doctor` | 19/20 | **20/20** |
| Jest | 90 suites / 1455 PASS / 0 FAIL | 90 / **1455** / 0 — [JSON](evidencias/expo-sdk58-suite.json) |
| Regresión | 53 / 987 PASS | 53 / **987** / 0 — [JSON](evidencias/expo-sdk58-regresion.json) |
| TypeScript | 0 errores | 0 errores |
| Lint | 0 errores / 46 advertencias | 0 / 46, idénticas |
| Exportación Android | exit 0 | exit 0 (1550 módulos) |
| Exportación web | exit 0 | exit 0 (1119 módulos, 49 rutas) |
| `npm ci` limpio aislado | no reproducía ESLint | exit 0; 0 extraños/ausentes; Doctor 20/20; lint 46; 1455 PASS; Android exit 0 |

Áreas funcionales en la ejecución completa (todas 0 FAIL): configuración de integración y Gateway 29 PASS; navegación por roles y protección de rutas 61; autenticación simulada y sesión 42; Secure Store 16; portal Cliente 23; errores HTTP 111; MS4 controlado 73; modo demostración 6.

Archivos privados `.env` / `.env.local`: no modificados (SHA-256 idéntico antes y después); ya apuntan a integración/Gateway UCT, que la exportación cargó.

## Riesgos y limitaciones

- **Android no ejecutado**: exportar el bundle no prueba módulos nativos actualizados (`expo-modules-core` 58.1, `expo-secure-store`, `expo-web-browser` 58.1, `react-native-safe-area-context`). Requiere dispositivo o emulador ([SCRUM-226](../semana-3/SCRUM-226.md)).
- Jest usa dobles; no es validación autenticada real.
- `npm` 12 bloqueó scripts de instalación de `@parcel/watcher` y `unrs-resolver` (política `allowScripts`); no afectó a pruebas, lint ni exportaciones.
- Quedan 22 vulnerabilidades moderadas en dependencias de Expo/Jest; corregirlas exige `audit fix --force` (cambios mayores), no autorizado.
- La CI no ejecuta `npm run lint`; añadirlo evitaría que se repita el problema de ESLint (propuesta, no aplicada).

Hash: `git log -1 --format=%H -- docs/sprint-3/semana-4/expo-sdk58-compatibilidad.md`.
