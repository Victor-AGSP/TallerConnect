# Auditoría integral de TallerConnect (2026-11-26)

- **Rama:** `Victor`. Fase 1: `3704c78` → `ebf074c`. Fase 2: `ebf074c` → `c1cad5d` más el commit de este informe. No se hizo push ni merge.
- **Contrato:** OpenAPI del gateway `https://api-tallerconnect.inf.uct.cl/openapi.json` (3.1.0). `/api/health/servicios`: MS1–MS4 en `ok`, con un 503 transitorio observado una vez.

| Documento | Contenido |
|---|---|
| [matriz-endpoints.md](matriz-endpoints.md) | 94 endpoints con evidencia separada: OpenAPI, gateway, cliente HTTP, pantalla, mocks y real. |
| [decisiones-pendientes.md](decisiones-pendientes.md) | D-1 a D-8. |
| [plan-validacion-qa.md](plan-validacion-qa.md) | Plan de validación autenticada real. |
| [propuesta-dependencias.md](propuesta-dependencias.md) | Los 7 paquetes de Expo. |
| [cierre-fase-2-5.md](cierre-fase-2-5.md) | **Fase 2.5:** estado de Git, deuda AUD-13 a AUD-21, riesgos, ESLint, evaluación de Expo y revisión de pruebas. |
| [validacion-manual.md](validacion-manual.md) | Guía manual web y Android por rol. **No ejecutada.** |
| [handoff-codex.md](handoff-codex.md) | Entrega para la auditoría independiente. |

> **Actualización (Fase 2.5, `85b37fa`):** D-1 está **deshabilitada** (`ROLE_CAPABILITIES.MECHANIC_EDITS_BUDGET = false`): el mecánico ve el presupuesto en solo lectura. Donde este README dice que el mecánico edita el presupuesto, describe la capacidad implementada, que hoy está apagada. Cifras al cierre: Jest 1611, regresión 1143. La rama `chore/expo-58.1` deja Expo Doctor en 20/20 sin integrarse.

---

## 1. Resumen ejecutivo

**Antes de la auditoría**, la app era casi solo de lectura:
- Ninguna pantalla creaba órdenes, asignaba mecánicos, cambiaba estados, entregaba vehículos ni cancelaba órdenes.
- No había alta ni edición de vehículos, repuestos o proveedores.
- No se podían armar presupuestos ni gestionar stock.
- Los listados de órdenes y vehículos mostraban solo los primeros 50 registros, sin avisar.
- El Cliente nunca preparaba su perfil de MS2, requisito del contrato antes de usar vehículos.
- La navegación expulsaba al usuario al recargar o abrir un enlace directo, y las pantallas internas no tenían retorno.

**Ahora**, con 16 commits atómicos:
- **Ciclo completo de la orden según el contrato:** creación, asignación y reasignación, reserva de repuestos (4→5), lista (5→6), entrega (6→7), cancelación solicitada por el Cliente y confirmada por el Administrador, devolución e historial.
- **Presupuesto con repuestos:** borrador, ítems, stock, versiones, envío y reintento de la coordinación con MS2.
- **Vehículos:** registro y edición por el Cliente.
- **Inventario:** alta, edición y eliminación de repuestos; búsqueda y filtro de servidor; stock y compromisos; ingresos y ajustes idempotentes; historial; alertas y umbral general.
- **Proveedores:** alta, edición, eliminación y búsqueda.
- **Paginación** completa en MS2.
- **Navegación** por URL corregida y retorno en todas las pantallas internas.

**Pruebas:**
- Jest pasó de 1455 a **1610**. La regresión pasó de 987 a **1142**.
- `tsc` sin errores. Lint sin errores y con las mismas 46 advertencias de partida.
- Las exportaciones web y Android funcionan.

**Riesgo principal:** **nada está validado en real con autenticación** porque no existen cuentas QA. Todo está validado con mocks: el cliente HTTP real con interceptores y un adaptador de red simulado, o con servicios simulados. Hay tres decisiones de negocio pendientes que afectan a lo implementado: D-1, D-2 y D-4.

---

## 2. Inventario de hallazgos

**Leyenda de estado:**
- **Validado con mocks:** implementado y probado con mocks.
- **Real bloqueado:** la validación autenticada real está bloqueada por falta de acceso.
- **Decisión pendiente:** depende de una decisión de negocio que aún no se toma.

| ID | Problema | Criticidad | Causa raíz | Solución | Estado | Evidencia |
|---|---|---|---|---|---|---|
| AUD-01 | Una recarga o un enlace directo a una URL que existe en varios grupos expulsaba al usuario a su inicio. | P1 | Sin grupo explícito, Expo Router resuelve la URL al primer grupo que la declara, y el `RoleGuard` de ese grupo redirigía. | `RoleGuard` abre la misma pantalla en el grupo del rol, usando `route-registry`, que una prueba verifica contra `src/app`. | Validado con mocks; real bloqueado | `navigation-deep-links`: 7 de 11 fallan sin el cambio. `4912b1b` |
| AUD-02 | Las pantallas internas no tenían retorno. | P1 | `headerShown: false` y `AppScreen` sin «Atrás». | `BackButton` con destino de reserva cuando no hay historial. | Validado con mocks | `59dd291` |
| AUD-03 | El presupuesto era de solo lectura: no se podían agregar repuestos. | P1 | Los servicios existían sin pantalla. | `BudgetManagementPanel`, `budget-draft` y `inventory.service`. | Validado con mocks; decisión pendiente (D-1) | `06e76ac` |
| AUD-04 | Las notificaciones usaban `…/leida` y POST `leer-todas`. | P2 | Rutas anteriores al contrato. | PATCH `…/leer` y PATCH `…/leer-todas`. | Validado con mocks | `/notificaciones/1/leida` → 404. `8e8941d` |
| AUD-05 | El Cliente no preparaba su perfil de MS2. | **P0** | Faltaba `POST /clientes/perfil` tras el login. Según el contrato, sin él «vehículos responde 404». | `client-profile.service` desde `authStore.login`. Es idempotente y no invalida la sesión si falla. | Validado con mocks | `fb43f57`, `3f48c43` |
| AUD-06 | No había pantallas para el ciclo de la orden. | P1 | Los servicios no estaban conectados y faltaban 8 clientes HTTP. | `order-lifecycle.service`, `OrderLifecyclePanel` y `OrderAdminTools`. | Validado con mocks; real bloqueado | `de722a7` (+35 pruebas) |
| AUD-07 | Los listados de MS2 se truncaban en 50 registros. | P1 | No se enviaba `limite`/`desde`. MS2 devuelve un arreglo sin total y las vistas filtran en el cliente. | `getAllMs2Pages`: límite de 100 por página, recorre todas las páginas y, si supera el tope, da error en vez de truncar. | Validado con mocks | `71b75b5` |
| AUD-08 | No había alta ni edición de vehículos. | P1 | Los servicios existían sin pantalla. | `VehicleForm`, solo para el Cliente según el contrato. | Validado con mocks | `68f6488` |
| AUD-09 | Repuestos, inventario y proveedores eran de solo lectura. | P1 | Servicios sin pantalla y sin cliente HTTP para el stock. | `PartManagement` y la ruta `/(admin)/repuestos/[id]`. | Validado con mocks; precios bloqueados por backend (D-3) | `faf4a91` (+20) |
| AUD-10 | El panel consideraba «stock bajo» cualquier `stock <= 5`. | P2 | Umbral inventado en el frontend. | Usa solo `bajo_umbral` de MS3. | Validado con mocks | `66fe845` (la prueba falla sin el cambio) |
| AUD-11 | El contrato y la restricción previa no coinciden en la edición del presupuesto por el mecánico. | P2 | Ver D-1. | Flag reversible `ROLE_CAPABILITIES`. | Decisión pendiente | `011493e` |
| AUD-12 | Un 503 de coordinación al enviar el presupuesto no tenía salida. | P2 | Faltaba `…/envio-inicial/aplicacion`. | Botón «Reintentar aplicación». | Validado con mocks | `171eb61` |
| AUD-13 | 7 paquetes de Expo están desalineados. | P3 | Expo publicó versiones nuevas del SDK 58. | [Propuesta](propuesta-dependencias.md) | Requiere autorización | `expo-doctor` |
| AUD-14 | `GET /notificaciones` envía `role`, que no está en el contrato. | P3 | El adaptador es anterior al contrato. | Usar `solo_no_leidas`, `limite` y `offset`. | Pendiente | Contrato |
| AUD-15 | El ping de conectividad hace `GET /api` (responde 307). | P3 | — | Usar `/api/health`. | Pendiente | Sondeo |
| AUD-16 | La patente se convierte a mayúsculas y hay estados que no existen en MS2. | P3 | Código compartido. | D-6 y D-7. | Decisión pendiente | Código |
| AUD-17 | Al recargar, se pierde el aviso «reintentar aplicación» del envío. | P3 | Es estado local del panel. | Consultar `GET …/envio-inicial` al abrir el presupuesto. | Pendiente | — |

---

## 3. Matriz de endpoints

Ver [matriz-endpoints.md](matriz-endpoints.md).

- **Resumen:** 54 implementados sin validación real, 2 parciales, 17 no implementados, 21 que no aplican al frontend y 0 con error de integración.
- **Qué prueba un 401:** que el gateway publica la ruta GET, ya que el gateway responde 404 a rutas inexistentes antes de autenticar. No prueba que la integración funcione.

---

## 4. Matriz de funcionalidades por rol

**Leyenda:**
- **Con mocks:** implementada y validada con mocks.
- **Sin acceso:** bloqueada por falta de acceso (no hay cuentas para validar en real).
- **Backend:** bloqueada por backend.
- **Decisión:** pendiente de decisión de negocio.
- **No impl.:** no implementada.

| Funcionalidad | Cliente | Mecánico | Administrador | Estado |
|---|---|---|---|---|
| Login y sesión (401 cierra la sesión, 403 no) | ✔ | ✔ | ✔ | Con mocks; sin acceso |
| Perfil Cliente de MS2 tras el login | ✔ | — | — | Con mocks |
| Registrar y editar vehículo | ✔ | — | — | Con mocks |
| Listar vehículos (completo, paginado) | Los suyos | Asignados | Todos | Con mocks |
| Crear orden desde un vehículo | — | — | ✔ | Con mocks |
| Asignar o reasignar mecánico | — | — | ✔ | Con mocks |
| Historial de estados | ✔ | ✔ | ✔ | Con mocks |
| Reservar repuestos e iniciar reparación (4→5) | — | — | ✔ | Con mocks |
| Marcar la orden como lista (5→6) | — | Solo el asignado | — | Con mocks |
| Registrar entrega (6→7) | — | — | ✔ | Con mocks |
| Solicitar cancelación | ✔ (estados 1–3) | — | — | Con mocks |
| Confirmar cancelación y registrar devolución | — | — | ✔ | Con mocks |
| Bitácora y evidencias | Ver | Registrar | Ver | Con mocks (fases anteriores) |
| Crear o editar presupuesto y repuestos del presupuesto | — | Solo lectura (D-1 deshabilitada) | ✔ | Con mocks; Decisión (D-1) |
| Enviar presupuesto y reintentar la aplicación | — | — | ✔ | Con mocks |
| Aprobar o rechazar presupuesto | ✔ | — | — | Con mocks |
| Gestionar repuestos (CRUD, búsqueda, filtro) | — | Consulta | ✔ | Con mocks |
| Stock, movimientos, alertas y umbral | — | Consulta (`/inventario`) | ✔ | Con mocks |
| Precio de catálogo del repuesto | — | — | — | Backend (D-3) |
| Consumo y liberación de repuestos | — | — | — | Decisión (D-4) |
| Gestionar proveedores | — | — | ✔ | Con mocks |
| Bandeja de notificaciones | — | — | Lectura en el panel | Parcial |
| Registro público de Cliente | — | — | — | No impl. (D-8) |
| Nuevas atenciones y capacidad | — | — | — | No impl. (D-5) |

---

## 5. Estado del ciclo completo de la orden

Estados oficiales de MS2: 1 Recibido · 2 Esperando diagnóstico · 3 Esperando aprobación · 4 Esperando repuestos · 5 En reparación · 6 Listo · 7 Entregado · 8 Cancelado. Los estados 7 y 8 son terminales.

| Transición | Operación del contrato | Rol | Frontend |
|---|---|---|---|
| — → 1 | `POST /ordenes` (409 si ya hay una orden activa) | Admin | ✔ AUD-06 |
| 1 → 2 | `PUT /ordenes/{id}/mecanico` | Admin | ✔ AUD-06 |
| 2 → 3 | `POST /presupuestos/{id}/versiones/{n}/envio` | Admin | ✔ AUD-03 y AUD-12 |
| 3 → 4/5/8 | `POST …/decision` (MS3 coordina con MS2) | Cliente | ✔ (fase previa) |
| 4 → 5 | `POST /inventario/ordenes/{id}/disponibilidad` | Admin | ✔ AUD-06 |
| 5 → 6 | `PATCH /ordenes/{id}/estado` | Mecánico asignado | ✔ AUD-06 |
| 6 → 7 | `POST /ordenes/{id}/entrega` | Admin | ✔ AUD-06 |
| Cancelación | `POST …/cancelacion` (Cliente) y luego `POST …/cancelacion/confirmacion` (Admin) | Cliente y Admin | ✔ AUD-06 |
| Cancelado → devolución | `POST /ordenes/{id}/devolucion` | Admin | ✔ AUD-06 |

El PATCH genérico solo se usa en 5→6, porque es el único par sin operación propia. El contrato responde 409 al PATCH en los demás pares. No se inventaron estados ni transiciones.

---

## 6. Funcionalidades implementadas (fase 2)

| Funcionalidad | Hallazgo |
|---|---|
| Perfil Cliente de MS2 | AUD-05 |
| Ciclo de la orden | AUD-06 |
| Paginación completa de MS2 | AUD-07 |
| Vehículos | AUD-08 |
| Repuestos, inventario y proveedores | AUD-09 |
| Umbral fijo eliminado | AUD-10 |
| Flag de capacidades por rol | AUD-11 |
| Reintento del envío del presupuesto | AUD-12 |

Todas las acciones nuevas incluyen:
- Estado de carga.
- Confirmación cuando son destructivas o irreversibles.
- Bloqueo síncrono contra el doble envío.
- Mensaje del backend en caso de error.
- Recarga de los datos tras el éxito.

Las operaciones de inventario usan `clave_operacion`, que se reutiliza en los reintentos para que el backend no aplique dos veces el mismo movimiento.

---

## 7. Funcionalidades bloqueadas por backend o acceso

| Funcionalidad | Bloqueo | Evidencia | Qué se necesita |
|---|---|---|---|
| Toda validación autenticada real | Falta de acceso | No existen cuentas QA | Cuentas y datos según el [plan](plan-validacion-qa.md) |
| Precio de lista del repuesto | Backend (MS3) | `RepuestoSalida` no tiene precio | Campo de precio en MS3, si el negocio lo requiere |
| Esquema de respuesta de `PATCH /notificaciones/*` | Backend | El 200 tiene un esquema vacío en el OpenAPI | Publicar el esquema |
| Validación en dispositivo Android | Falta de acceso | No hay SDK, adb ni emulador en el equipo | Dispositivo o emulador |

---

## 8. Decisiones de negocio pendientes

Ver [decisiones-pendientes.md](decisiones-pendientes.md).

| ID | Decisión |
|---|---|
| D-1 | El mecánico edita el presupuesto. |
| D-2 | `/modificacion` frente a `/versiones`. |
| D-3 | Precio de catálogo. |
| D-4 | Consumo y liberación de repuestos. |
| D-5 | Nuevas atenciones y capacidad. |
| D-6 | Formato de la patente. |
| D-7 | Estados que no están en el catálogo. |
| D-8 | Registro público. |

---

## 9. Pruebas: inicial y final

| Validación | Base fase 1 | Fin fase 1 / base fase 2 | Final fase 2 | Tipo |
|---|---|---|---|---|
| Jest (`npm test`) | 90 suites / 1455 | 96 / 1523 | **104 / 1610** | Automatizada con mocks |
| Regresión | 53 / 987 | 59 / 1055 | **67 / 1142** | Automatizada con mocks |
| TypeScript | 0 errores | 0 | **0** | Automatizada |
| ESLint | 0 errores / 46 advertencias | 0 / 46 | **0 / 46** | Automatizada |
| Expo Doctor | 20/20 (24-11) | 1 check falla | 1 check falla (7 paquetes) | Ver la propuesta de dependencias |
| Exportación web | — | OK | **OK** | Automatizada |
| Exportación Android | — | OK | **OK**, sin dispositivo | Automatizada |
| Sondeo GET anónimo del gateway | — | 20 rutas | **45 GET**: 41 responden 401, 2 responden 200 y 2 dieron un 503 transitorio | Real, sin autenticación |
| Validación autenticada real | Bloqueada | Bloqueada | **Bloqueada** | — |
| Validación manual en web o dispositivo | No ejecutada | No ejecutada | No ejecutada | — |

**Escenarios cubiertos por las suites nuevas:**
- Éxito.
- Datos inválidos que no llegan al backend.
- Respuestas 400, 401, 403, 404, 409, 500 y 503 del backend.
- Error de red.
- Doble envío.
- Permisos por rol y estado.
- Recarga tras una operación.
- Paginación: varias páginas, sin duplicados, tope y error en una página intermedia.
- Navegación.

**Pruebas existentes que se actualizaron** (con su justificación en cada commit):
- `order-functional` (AUD-05): incluye el `POST /clientes/perfil` del contrato.
- `orders.service`, `vehicles.service`, `order-contract-compatibility` y `views-services-integration` (AUD-07): ahora esperan los parámetros `limite` y `desde`.
- En la fase 1: `order-role-access`, `evidence-role-visibility`, `admin-query-states`, `budget-views-integration` y `notifications.service`.

---

## 10. Plan de validación autenticada real

Ver [plan-validacion-qa.md](plan-validacion-qa.md): 17 flujos con roles, datos, endpoints, resultado esperado, limpieza y qué operaciones requieren autorización.

---

## 11. Propuesta de dependencias

Ver [propuesta-dependencias.md](propuesta-dependencias.md): 6 parches y 1 versión *minor* (`expo` 58.0.26 → 58.1.0). Se recomienda un commit aparte, en una rama propia, tras la autorización.

---

## 12. Archivos modificados en la fase 2

Son 50 archivos, con +3506 y −71 líneas, más este informe.

**Nuevos:**
- Servicios: `src/services/{order-lifecycle,client-profile}.service.ts`, `src/services/api/pagination.ts`.
- Componentes: `src/components/orders/{OrderLifecyclePanel,OrderAdminTools}.tsx`, `src/components/vehicles/VehicleForm.tsx`, `src/components/inventory/PartManagement.tsx`.
- Constantes y rutas: `src/constants/permissions.ts`, `src/app/(admin)/repuestos/[id].tsx`.
- 8 suites de prueba.

**Modificados en archivos de otros integrantes**, de forma acotada y compatible:
- `orders.service` y `vehicles.service`: solo la llamada GET de listado.
- `parts.service`: filtros opcionales en `getSpareParts` y `getSuppliers`; sin filtros, la llamada es idéntica.
- `admin-dashboard.service`: una línea.
- `authStore`: un paso posterior al login.
- `OrderDetailScreen` y `VehicleDetailScreen`: inserciones.
- `(admin)/ordenes/index`.

**Modificados en archivos de Victor:**
- `OrderDetailView`, `VehicleListView`, `SparePartListView`, `SupplierListView` y `SupplierDetailView`: nuevas props opcionales.
- Las rutas de órdenes, vehículos, repuestos y proveedores.
- `BudgetManagementPanel`, `budget-edit-actions`, `inventory.service` y `route-registry`.

No se modificó `.env`, ni `package.json` en dependencias, ni ninguna funcionalidad se eliminó.

---

## 13. Commits generados

| Fase | Commit | Hallazgo |
|---|---|---|
| 1 | `4912b1b` | AUD-01 |
| 1 | `59dd291` | AUD-02 |
| 1 | `06e76ac` | AUD-03 |
| 1 | `8e8941d` | AUD-04 |
| 1 | `ebf074c` | Informe |
| 2 | `fb43f57` | AUD-05. Se generó con 3 pruebas end-to-end fallando; las corrige `3f48c43`. |
| 2 | `3f48c43` | AUD-05, ajuste de pruebas |
| 2 | `de722a7` | AUD-06 |
| 2 | `71b75b5` | AUD-07 |
| 2 | `68f6488` | AUD-08 |
| 2 | `faf4a91` | AUD-09 |
| 2 | `66fe845` | AUD-10 |
| 2 | `011493e` | AUD-11 |
| 2 | `171eb61` | AUD-12 |
| 2 | `c1cad5d` | Regresión |
| 2 | (este) | Documentación |

---

## 14. Riesgos y deuda técnica restante

1. **Sin integración real autenticada.** Los contratos pueden diferir del comportamiento real: formatos de error, esquemas de respuesta no publicados, roles. Es el riesgo principal y depende de Integración 2.
2. **Carga completa de MS2.** Está acotada a 5000 registros por listado y, por encima, informa un error. Si el volumen crece, conviene que MS2 ofrezca filtros (estado o búsqueda) o un total, para paginar en la interfaz.
3. **Servicios y modelos duplicados.** `parts.*` y `part.*`, y los dos detalles de orden (`OrderDetailScreen` y `OrderDetailView`), pertenecen a distintos integrantes. No se consolidaron para no reescribir trabajo ajeno, pero cualquier cambio de contrato debe replicarse en ambos.
4. **Rutas compartidas entre grupos.** `route-registry` debe actualizarse con cada pantalla nueva. Su prueba lo exige.
5. **AUD-13 a AUD-17** siguen pendientes.
6. **Sin validación manual en web ni en dispositivo.** Faltan revisar accesibilidad con lector de pantalla y los formularios largos en pantallas pequeñas.
