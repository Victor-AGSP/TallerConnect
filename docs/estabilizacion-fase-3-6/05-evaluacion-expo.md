# Evaluación de chore/expo-58.1, sin integración

La rama permanece en `7c002ae`, con dos commits propios (`b2bc540` y `7c002ae`). Su base común exacta con la entrada `c675873` es **`08c231689a571f1060145aad9ad109c42b6f82a3`**. En ese punto de entrada hay **13 commits exclusivos de Victor y 2 de Expo**. Cada commit posterior de estabilización/documentación aumenta la distancia de Victor; no se movió la referencia Expo ni su worktree existente.

Solo cambia `package.json`, `package-lock.json` y `app.json`. El análisis de tres vías mediante `git merge-tree BASE HEAD chore/expo-58.1` no muestra conflicto textual sobre la candidata de código examinada; no se ejecutó un merge. Esto no acredita compatibilidad semántica o nativa. La evidencia íntegra está en [expo-diferencias.json](evidencias/expo-diferencias.json).

| Dependencia directa | Victor | Rama Expo |
|---|---|---|
| expo | 58.0.26 | 58.1.0 |
| @expo/ui | 58.0.29 | 58.0.30 |
| expo-glass-effect | 58.0.5 | 58.0.6 |
| expo-image | 58.0.18 | 58.0.19 |
| expo-router | 58.0.32 | 58.0.33 |
| expo-splash-screen | 58.0.14 | 58.0.15 |
| jest-expo | 58.0.15 | 58.0.16 |

Son siete rangos directos y 24 entradas de versión/path del lock: 23 cambios y una eliminación. Se añade el plugin `expo-image`. React 19.3 y RN 0.88.1 no cambian. Sí cambian módulos/tooling de Expo, incluido `expo-modules-core` 58.1→58.2 y fingerprint 0.21.10→0.22.0. El [changelog oficial de Expo 58.1.0](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/CHANGELOG.md) incluye cambios nativos y correcciones de fetch; no debe tratarse como una actualización exclusivamente de herramientas.

La rama nace antes del apagado D-1 y de toda la fase 3.5. Una futura candidata tiene que partir del Victor estabilizado y conservar `MECHANIC_EDITS_BUDGET=false`, contratos, diario durable y nuevas regresiones. No debe sustituirse el árbol de Victor por el árbol antiguo de Expo. Los resultados históricos 20/20 de esa rama no son una validación de la combinación actual; no se repitió instalación ni ejecución de la combinación en esta fase.

No hay `eas.json`, configuración `updates`/`runtimeVersion` ni dependencia directa `expo-updates`. No se acredita EAS Update habilitado. Si existe configuración externa, la [política oficial de runtime](https://docs.expo.dev/eas-update/runtime-versions/) exige que una actualización corresponda al código nativo de la build. Cambios de módulos/plugins pueden requerir otra build y runtime; un export o una OTA por sí solos no validan un nuevo binario.

## Procedimiento para una fase posterior autorizada

Estos comandos son una propuesta reproducible; **no se ejecutó el cherry-pick ni una integración en esta fase**. Sustituir `CANDIDATA_36` por el SHA final registrado en `repositorio-final.json`.

```bash
git worktree add -b evaluacion/expo-post-36 /tmp/tc-expo-post-36 CANDIDATA_36
cd /tmp/tc-expo-post-36
git cherry-pick b2bc540 7c002ae
npm ci
npm test
npm run test:regression
npm run typecheck
npm run lint
npx --no-install expo-doctor
npx --no-install expo install --check
npm audit --json
env CI=1 EXPO_NO_DOTENV=1 node node_modules/expo/bin/cli export --platform web --output-dir /tmp/tc-expo-post-36-web
env CI=1 EXPO_NO_DOTENV=1 node node_modules/expo/bin/cli export --platform android --output-dir /tmp/tc-expo-post-36-android
```

`npm ci` requiere autorización de instalación y red; si vuelve a resolver un lock distinto se debe explicar y revisar el diff. Mantener el Node soportado y registrar versiones, salidas y hashes. No usar `install --fix`, `audit fix`, `--force`, rebase ni integración sobre Victor durante la evaluación.

Después, repetir el humo web aislado sobre ese export y ejecutar una build nativa de QA en dispositivo/emulador: enlaces directos, retorno físico, restauración/cambio de sesión, cancelación de GET, cámara/galería y persistencia de claves con SecureStore. Comprobar splash, imágenes, navegación y runtime si hay OTA. Aceptar una integración solo después de revisar evidencia nueva; la ausencia de conflictos no es el criterio de aprobación.
