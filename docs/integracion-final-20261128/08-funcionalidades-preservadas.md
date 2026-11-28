# 08 — Matriz de funcionalidades y evidencia

Comparación Victor (`ec3ad0b`) / origin/Develop (`128abcb`) / integración.
Evidencia: suites Jest (en verde en el HEAD final), Firefox con fixtures (F24 = fase 3.7,
F11 = contribuciones de Develop). **E** = equivalentes, **C** = complementarias,
**X** = contradictorias (resolución en 04).

| Área | Victor | Develop | Relación | Integración | Evidencia |
|---|---|---|---|---|---|
| Autenticación | Login, perfil auth/me, logout con limpieza verificable | Contrato auth/me (Leo), `restoreSession` al arrancar (Javier) | C | Ambas | `auth-*`, `auth-me-gateway-response`, F24 `*-login`, F11 `*-login-movil` |
| Sesiones | Generación de sesión, 401 tardío ignorado, `sessionIssue` | `expireSession` + mensaje (Javier) | C (defecto C-18) | Ambas + `advanceSession` en expiración | `auth-session`, `interceptors`, `notifications-safety-phase36` |
| Navegación | BackButton + route-registry, deep links, recarga, sin historial | RoleStack con «‹ Volver» | X (C-11) | Victor | `navigation-deep-links`, `route-registry`, F24 recargas, F11 `*-retorno-unico` |
| Roles / protección | RoleGuard por grupo, capacidades, recursos ajenos | RoleGuard base | E | Victor | `role-capabilities`, `order-role-access`, F24 |
| Panel Cliente | Lanzador + Notificaciones + aviso de perfil | Panel real con métricas, seguimiento y estados (Juan) | C (C-09) | Panel Juan + funciones Victor | `views-accessibility`, `sprint3-semana1-juan`, F11 `cliente-panel-real-develop`, F24 `cliente-notificaciones-ui` |
| Panel Mecánico | Lanzador | Panel real con métricas (Victor 886bb50 en Develop) | C (C-05) | Panel real | `views-accessibility`, `mecanico-real`, F11 |
| Panel Administrador | Resumen, avisos, estados de consulta | `getAdminSummary` (sin UI) | C | Ambas; `getAdminSummary` sin consumidor | `admin-query-states`, `admin-services-integration`, F11 `admin-panel-real-accesible` |
| Órdenes | Creación, asignación, estados, historial, cancelación, entrega, devolución, estados inciertos | `devuelto_en`/`devuelto_por_id`, equivalencia de estados, fechas (Leo) | C | Ambas | `order-lifecycle-*`, `mapper-ids-dates-nulls`, `order-status-equivalence`, `order-date-display`, F24 `admin-asignacion-conectada`, `mecanico-acciones` |
| Presupuestos | Creación/edición, repuestos, mano de obra, cantidades, precio manual (D-3), versionado (D-2), recuperación, 409/503 | Importes decimales (Leo), detalle Cliente sin `id` (Juan), modelos MS3 (Leo b35ffa6) | C + X (C-08) | Ambas | `budget-*`, `retry-budget-phase36`, `budget-amounts`, `ms3-gateway-response`, `sprint3-semana2-juan`, F24 `*-presupuesto*`, F11 `cliente-presupuesto-*` |
| Vehículos | Registro, edición, asociación, validación, patente duplicada, paginación | Nulos, textos extensos, contrato, patentes (Juan, Leo) | C + X (C-10) | Ambas, IDs estrictos | `vehicle-form`, `vehicle-*`, `plate-normalization`, `legacy-ids-phase37`, F24 `cliente-vehiculos` |
| Repuestos / inventario | Gestión, movimientos, ajustes, alertas, umbral contractual, claves de operación persistidas, sin duplicados | Estados vacíos (Juan) | C | Ambas | `inventory-*`, `parts-*`, `hardcoded-threshold`, F24 `admin-repuestos`, `admin-inventario` |
| Proveedores | CRUD/consulta con IDs validados | Modelo real (Leo b35ffa6) | C | Ambas | `providers.service`, `ms3-gateway-response`, F24 `admin-proveedores` |
| Evidencias | Revalidación MS4, visibilidad por rol | Errores MS4 (Juan), captura/panel (Javier dcd2f36) | C | Ambas | `evidence-*` |
| Notificaciones | Bandeja Cliente, paginación, conteos, marcado individual/global, 204, aislamiento por sesión | `getNotices()` de 4 endpoints (sin UI) | C | Ambas | `notifications-*`, `client-notifications-*-phase37`, F24 `cliente-notificaciones-ui` |
| Paginación | `useOffsetList`, `limite/desde`, validación estricta, deduplicación | — | — | Victor | `use-offset-list`, `ms2-pagination`, `pagination-phase36` |
| Resiliencia | Retry-After, cancelación, operaciones ambiguas | Sin reintento de cancelaciones (Javier) | C | Ambas | `retry-*`, `operation-outcome` |
| Accesibilidad | Encabezados, etiquetas | WCAG AA, SafeArea, teclado Android, red lenta (Juan) | C | Ambas | `views-accessibility`, `sprint3-semana3-juan`, F11 encabezados |
| Configuración | Separación de entornos, traza HTTP, demo con doble flag | Validación estricta de URL, mocks solo dev/test, timeouts | C + X (C-01, C-02) | Ambas + proxy Kubero | `env-config`, `runtime-adapters`, `deploy-config` |
| Dependencias | Expo 58.0.26 (doctor 19/20) | 58.0.23, eslint en dev | E | Expo 58.1 (20/20) | 06 |
| Pruebas | 1801 | Contratos, Windows, sprint 3 | C | 2007, 0 eliminadas | 07 |
| Despliegue | — | Kubero (rama aparte), verificación de bundle, smoke | C | Ambas | 05, `verify-integration-build` |

## Decisiones vigentes verificadas

| Decisión | Estado | Evidencia |
|---|---|---|
| D-1: el mecánico no edita presupuestos | `MECHANIC_EDITS_BUDGET: false` | `role-capabilities`; F24 `mecanico-presupuesto-lectura` (sin `budget-management` ni `budget-send`) |
| D-2: no inventar reglas de versionado | Sin cambios; Juan muestra la última versión del arreglo MS3 | `budget-*` |
| D-3: precio manual de repuestos | Sin cambios | `budget-parts-management` |
| D-4: sin consumo/liberación automáticos desde el frontend | La integración no añade llamadas de consumo/reserva/liberación | `git diff ec3ad0b HEAD -- src` revisado |
