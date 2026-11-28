# SCRUM-196 — Unificar texto de estado vacío entre pantallas

## Hallazgo y reproducción

Fase 5.0 detectó Sin vehículos frente a No hay vehículos para listas equivalentes; EMPTY_STATE_COPY no tenía consumidores. Nueva suite empty-state-catalog cambia el catálogo por sentinelas sintéticos y renderiza las rutas/consumidores reales, no un componente de catálogo aislado. Contra fuente anterior: **6 FAIL/1 PASS**, exit 1. Fallaban los seis consumidores de vehículos (tres roles, dos listas); la separación de error ya pasaba.

## Corrección aplicada

VehicleListView y VehicleListScreen consumen el mismo título; las tres rutas y la lista paginada usan el mensaje del mismo rol del catálogo existente. Sin vehículos conserva mensajes diferentes para Cliente, Mecánico y Administrador porque describen alcances diferentes. Órdenes, presupuestos, evidencias, repuestos y proveedores usan las entradas ya equivalentes del catálogo para evitar deriva de títulos/textos idénticos.

Se preservan mensajes de búsqueda/filtro sin coincidencias, recurso no encontrado, errores HTTP, carga, repuestos de un proveedor concreto y avisos con contexto específico. No se cambiaron endpoints, capacidades, filtros, navegación ni layout.

Archivos modificados (además de esta documentación/evidencias):

- src/app/(admin)/administrador.tsx
- src/app/(admin)/ordenes/index.tsx
- src/app/(admin)/vehiculos.tsx
- src/app/(cliente)/cliente.tsx
- src/app/(cliente)/mis-vehiculos.tsx
- src/app/(mecanico)/mecanico.tsx
- src/app/(mecanico)/vehiculos-asignados.tsx
- src/components/budgets/BudgetDetailScreen.tsx
- src/components/budgets/DemoBudgetDetailScreen.tsx
- src/components/evidence/OrderEvidenceList.tsx
- src/components/orders/OrderBudgetView.tsx
- src/components/parts/SparePartListView.tsx
- src/components/parts/SupplierDetailView.tsx
- src/components/parts/SupplierListView.tsx
- src/components/vehicles/VehicleDetailScreen.tsx
- src/components/vehicles/VehicleListScreen.tsx
- src/components/vehicles/VehicleListView.tsx
- __tests__/empty-state-catalog.test.tsx (nueva).

## Pruebas/resultados

**10 suites/197 PASS,0 FAIL**, exit 0: catálogo efectivo, vehículos, semanas 1/4 Juan, error≠vacío, permisos por rol, presupuestos, repuestos, evidencias e inventario. TypeScript exit 0; ESLint exit 0/0 errores/46 avisos previos. Diff de fuente/documentos sin errores de whitespace; logs preservados literalmente.

## Commit, límites y estado

Commit: `fix(SCRUM-196): unificar mensajes equivalentes de estados vacios`; SHA consultable con `git log -1 --format=%H -- __tests__/empty-state-catalog.test.tsx`, fijado en resumen final tras crearlo.

**Estado técnico final: COMPLETADA**, con validación global satisfactoria registrada en 05. Comprobación local con HTTP/servicios simulados, sin Android físico ni autenticación remota. Esas tareas no se reclasifican.

Comentario Jira: «Se conectó EMPTY_STATE_COPY a consumidores reales. Las dos listas de vehículos muestran el mismo título y mensaje por rol; otros estados equivalentes comparten catálogo. Se preservan error, carga, búsqueda y permisos. Seis contraejemplos fallaban antes;197 pruebas focalizadas pasan después, con tipos/lint sin errores. Ver evidencias SCRUM-196 y commit del resumen final». Jira no modificado.

## Referencia definitiva Fase 5.1

Commit independiente: `ec3832b504f71d8dd99d2e37cc76bcb5d9ed5613`. Validación global: [05-validacion-final.md](05-validacion-final.md). Sin cambios de Jira ni publicación.
