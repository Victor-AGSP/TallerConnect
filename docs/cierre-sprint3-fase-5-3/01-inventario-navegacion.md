# 01 — Inventario de navegación «Atrás» por ruta

Rama `fix/sprint3-qa-navegacion-fase-5-3` (base `origin/main` 5a64b61). Inventario obtenido de `src/app/` (31 rutas + 5 layouts), `src/components/layout/`, `src/components/common/` y los componentes de pantalla que cada ruta renderiza, buscando `BackButton`, `router.back()`, `canGoBack()`, `router.replace()`, `router.push()`, `headerShown`, `headerLeft`, `navigation.goBack()`, `BackHandler` y los textos «Atrás»/«Volver».

## Hallazgos estructurales

- Los cuatro layouts de grupo (`(auth)`, `(cliente)`, `(mecanico)`, `(admin)`) y el raíz usan `Stack` con `headerShown: false`: no hay cabecera nativa ni `headerLeft` activos.
- El único control de retorno compartido es `BackButton`, renderizado por `AppScreen` salvo `showBack={false}`. Antes de la corrección quedaba dentro del `ScrollView`, por lo que se desplazaba con el contenido.
- `OrderDetailScreen` y `VehicleDetailScreen` pasaban `showBack={false}` en sus estados de contenido y error y añadían botones «Volver»/«Volver a vehículos» al final de la página; en el estado de carga sí mostraban el botón superior (el control aparecía y desaparecía).
- `BudgetDetailScreen` y `DemoBudgetDetailScreen` mostraban a la vez «‹ Atrás» arriba y «Volver al inicio» abajo.
- `src/components/layout/RoleStack.tsx` define un segundo sistema («‹ Volver» en `headerLeft`) pero **no tiene consumidores**: es código muerto. No se elimina en esta fase (regla del proyecto: no borrar archivos sin autorización); se propone su retirada en `12-pendientes-reales.md`.
- No existe ningún `BackHandler` ni `navigation.goBack()` en `src/`: el botón o gesto Atrás de Android lo resuelve el `Stack` nativo, que hace lo mismo que `router.back()`.

## Matriz por ruta

| # | Ruta | Rol | Tipo | Componente | Navegación antes | Destino sin historial | Problema | Corrección aplicada | Prueba (`__tests__/back-navigation-unified.test.tsx` salvo indicación) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `/login` | — | Autenticación | (auth)/login.tsx | Sin Atrás (correcto) | — | — | Sin cambio | login sin retroceso artificial |
| 2 | `/` | — | Redirección | index.tsx | Sin UI | — | — | Sin cambio | — |
| 3 | `/cliente` | Cliente | Principal | cliente.tsx | Sin Atrás (correcto) | — | — | Sin cambio | inicio del cliente |
| 4 | `/mis-vehiculos` | Cliente | Listado | VehicleListView→AppScreen | Atrás superior dentro del scroll | /cliente | Se desplazaba con el contenido | Atrás fijo fuera del ScrollView | cliente en /mis-vehiculos |
| 5 | `/vehiculos` | Cliente | Listado | VehicleListScreen→AppScreen | Atrás superior dentro del scroll | /cliente | Se desplazaba con el contenido | Atrás fijo | cliente en /vehiculos |
| 6 | `/vehiculos/[id]` | Cliente | Detalle dinámico | VehicleDetailScreen | SIN Atrás superior; «Volver a vehículos» al pie (y en error) | /mis-vehiculos | Inconsistente: había que desplazarse hasta el final | Atrás superior fijo; botones inferiores eliminados; fallback por rol conservado | contenido cargado / error / sin historial / con historial |
| 7 | `/ordenes/[id]` | Cliente | Detalle dinámico + evidencias | OrderDetailScreen | SIN Atrás superior; «Volver» al pie tras evidencias (y en error) | /cliente | Inconsistente: retorno solo al final de página extensa | Atrás superior fijo; «Volver» eliminados; fallback al inicio conservado | contenido cargado / error / sin historial / con historial |
| 8 | `/mis-ordenes/[id]` | Cliente | Detalle dinámico + evidencias | OrderDetailView→AppScreen | Atrás superior dentro del scroll | /cliente | Se desplazaba con el contenido | Atrás fijo | contenido cargado / sin historial |
| 9 | `/mis-ordenes/[id]/presupuesto` | Cliente | Presupuesto + decisión | OrderBudgetView→AppScreen | Atrás superior dentro del scroll; «Volver» de confirmación | /mis-ordenes/[id] | Se desplazaba con el contenido | Atrás fijo; «Volver» de confirmación conservado (cancela la confirmación, no navega) | cliente en …/presupuesto; budget-views-integration |
| 10 | `/presupuesto` | Cliente | Presupuesto reciente | BudgetDetailScreen / DemoBudgetDetailScreen | Atrás superior + «Volver al inicio» al pie (duplicado) | /cliente | Duplicidad de controles de retorno | «Volver al inicio» inferior eliminado (real y demo); CTA de estado vacío demo conservada | cliente en /presupuesto |
| 11 | `/notificaciones` | Cliente | Listado | ClientNotificationsScreen→AppScreen | Atrás superior dentro del scroll | /cliente | Se desplazaba con el contenido | Atrás fijo | cliente en /notificaciones; client-notifications-route-phase37 |
| 12 | `/mecanico` | Mecánico | Principal | mecanico.tsx | Sin Atrás (correcto) | — | — | Sin cambio | inicio del mecanico |
| 13 | `/vehiculos-asignados` | Mecánico | Listado | VehicleListView→AppScreen | Atrás superior dentro del scroll | /mecanico | Se desplazaba con el contenido | Atrás fijo | mecanico en /vehiculos-asignados |
| 14 | `/vehiculos` | Mecánico | Listado | VehicleListScreen→AppScreen | Atrás superior dentro del scroll | /mecanico | Se desplazaba con el contenido | Atrás fijo | mecanico en /vehiculos |
| 15 | `/vehiculos/[id]` | Mecánico | Detalle dinámico | VehicleDetailScreen | SIN Atrás superior; «Volver a vehículos» al pie | /vehiculos-asignados | Inconsistente | Atrás superior fijo; inferiores eliminados | contenido cargado / sin historial / historial + router.back |
| 16 | `/ordenes` | Mecánico | Listado | (mecanico)/ordenes/index→AppScreen | Atrás superior dentro del scroll | /mecanico | Se desplazaba con el contenido | Atrás fijo | mecanico en /ordenes |
| 17 | `/ordenes/[id]` | Mecánico | Detalle dinámico + bitácora + evidencias | OrderDetailScreen | SIN Atrás superior; «Volver» al pie | /mecanico | Inconsistente | Atrás superior fijo; «Volver» eliminados | contenido cargado / error / sin historial |
| 18 | `/ordenes-asignadas/[id]` | Mecánico | Detalle dinámico + evidencias | OrderDetailView→AppScreen | Atrás superior dentro del scroll | /mecanico | Se desplazaba con el contenido | Atrás fijo | contenido cargado / sin historial |
| 19 | `/ordenes/[id]/presupuesto` | Mecánico | Presupuesto (lectura/gestión) | OrderBudgetView→AppScreen | Atrás superior dentro del scroll | /ordenes/[id] | Se desplazaba con el contenido | Atrás fijo | mecanico en …/presupuesto |
| 20 | `/inventario` | Mecánico | Inventario (pestañas) | InventoryScreen→AppScreen | Atrás superior dentro del scroll; «Volver a proveedores» interno | /mecanico | Se desplazaba con el contenido | Atrás fijo; «Volver a proveedores» conservado (cierra la ficha dentro de la pestaña, no navega) | mecanico en /inventario |
| 21 | `/administrador` | Administrador | Principal | administrador.tsx | Sin Atrás (correcto) | — | — | Sin cambio | inicio del administrador |
| 22 | `/vehiculos` | Administrador | Listado | VehicleListView→AppScreen | Atrás superior dentro del scroll | /administrador | Se desplazaba con el contenido | Atrás fijo | administrador en /vehiculos |
| 23 | `/vehiculos/[id]` | Administrador | Detalle dinámico | VehicleDetailScreen | SIN Atrás superior; «Volver a vehículos» al pie | /vehiculos | Inconsistente | Atrás superior fijo; inferiores eliminados | contenido cargado / error / sin historial |
| 24 | `/ordenes` | Administrador | Listado | (admin)/ordenes/index→AppScreen | Atrás superior dentro del scroll | /administrador | Se desplazaba con el contenido | Atrás fijo | administrador en /ordenes |
| 25 | `/ordenes/[id]` | Administrador | Detalle dinámico + evidencias | OrderDetailView→AppScreen | Atrás superior dentro del scroll; «Volver» de confirmación en OrderAdminTools | /ordenes | Se desplazaba con el contenido | Atrás fijo; «Volver» de confirmación conservado | contenido cargado / sin historial |
| 26 | `/ordenes/[id]/presupuesto` | Administrador | Presupuesto (gestión) | OrderBudgetView→AppScreen | Atrás superior dentro del scroll | /ordenes/[id] | Se desplazaba con el contenido | Atrás fijo | administrador en …/presupuesto |
| 27 | `/inventario` | Administrador | Inventario (pestañas) | InventoryScreen→AppScreen | Atrás superior dentro del scroll | /administrador | Se desplazaba con el contenido | Atrás fijo | administrador en /inventario |
| 28 | `/repuestos` | Administrador | Listado + formulario | SparePartListView→AppScreen | Atrás superior dentro del scroll; «Cancelar» de formulario | /administrador | Se desplazaba con el contenido | Atrás fijo; «Cancelar» conservado | administrador en /repuestos; historial |
| 29 | `/repuestos/[id]` | Administrador | Detalle dinámico + formularios | PartDetailScreen→AppScreen | Atrás superior dentro del scroll; «Cancelar» de edición/eliminación | /repuestos | Se desplazaba con el contenido | Atrás fijo; «Cancelar» conservado | administrador en /repuestos/4; historial |
| 30 | `/proveedores` | Administrador | Listado + formulario | SupplierListView→AppScreen | Atrás superior dentro del scroll | /administrador | Se desplazaba con el contenido | Atrás fijo | administrador en /proveedores |
| 31 | `/proveedores/[id]` | Administrador | Detalle dinámico + formularios | SupplierDetailView→AppScreen | Atrás superior dentro del scroll | /proveedores | Se desplazaba con el contenido | Atrás fijo | administrador en /proveedores/4 |

Con historial, el destino es siempre la pantalla anterior real (`router.back()`), igual que el botón físico.

## Controles «Volver»/«Cancelar» conservados por ser funcionalmente distintos

| Componente | Texto | Función | Motivo |
|---|---|---|---|
| `OrderBudgetView` | Volver | Sale de la confirmación de aprobar/rechazar y regresa al formulario | Cancela una operación de negocio; no navega |
| `OrderAdminTools` | Volver | Sale de la confirmación administrativa | Cancela una confirmación |
| `MechanicUpdatePanel` | Volver (alerta) | Opción del diálogo de cambios no guardados | Preserva la confirmación de descarte |
| `InventoryScreen` | Volver a proveedores | Cierra la ficha de proveedor dentro de la pestaña | Estado interno de la pantalla |
| `PartManagement`, formularios de vehículo/proveedor | Cancelar | Descarta el formulario | Descartar cambios |
| `DemoBudgetDetailScreen` (estado vacío, solo modo demo) | Volver al inicio | Acción del `EmptyState` | CTA de estado vacío, no control de pie de página |

Recuento: 31 rutas inspeccionadas (26 secundarias, 3 inicios de rol, login e índice). 6 rutas presentaban la inconsistencia (sin Atrás superior o con retorno duplicado) y se corrigieron; las 26 secundarias reciben además el botón fijo fuera del contenido desplazable.
