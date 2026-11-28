# 02 — Corrección: patrón único «‹ Atrás»

Rama `fix/sprint3-qa-navegacion-fase-5-3`, desde `origin/main` 5a64b61. Mejora solicitada por el responsable del proyecto tras la prueba Android del 28-11-2026; no es un ticket nuevo ni la tarea 113.

## Causa raíz

1. `AppScreen` renderizaba `BackButton` dentro del `ScrollView`: el control se desplazaba con el contenido y desaparecía en páginas largas.
2. `OrderDetailScreen` (rutas `/(cliente)/ordenes/[id]` y `/(mecanico)/ordenes/[id]`) y `VehicleDetailScreen` (`/vehiculos/[id]` de los tres roles) pasaban `showBack={false}` y añadían «Volver»/«Volver a vehículos» al final de la página, después de bitácora y evidencias.
3. `BudgetDetailScreen` y `DemoBudgetDetailScreen` (`/(cliente)/presupuesto`) duplicaban el retorno con «Volver al inicio» al pie.
4. En el inventario del Mecánico (`RealInventoryScreen`) las pestañas Repuestos/Proveedores se dibujaban por encima del `AppScreen` de la lista, de modo que «‹ Atrás» quedaba debajo de ellas (detectado por la verificación en Firefox, `top=72 px` frente a 12 px en el resto).

## Fuente única de verdad

`src/components/layout/BackButton.tsx` concentra texto («‹ Atrás»), posición (barra superior izquierda con `paddingHorizontal: spacing.lg`, `paddingTop: spacing.md`), tamaño (`minHeight: 40`, `hitSlop: 8`), estilo (bordes, `colors.surface`, tipografía 14/700 sin cambios), accesibilidad (`accessibilityRole="button"`, etiqueta «Atrás», sugerencia «Vuelve a la pantalla anterior», `testID="screen-back"`) y comportamiento:

- Con historial: `router.back()`, la misma operación que el botón o gesto Atrás de Android sobre el `Stack` nativo. No se intercepta `BackHandler`.
- Sin historial (enlace directo, arranque en frío, recarga web): `fallback` de la pantalla, aceptado solo si es `/(grupo-del-rol)/…` o una ruta sin grupo que pertenezca al rol (`isRoleScreen`); en otro caso, `getParentRoute` (pantalla ascendente del grupo o inicio del rol). Un fallback de otro rol se ignora.
- No se muestra en el inicio del rol ni fuera de un grupo de rol (login, índice).

`AppScreen` lo renderiza **fuera del `ScrollView`**, dentro de `SafeAreaView` (bordes top/left/right/bottom) y de `KeyboardAvoidingView`, y admite `backFallback` para el destino por pantalla.

## Cambios por archivo

| Archivo | Cambio |
|---|---|
| `src/components/layout/BackButton.tsx` | Prop opcional `fallback` con validación de grupo; barra contenedora fija; sin `marginBottom` |
| `src/components/layout/AppScreen.tsx` | Botón fuera del `ScrollView`; prop `backFallback`; documentación de `showBack` |
| `src/components/orders/OrderDetailScreen.tsx` | Quita `showBack={false}` y los dos «Volver»; `backFallback` = inicio del rol (comportamiento previo conservado) |
| `src/components/vehicles/VehicleDetailScreen.tsx` | Quita `showBack={false}` y «Volver a vehículos» (contenido y error); `backFallback` = listado del rol (`/mis-vehiculos`, `/vehiculos-asignados`, `/vehiculos`), como antes |
| `src/components/budgets/BudgetDetailScreen.tsx` | Quita «Volver al inicio» inferior (duplicado de «‹ Atrás»), `useRouter` y estilo sin uso |
| `src/components/budgets/DemoBudgetDetailScreen.tsx` | Quita «Volver al inicio» inferior; conserva la acción del estado vacío |
| `src/components/inventory/InventoryScreen.tsx` | «‹ Atrás» encima de las pestañas; las vistas internas no repiten el botón |
| `src/components/parts/SparePartListView.tsx`, `SupplierListView.tsx`, `SupplierDetailView.tsx` | Prop opcional `showBack` reenviada a `AppScreen` (por defecto, visible) |

Sin cambios de dependencias, Expo, tema, tipografía, paleta ni layouts de Expo Router.

## Controles que no se eliminaron

«Reintentar», «Cancelar» de formularios, «Volver» de las confirmaciones de presupuesto (`OrderBudgetView`) y de administración (`OrderAdminTools`), la opción «Volver» del diálogo de cambios no guardados (`MechanicUpdatePanel`) y «Volver a proveedores» dentro de la pestaña de inventario. Ninguno navega hacia atrás: cancelan una confirmación, descartan un formulario o cambian estado interno.

## Pruebas

- Nueva `__tests__/back-navigation-unified.test.tsx`: 54 casos sobre el árbol real `src/app` (solo se sustituye el adaptador HTTP). **Contra el código anterior: 37 fallan, 17 pasan; con la corrección: 54/54.** Resultados por caso en `evidencias/navegacion-antes-despues.json`.
- `__tests__/cliente-navigation-flow.test.tsx`: los 5 casos que pulsaban los botones inferiores eliminados ahora pulsan `screen-back` con los mismos destinos esperados (12/12).
- Firefox 160 real, viewport 390×844, fixtures solo-loopback: 20/20 (`evidencias/navegador-firefox/`). Entrada y final de página con el botón en `top=12 px`, también tras desplazar hasta 1364 px.

Cobertura de los 20 puntos solicitados: presencia (26 rutas), ausencia de inferiores redundantes y de duplicados (`expectSingleTopBack`), inicios y login sin retroceso, accesibilidad (rol, etiqueta, texto), Cliente/Mecánico/Administrador, rutas dinámicas, retorno desde presupuesto, detalle de orden, evidencias (detalles con `order-evidence-list`), detalle de vehículo, inventario, proveedores y repuestos, fallback sin historial (15 casos), protección entre roles (fallback ajeno ignorado; `getRouteSegments` en el grupo del rol), protección contra regreso al login (`canGoBack() === false` tras iniciar sesión), modales/formularios (controles conservados; `budget-views-integration` sigue verde) y SafeArea/scroll (botón fuera del `ScrollView`, primer control de la pantalla).

## Límites

Jest y Firefox no son Android: no acreditan el gesto físico, el recorte real de SafeArea ni el teclado nativo. La guía `13-guia-manual-exacta-android.md` lista las comprobaciones físicas. Si el APK de Juan se generó antes de esta rama, no representa la versión candidata y deberá regenerarse después de integrar estos commits.
