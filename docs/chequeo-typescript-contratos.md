# Chequeo de TypeScript tras los cambios de contratos

Este documento registra la ejecución de `tsc` sobre el proyecto después de los cambios en la capa de contratos (constantes, DTO, modelos, esquemas, mappers y servicios) y la compara con el estado anterior a esos cambios.

## Configuración

| | Valor |
|---|---|
| Comando | `npx tsc --noEmit`, el mismo que ejecuta el script `typecheck` de `package.json` |
| Versión de TypeScript | 6.0.3 |
| Configuración | `tsconfig.json`, que extiende `expo/tsconfig.base` |
| Modo estricto | `strict: true` |
| Archivos incluidos | `**/*.ts` y `**/*.tsx` |
| Archivos excluidos | `node_modules`, `_backups` y `Entrega-S3-TallerConnect` |

`tsc` revisa 301 archivos del repositorio: 213 de `src/` (incluidas las pruebas de `src/__tests__/`), 83 de `__tests__/`, 4 de `test-utils/` y `app.json`, que importa una de las pruebas. Las pruebas se revisan con los mismos tipos que el código de la app.

En un equipo donde se ejecutó la app con Expo, `tsc` revisa además `expo-env.d.ts` y `.expo/types/router.d.ts`, que `tsconfig.json` incluye. Expo los genera en cada equipo y `.gitignore` los deja fuera del repositorio, así que ahí el total es de 303 archivos.

## Cambios revisados

Los cambios están entre los commits `979d29f` (estado anterior) y `7356c1a` (estado revisado):

| Commit | Cambio | Código modificado |
|---|---|---|
| `75b9d99` | Los catálogos de presupuestos se definen una vez en `src/constants/budget.ts`, y de ellos se derivan los tipos del modelo, los del DTO y los `z.enum` del esquema. `STATUS_TO_CODE` se deriva de `ORDER_STATUS_BY_CODE`. La regla de identificador entero positivo pasa a `src/utils/ids.ts` | `src/constants/budget.ts`, `src/utils/ids.ts`, `src/models/budget.model.ts`, `src/dto/budget.dto.ts`, `src/schemas/budget-dto.schema.ts`, `src/mappers/budget.mapper.ts`, `src/mappers/order.mapper.ts`, `src/services/budgets.service.ts`, `src/services/evidence.service.ts`, `src/services/order-log.service.ts` |
| `cb9c516` | `listEvidence` recorre las páginas de `GET /api/evidencias` | `src/services/evidence.service.ts` |
| `7356c1a` | El servicio de presupuestos comprueba cada respuesta con su esquema Zod antes de convertirla | `src/services/budgets.service.ts` |

Los tres commits agregan además las pruebas `__tests__/ids.test.ts`, `__tests__/evidence-list-pagination.test.ts` y `__tests__/budget-response-validation.test.ts`. Entre los dos commits no cambian `package.json`, `package-lock.json` ni `tsconfig.json`, así que ambas ejecuciones usan las mismas dependencias y la misma configuración.

## Resultado

| | Antes (`979d29f`) | Después (`7356c1a`) |
|---|---|---|
| Errores de `tsc` | 0 | 0 |
| Código de salida | 0 | 0 |
| Archivos del repositorio revisados | 296 | 301 |

Los 5 archivos que se suman son los nuevos: `src/constants/budget.ts`, `src/utils/ids.ts` y las tres pruebas. Los cambios no introducen errores de tipos.

## Lo que el chequeo no cubre

- `Entrega-S3-TallerConnect` está excluida en `tsconfig.json`, así que `tsc` no la revisa. Jest sí ejecuta sus dos suites (`Entrega-S3-TallerConnect/files/__tests__/env-config.test.ts` y `retry-policy.test.ts`).
- `expo/tsconfig.base` activa `skipLibCheck`: no se revisan los archivos de declaración (`.d.ts`) de las dependencias.
- `tsc` comprueba los tipos del código, no los datos que llegan en ejecución. Que las respuestas reales cumplan el contrato lo comprueban los esquemas Zod y sus pruebas (ver [Resultados de las pruebas de mappers, DTO y esquemas](resultados-pruebas-mappers.md)).

## Ejecución

```powershell
npx tsc --noEmit
$LASTEXITCODE
(npx tsc --noEmit --listFilesOnly | Select-String -NotMatch "node_modules" | Select-String -NotMatch "expo-env|/\.expo/").Count
```

Sin errores, `tsc` no muestra mensajes y `$LASTEXITCODE` es `0`. El conteo deja fuera las dependencias y los dos archivos que genera Expo, así que da `301` en cualquier equipo. Para repetir la ejecución en el estado anterior:

```powershell
git switch --detach 979d29f
npx tsc --noEmit
$LASTEXITCODE
git switch -
```
