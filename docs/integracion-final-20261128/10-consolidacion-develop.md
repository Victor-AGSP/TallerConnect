# 10 — Procedimiento para consolidar en Develop

Esta rama **no** se fusionó en Victor, Develop ni main, y no se hizo push.
Las decisiones siguientes corresponden al equipo.

## Preparación

1. Revisar `git status` en el directorio principal (debe estar limpio en `Victor`).
2. Publicar la rama para revisión (acción humana):
   `git push -u origin integracion/final-tallerconnect-20261128`.
   El checkpoint `checkpoint/pre-integracion-final-20261128` puede quedar solo local.
3. Antes de abrir el PR, comprobar que origin/Develop no avanzó:
   `git fetch origin && git merge-base --is-ancestor origin/Develop integracion/final-tallerconnect-20261128`.
   Si avanzó, fusionar origin/Develop en la rama de integración (merge convencional, sin rebase),
   resolver según 04 y repetir la validación de 07.

## Revisión controlada

1. PR `integracion/final-tallerconnect-20261128` → `Develop`, sin squash (se pierde la procedencia
   de Juan, Leonardo, Javier y Kubero).
2. Revisores obligatorios por cambios sobre su trabajo:
   - Juan: paneles Cliente/Mecánico, `BudgetDetailScreen`, etiquetas de reintento (C-05, C-08, C-09, C-13).
   - Leonardo: `vehicle.mapper` estricto y alias numéricos (C-10).
   - Javier: proxy autorizado en `env.ts`, `expireSession`, verificador de bundle (C-01, C-17, C-18).
   - Victor: RoleStack sin uso, mocks solo dev/test, producción en Kubero (C-02, C-11, C-01).
3. Checklist del PR:
   - [ ] `npm ci`, `npx expo-doctor` (20/20), `npx tsc --noEmit`, `npm test`, `npm run test:regression`, `npm run lint`.
   - [ ] `npm run verify:integration-build`.
   - [ ] `node scripts/smoke-api.mjs --dry-run` (la ejecución real solo con autorización: hace GET a la Gateway desplegada).
   - [ ] Firefox: `qa-phase37-server.py` + `qa-phase37-browser.mjs` (24) y `qa-integracion-final-browser.mjs` (11).
   - [ ] Sin `.env`, secretos ni credenciales en el diff.
4. CI: `.github/workflows/ci.yml` (Develop). El workflow de Kubero solo se dispara en `deploy/kubero-frontend`.

## Después del merge en Develop

1. Develop → main por PR, tras QA dirigido (09).
2. Despliegue web: actualizar `deploy/kubero-frontend` desde Develop/main **solo** con autorización del
   responsable de Kubero; el workflow publica la imagen en GHCR al hacer push a esa rama.
3. Retirar en una revisión posterior, si el equipo lo aprueba: `RoleStack.tsx` (sin uso), `chore/expo-58.1`
   (sustituida) y los worktrees temporales de `/tmp`.
4. Mantener abiertos B-01..B-11 hasta recibir evidencia de los responsables.
