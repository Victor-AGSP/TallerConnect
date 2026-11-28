# 04 — Conflictos resueltos

Merge `30f15bd` (origin/Develop): 26 archivos con conflicto textual y 45 modificados
automáticamente, revisados con `diff3` contra el ancestro `bc00917`. No se usó
`-X ours/theirs` ni `checkout --ours/--theirs` masivo. Cuando se eligió la versión
completa de un lado para un archivo concreto, se indica el motivo.
Merges `7dd6117` (Leo) y `049e47d` (Kubero): sin conflictos. Merge `87f64f8` (Expo):
`package.json` y `package-lock.json` (06).

## Código y configuración

| Id | Archivo(s) | Victor | Develop | Resolución | Pruebas |
|---|---|---|---|---|---|
| C-01 | `src/config/env.ts`, `.env.example` | INTEGRATION = UCT; PRODUCTION = Vercel «hasta autorización» (D-11); acepta URLs absolutas | Juan 76eb491: PRODUCTION = Kubero UCT. Javier 56790a3/76d9116: HTTPS + origen oficial + ruta `/api`, rechazo de URL absoluta, `LOCAL`/`ANDROID_EMULATOR` construidos sin literal | Base Develop + `AUTHORIZED_PROXY_ORIGINS = ['https://frontend-movil.inf.uct.cl']` (sin él, el build Kubero lanzaba excepción al cargar) + `USE_DEMO_DATA` y `HTTP_TRACE` de Victor. Producción en Kubero: Vercel está retirado; la migración la hizo el equipo (Juan) | `env-config`, `deploy-config`, `microservices-audit` |
| C-02 | 10 servicios + `authStore` | `isMockModeEnabled()`; `MOCK_AUTH` habilita mocks si `MOCK_SERVICES` no está definido | `ENV.USE_MOCK_SERVICES = resolveMockServicesEnabled(env)`: solo flag explícito y solo development/test | Semántica de Develop (más segura) en todos los servicios, incluidos los exclusivos de Victor (`inventory`, `order-lifecycle`, `client-profile`); `authStore` la evalúa en ejecución | `env-config`, `runtime-adapters` |
| C-03 | `services/*.service.ts` (imports) | `requireContractId`, `CanceledError` | `ENV`, DTO de avisos | Unión de imports | tsc |
| C-04 | `services/api/retry.ts` | `CanceledError` para espera cancelable | `isCancel` para no reintentar cancelaciones | Unión (ambos necesarios) | `retry-policy`, `retry-*-phase3x` |
| C-05 | `app/(mecanico)/mecanico.tsx` | Lanzador mínimo (3 botones) + panel demo | Panel real (Victor 886bb50): métricas, recientes, SafeArea; `getOrders()` sin límite recorre todas las páginas MS2 | Panel real de Develop como pantalla principal; demo de Victor en `components/demo/` | `views-accessibility`, `mecanico-real`, `hardcoded-figures-detection` |
| C-06 | Paneles demo | `DemoClienteScreen`/`DemoMecanicoScreen` en los mismos archivos | Juan retiró textos demo | Extraídos a `src/components/demo/*` y `budgets/DemoBudgetDetailScreen.tsx`, cada uno protegido por `ENV.USE_DEMO_DATA ?` (sin hooks condicionales) | `cliente-portal-figures`, `budget-demo-empty`, `hardcoded-figures-detection` |
| C-07 | `app/(admin)/ordenes/index.tsx` | `useOffsetList` paginado | Solo `Promise.resolve().then(loadData)` (lint) | Victor: el cambio de Develop afectaba código ya reemplazado | `order-pagination-phase35`, `pagination-phase36` |
| C-08 | `components/budgets/BudgetDetailScreen.tsx` | Con `id`: `OrderBudgetView` (decisiones, 409/503, recuperación); sin `id`: error | Juan aff1fc4: presupuesto más reciente de las órdenes del cliente (solo lectura) | Con `id` → Victor; sin `id` → Juan; demo → archivo propio. **Contradicción de requisitos** resuelta conservando la función de Juan y la protección de Victor (nunca una orden fija) | `cliente-real`, `sprint3-semana2-juan`, `budget-*` |
| C-09 | `app/(cliente)/cliente.tsx` | Lanzador + botón Notificaciones (fase 3.7) + aviso de perfil en AppScreen | Panel real (Juan 8996b85) sin AppScreen; vehículos con error → `[]` | Panel de Juan + `ClientProfileNotice` + botón `client-notifications-open` + vehículos con error = «No disponible» (no «0») | `views-accessibility`, `sprint3-semana1-juan`, `client-notifications-*-phase37`, Firefox 24 y 11 |
| C-10 | `mappers/vehicle.mapper.ts` | `parseContractId` (acepta texto decimal exacto en formato heredado), rechazo de alias contradictorios | Leo e33c215: IDs enteros y año/kilometraje presentes también en formato heredado | Regla de Leo (el contrato MS2 entrega enteros; el mapper solo procesa HTTP) + `parseContractId` y alias contradictorios de Victor; alias de propietario numéricos | `mapper-ids-dates-nulls`, `legacy-ids-phase37`, `vehicle-*` |
| C-11 | `app/(*)/_layout.tsx` | `RoleGuard` + Stack sin cabecera; retorno por `BackButton` + `route-registry` (AUD-02, 26-nov) | `RoleStack` (Victor 45d2e90, 7-nov): cabecera nativa «‹ Volver» → siempre al inicio | Layouts de Victor. RoleStack duplicaba el retorno y contradecía la resolución por ruta padre. `RoleStack.tsx` se conserva sin uso; ninguna prueba depende de él | `navigation-deep-links`, Firefox `*-retorno-unico` |
| C-12 | `app/_layout.tsx` | `hydrateSession` (solo local; brecha anotada en SCRUM-158) | Javier 0d375de: `restoreSession` (valida con `/auth/me`) | Javier | `auth-session`, `navigation-deep-links` (stub de harness) |
| C-13 | `components/vehicles/VehicleDetailScreen.tsx` | Error de órdenes separado (`ordersError`) | Lo mismo (`ordersErrorMessage`, «Reintentar órdenes») | Implementación equivalente de Juan (más textos/a11y); se eliminó la variable duplicada de Victor | `http-500-client-states`, `order-client-scope`, `sprint3-semana1-juan` |
| C-14 | `test-utils/index.ts` | Matcher propio eliminado (c0b9bda: se usa el de expo-router) | Matcher propio basado en `getCurrentTestPathname` | Victor; se conserva `getCurrentTestPathname` y el `renderRouterWithProviders` async de Develop | `test-utils`, todas las de rutas |
| C-15 | `services/notifications.service.ts`, `admin-dashboard.service.ts` | Bandeja Cliente contrato 3.1.0 | `getNotices()` (4 endpoints MS2/MS3), `getAdminSummary()` (Javier) | Fusión automática; ambas APIs conviven. `getAdminSummary`/`getNotices` **no tienen consumidor en la UI**; `getAdminSummary` lee solo la primera página de `/ordenes`, `/vehiculos` y `/presupuestos`: no debe conectarse a la UI sin paginar (09) | `notifications.service`, `admin-services-integration` |
| C-16 | `package.json`, `package-lock.json` | Versiones Expo 58.0.26+; eslint en dependencies | Versiones menores; eslint en devDependencies; scripts `smoke:api`, `verify:integration-build` | Versiones de Victor (luego candidata 58.1), eslint en devDependencies, scripts de Javier. Lock de Victor/candidata regenerado con `npm install --package-lock-only` (solo cambian flags `dev`) | `npm ci`, doctor |
| C-17 | `scripts/verify-integration-build.mjs` | — | Busca `localhost`/`10.0.2.2`/`127.0.0.1` en todos los artefactos | Se descuenta solo el literal exacto `http://localhost:8081` (`expo/build/utils/getDevServer.native.js`, presente también en 58.0.26). Control negativo con `env.ts` mutado: falla | ejecución + control negativo |
| C-18 | `stores/authStore.ts` (`expireSession`) | `logout()` llama `advanceSession()` | `expireSession` sin `advanceSession()` | **Defecto de integración** corregido: `expireSession` invalida la generación. Prueba nueva + mutación (sin la línea, la prueba falla) | `auth-session` |

## Pruebas adaptadas (requisito preservado)

| Prueba | Original | Motivo | Evidencia | Equivalente/superior |
|---|---|---|---|---|
| `env-config`: «producción con su propia constante» y «respeta URLs absolutas» | Producción = Vercel; apiClient acepta URL absoluta | Vercel retirado (D-11, 76eb491); URL absoluta saltaría la Gateway (56790a3) | `env.ts`, `.env.example` | Producción = Kubero y ≠ Vercel; rechazo de absolutas (Javier); nueva aceptación del proxy |
| `mecanico-real` | Botones «Ver órdenes asignadas», «Inventario» | Etiquetas del panel real de Develop | `views-accessibility` (Juan) | Mismas rutas destino verificadas |
| `http-500-client-states`, `order-client-scope` | Textos «No se pudieron consultar las órdenes.», botón «Reintentar» | Textos y etiqueta «Reintentar órdenes» de Juan | `VehicleDetailScreen` | Mismo requisito: error ≠ vacío, reintento recupera |
| `legacy-ids-phase37` | Acepta `id: '12'` en formato heredado | Contrato MS2 entrega enteros (C-10) | `mapper-ids-dates-nulls` (Leo) | Acepta `id: 12`, **rechaza** `'12'`; rechazos y contradicciones intactos |
| `hardcoded-figures-detection` (control positivo) | Cifras demo en `cliente.tsx`/`mecanico.tsx` | Demo extraído (C-06) | archivos `components/demo/*` | Control sobre los 3 archivos demo, todos con `ENV.USE_DEMO_DATA ?` |
| `microservices-audit` (Javier) | Lista exacta de `EXPO_PUBLIC_*` | Falta `EXPO_PUBLIC_DEMO_WORKFLOW` (Victor), flag público | `.env.example` | Lista completa, sin secretos |
| `vehicle-list-integration` | `getOrders` 1 (Victor) / 4 (Develop) | Paneles reales: Cliente 1 + Mecánico 1 + Admin 1; avisos derivados simulados en la prueba | conteo de consultas por panel | 3, con justificación en la prueba |
| `sprint3-semana1-juan` (`VehicleListScreen`) | Mock de `getMyVehicles` | La pantalla pagina con `getVehiclesPage` (Victor) | `VehicleListScreen.tsx` | Mismos datos nulos/extensos verificados |
| `views-accessibility` | Mock `USE_DEMO_DATA: true` (Victor) | Las pruebas de Juan describen los paneles reales | C-05, C-09 | Demo cubierto en `cliente-portal-figures` |
| `cliente-real` (sin `id`) | Error «falta id», sin consultas | C-08 | `BudgetDetailScreen` | Sin orden fija ni `OT-00124`; nueva prueba: solo consulta órdenes devueltas |
| `navigation-deep-links` | Stub de `hydrateSession` | El arranque usa `restoreSession` (C-12) | `app/_layout.tsx` | Stub adicional; casos idénticos |
| `order-functional` | Llamadas exactas por rol | Paneles reales consultan `/ordenes` (+`/vehiculos` Cliente) tras el perfil MS2 | AUD-05 + Juan | Secuencia completa: `post /clientes/perfil`, panel, detalle |

Combinadas sin pérdida: `notifications.service.test` (pruebas de Victor + `getNotices` de Develop),
`admin-services-integration` (`afterEach` de Victor + `getAdminSummary`), `order-view-states`
(forma `it.each` de Develop, mismos mensajes 500/503).

**Pruebas nuevas:** `deploy-config.test.ts` (5), `auth-session` «invalida la generación…» (1),
`cliente-real` «sin identificador consulta solo las órdenes devueltas» (1).
**Pruebas eliminadas: ninguna.**
