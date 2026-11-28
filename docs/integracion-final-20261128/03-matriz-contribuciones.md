# 03 — Matriz de contribuciones y estado final

Estados: **Incorporada** (sin cambios), **Integrada** (combinada con otra
implementación; ver 04), **Sustituida** (reemplazada por una implementación
posterior equivalente o superior, con evidencia), **Conservada sin uso**.

## Juan

| Commit | Aporte | Estado final |
|---|---|---|
| `128abcb` | Rutas Windows en `microservices-audit`, mock `getCurrentUser` en `auth-full-flow` | Incorporada (pruebas en verde en Linux) |
| `ff8467d` | `constants/emptyStates.ts`, `EmptyState` unificado, retiro de textos demo, auditoría Android, capturas | Incorporada. Las vistas demo de Victor siguen existiendo, pero fuera de los paneles reales (C-06) |
| `e3f1dd6` | Accesibilidad, contraste WCAG AA, SafeArea, teclado Android, red lenta (`ConnectivityBanner`, `AppScreen`, `ErrorMessage`, `OrderBudgetView`) | Incorporada (fusión automática con AppScreen/BackButton de Victor) |
| `aff1fc4` | Presupuesto Cliente MS3, errores de evidencias MS4, validaciones por rol | Integrada: `BudgetDetailScreen` sin `id` = presupuesto más reciente (Juan); con `id` = `OrderBudgetView` (Victor) (C-08) |
| `76eb491` | Gateway oficial Kubero UCT también para producción | Integrada (C-01) |
| `8996b85` | Panel «Mi taller» con datos reales, error de órdenes del vehículo separado, nulos | Integrada: panel real + aviso de perfil, notificaciones y vehículos no disponibles ≠ 0 (C-05, C-09) |
| `a67b865` | Tipado TS y pruebas de navegación | Incorporada |

## Leonardo

| Commit | Aporte | Estado final |
|---|---|---|
| `e33c215` | IDs, fechas y nulos en mappers de órdenes/vehículos; `devuelto_en`/`devuelto_por_id` | Integrada: regla estricta de Leo + `parseContractId` de Victor (C-10) |
| `c5c7160` | Importes decimales de presupuestos | Incorporada (`budget-amounts.test.ts` en verde con versionado de Victor) |
| `6bbb083` | Cliente ausente en detalle administrativo | Incorporada |
| `42a909e` | Fechas válidas/inválidas (`formatDate` seguro) | Incorporada |
| `3922c56` | Normalización de patentes | Incorporada |
| `be66199` | Inventario de endpoints y códigos | Incorporada (documentación) |
| `a312249` | Campos ausentes en respuestas HTTP | Incorporada |
| `badcf0d` | Esquemas Zod con respuestas reales (auth, órdenes) | Incorporada |
| `83ff638` | Ejemplo seguro del contrato `auth/me` | Incorporada |
| `471f13d` | Contraste DTO/mappers con la Gateway | Incorporada |
| `5e8ef9e` | Equivalencia de estados de órdenes | Incorporada |
| `50848ba` | Contrato de vehículos | Incorporada |
| `b35ffa6` | Modelos MS3 reales de presupuesto, repuestos y proveedores (post-mapa) | Incorporada (14 pruebas en verde sin cambios de código) |

No se reintrodujo ninguna conversión de IDs con eliminación de prefijos o extracción de dígitos:
`legacy-ids-phase37`, `retry-ids-phase35` y `mapper-ids-dates-nulls` pasan juntos.

## Javier

| Commit | Aporte | Estado final |
|---|---|---|
| `834ed7b` | Inspección de todos los artefactos Android (incluye Hermes `.hbc`) | Integrada: descuenta solo el literal Metro de Expo (C-17) |
| `76d9116` | `expireSession`, mensaje de sesión expirada, verificación de bundle | Integrada + corrección de generación de sesión (C-18) |
| `56790a3` | Seguridad de URL de Gateway (HTTPS, origen, ruta `/api`, sin URLs absolutas en apiClient) | Integrada + proxy Kubero autorizado (C-01) |
| `0d375de` | Validar la sesión al iniciar (`restoreSession`) | Incorporada; cierra la brecha anotada en SCRUM-158 (C-12) |
| `6c044a9` | Smoke tests HTTP de consulta (`npm run smoke:api`, solo GET) | Incorporada; ejecutado solo en `--dry-run` (sin tráfico al Gateway) |
| `fce0a5b`, `8c016e1`, `36c6f67` | Tareas S3: timeouts en `.env.example`, retry de cancelación, paquete `Entrega-S3-TallerConnect` | Incorporadas. `Apply-S3Tasks.ps1` y el `.zip` se conservan como entregables; **no se ejecutaron** |
| `dcd2f36` | Sprint 2: `MechanicUpdatePanel`, captura de evidencias, esquema de actualización | Incorporada (hereda 1 aviso ESLint `watch` sin uso, ver 07) |

## Victor (preservado)

Todas las funciones del bloque H siguen cubiertas por sus pruebas originales en verde
(detalle en 08). Ajustes sobre trabajo de Victor: producción ya no apunta a Vercel (C-01),
mocks restringidos a development/test (C-02), RoleStack del 7-nov sin uso (C-11),
paneles demo extraídos a `src/components/demo/` (C-06).

## Despliegue y Expo

| Origen | Aporte | Estado |
|---|---|---|
| `e07be21`, `5032a7f`, `73948df` | Dockerfile, nginx (SPA, `/healthz`, proxy `/api/`), workflow GHCR, dominio frontend-movil | Incorporados (05) |
| `f9d282f` | Expo SDK 58.1, plugin `expo-image`, lock | Incorporado (06) |
| `chore/expo-58.1` (`b2bc540`, `7c002ae`) | Alineación de 7 paquetes y plugin `expo-image` | Sustituida por `f9d282f` |
