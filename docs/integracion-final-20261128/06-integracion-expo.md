# 06 — Integración de Expo SDK 58.1

Candidata: `estabilizacion/expo-58.1-fase-3-7` `f9d282f`. Ancestro común con la
integración: **`d0aee7c`** (la candidata no contiene `ec3ad0b`, commit solo documental de
Victor). Merge `87f64f8`. Sin cambio de SDK (58 → 58.1, misma línea mayor).
`chore/expo-58.1` (`7c002ae`) **no** se integró: sus 7 paquetes alineados y el plugin
`expo-image` quedan cubiertos por versiones iguales o superiores de la candidata.

## Versiones (Victor `ec3ad0b` → integración)

| Paquete | Antes | Después |
|---|---|---|
| expo | ~58.0.26 | **~58.1.0** (instalado 58.1.0) |
| expo-router | ~58.0.32 | ~58.0.33 |
| @expo/ui | ~58.0.29 | ~58.0.30 |
| expo-constants | ~58.0.14 | ~58.0.16 |
| expo-font | ~58.0.11 | ~58.0.12 |
| expo-glass-effect | ~58.0.5 | ~58.0.6 |
| expo-image | ~58.0.18 | ~58.0.19 |
| expo-splash-screen | ~58.0.14 | ~58.0.15 |
| react-native-screens | ~4.30.0 | ~4.30.1 |
| jest-expo (dev) | ~58.0.15 | ~58.0.16 |
| eslint, eslint-config-expo | dependencies | **devDependencies** (Develop), mismas versiones |

Conservado desde Develop: scripts `smoke:api` y `verify:integration-build`.
`app.json`: plugin `expo-image` (candidata) + `web.output: "single"` (Kubero, 05).

## Lockfile

- Base: `package-lock.json` de `f9d282f`, regenerado con
  `npm install --package-lock-only --ignore-scripts` tras mover eslint a devDependencies.
  Único cambio respecto de la candidata: flags `"dev": true` del árbol de eslint (no se
  combinaron fragmentos a mano).
- SHA-256 final: `96afbd6c8a39a53a483daba3aeb17688fe3a2890c8f5e553274080e8fafaa8a1`
  (candidata: `630b2686…`).
- Reproducibilidad: `rm -rf node_modules && npm ci` → código 0 (Node 26.13.1, npm 12.2.3).
  npm 12 bloquea por defecto los scripts de instalación (aviso de `unrs-resolver`), igual que en
  la fase 3.7.

## Validaciones (HEAD de integración)

| Comprobación | Resultado | Evidencia |
|---|---|---|
| `npm ci` | 0 | [npm-ci](evidencias/final/npm-ci.json) |
| `npx expo install --check` | 0, «Dependencies are up to date» | [expo-install-check](evidencias/final/expo-install-check.json) |
| `npx expo-doctor` | **20/20** | [expo-doctor](evidencias/final/expo-doctor.log) |
| tsc / Jest / regresión / ESLint | 0 / 140·2007 / 89·1412 / 0 errores | 07 |
| Export web / Android | 0 / 0 | [export-web](evidencias/final/export-web.json), [export-android](evidencias/final/export-android.json) |
| `npm run verify:integration-build` | 0 | [verify-integration-build](evidencias/final/verify-integration-build.log) |
| `npm audit` (sin `fix`) | 22 moderadas, 0 altas/críticas: igual que la fase 3.7 (causas raíz glob y minimatch). Todas las correcciones sugeridas son downgrades mayores (expo@52, jest@29); no aplican | [audit](evidencias/final/npm-audit-resumen.json) |

No se usó `npm audit fix --force` ni overrides.
