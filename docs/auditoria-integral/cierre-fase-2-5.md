# Cierre técnico (Fase 2.5): estabilización previa a la auditoría independiente

Fecha: 2026-11-26. No se hizo push, merge ni rebase, y no se reescribió el historial.

## 1. Estado del repositorio

| Dato | Valor |
|---|---|
| Rama | `Victor`, árbol limpio |
| Commit base anterior a la auditoría | `3704c78` chore(SCRUM-165). Ya estaba sin push antes de la auditoría. |
| Último commit publicado | `origin/Victor` = `5de503b` |
| HEAD al cierre | El commit de este documento (hijo de `85b37fa`). Para verlo: `git log --oneline -1 Victor`. |
| Commits por delante de `origin/Victor` | 19 al cierre: `3704c78`, los 16 de las fases 1 y 2, `85b37fa` (D-1) y este documento |
| Integridad | `git fsck --no-dangling` sin errores. Los 16 commits de auditoría tienen como autor a Victor Sepulveda con coautoría de Claude. |
| Rama aparte, no integrada | `chore/expo-58.1` = `7c002ae` (2 commits sobre `08c2316`), en el worktree `scratchpad/wt-expo` |

### Commits de la auditoría

Rango: `3704c78..85b37fa`.

| Fase | Commits |
|---|---|
| 1 | `4912b1b` AUD-01, `59dd291` AUD-02, `06e76ac` AUD-03, `8e8941d` AUD-04, `ebf074c` docs |
| 2 | `fb43f57` AUD-05, `3f48c43` AUD-05 (pruebas), `de722a7` AUD-06, `71b75b5` AUD-07, `68f6488` AUD-08, `faf4a91` AUD-09, `66fe845` AUD-10, `011493e` AUD-11, `171eb61` AUD-12, `c1cad5d` regresión, `08c2316` docs |
| 2.5 | `85b37fa` D-1 deshabilitada; este documento |

**Incidencia:** `fb43f57` se creó con 3 pruebas end-to-end fallando y `3f48c43` lo corrige. Hacer bisect sobre `fb43f57` dará falsos negativos.

### Inventario de archivos

Rango `3704c78..85b37fa`: 38 archivos agregados, 38 modificados y 0 eliminados.

**Agregados:**

| Tipo | Archivos |
|---|---|
| Servicios | `order-lifecycle.service.ts`, `client-profile.service.ts`, `inventory.service.ts`, `api/pagination.ts` |
| Contrato de inventario | `src/dto/inventory.dto.ts`, `src/models/inventory.model.ts`, `src/mappers/inventory.mapper.ts` |
| Componentes | `BackButton`, `BudgetManagementPanel`, `budget-draft`, `budget-edit-actions`, `OrderLifecyclePanel`, `OrderAdminTools`, `VehicleForm`, `PartManagement` |
| Constantes | `route-registry.ts`, `permissions.ts` |
| Rutas | `(mecanico)/ordenes/[id]/presupuesto.tsx`, `(admin)/repuestos/[id].tsx` |
| Pruebas | 14 suites |
| Documentación | `docs/auditoria-integral/*` |

**Modificados.** En la última columna, «Otros» indica autores con commits previos en el archivo, según `git log`.

| Archivo | Cambio | Otros |
|---|---|---|
| `src/components/auth/RoleGuard.tsx` | Redirección al grupo propio | JmonsalvezUct |
| `src/components/layout/AppScreen.tsx` | `showBack` | JmonsalvezUct, Victor-AGSP |
| `src/components/orders/OrderDetailScreen.tsx` | `showBack={false}`, `BUDGET_PATH`, panel de ciclo de vida | JmonsalvezUct, Juan |
| `src/components/vehicles/VehicleDetailScreen.tsx` | `showBack={false}`, crear orden, editar vehículo | JmonsalvezUct |
| `src/components/budgets/BudgetDetailScreen.tsx` | Volver al inicio (demo) | JmonsalvezUct |
| `src/stores/authStore.ts` | Perfil Cliente tras el login | JmonsalvezUct, Juan, Victor-AGSP |
| `src/services/notifications.service.ts` | Rutas leer/leer-todas | Juan |
| `src/services/orders.service.ts` | `getAllMs2Pages` en `getOrders` | Juan, JmonsalvezUct, LeonardoPlaceres |
| `src/services/vehicles.service.ts` | `getAllMs2Pages` en los 3 listados | Juan, JmonsalvezUct |
| `src/services/parts.service.ts` | Filtros opcionales | Juan, LeonardoPlaceres |
| `src/services/admin-dashboard.service.ts` | Una línea (AUD-10) | Juan |
| `src/app/(admin)/ordenes/index.tsx` | Sección de cancelaciones pendientes | JmonsalvezUct |
| `src/components/orders/OrderBudgetView.tsx`, `OrderDetailView.tsx`, `VehicleListView.tsx`, `SparePartListView.tsx`, `SupplierListView.tsx`, `SupplierDetailView.tsx` y las rutas `(admin)/ordenes/[id]`, `presupuesto`, `repuestos`, `proveedores/*`, `(cliente)/mis-ordenes/[id]`, `mis-vehiculos`, `(mecanico)/ordenes-asignadas/[id]` | Props opcionales e integración | Solo Victor |
| `jest.regression.config.cjs`, `test-utils/test-utils.tsx` y 9 pruebas existentes | Ver §7 | — |

---

## 2. Deuda técnica: AUD-13 a AUD-17, más los hallazgos nuevos AUD-18 a AUD-21

AUD-18 a AUD-21 aparecieron al auditar los riesgos (§4). No se implementaron.

| ID | Criticidad | Complejidad | Dependencia externa |
|---|---|---|---|
| AUD-13 | P3 | Baja | No |
| AUD-14 | P3 | Baja | Esquema de respuesta 200 no publicado |
| AUD-15 | P3 | Baja | No |
| AUD-16 | P3 | Baja | Sí, D-6 y D-7 |
| AUD-17 | P3 | Baja-media | No |
| AUD-18 | P2 | Baja | Sí, el orden de MS2 |
| AUD-19 | P2 | Media | Validación real |
| AUD-20 | P2 | Baja | No |
| AUD-21 | P2 | Media | No |

### AUD-13. Paquetes de Expo desalineados

- **Descripción:** Expo Doctor marca 7 paquetes desalineados.
- **Causa raíz:** después del 24-11 se publicaron versiones nuevas del SDK 58 (`expo` 58.1.0 y parches).
- **Archivos afectados:** `package.json`, `package-lock.json`, `app.json`.
- **Evidencia:** `expo-doctor` en `Victor` responde «7 packages out of date». En la rama `chore/expo-58.1` pasa a 20/20 (§6).
- **Impacto funcional:** ninguno observado.
- **Riesgo de no corregirlo:** Expo Go y EAS pueden esperar la versión menor vigente.
- **Solución propuesta:** integrar la rama `chore/expo-58.1` una vez aprobada.
- **Complejidad:** baja.
- **Dependencias externas:** no.

### AUD-14. `GET /notificaciones` envía `role`

- **Descripción:** la consulta envía el parámetro `role`, que el contrato no declara.
- **Causa raíz:** el adaptador es anterior al contrato.
- **Archivos afectados:** `src/services/notifications.service.ts:243-247`.
- **Evidencia:** el OpenAPI declara solo `solo_no_leidas`, `limite` y `offset`. La prueba `notifications.service.test` fija `params: { role }`.
- **Impacto funcional:** probablemente el backend lo ignora, pero no es verificable.
- **Riesgo de no corregirlo:** un 422 si MS1 valida parámetros extra.
- **Solución propuesta:** construir los parámetros del contrato y filtrar el rol en el cliente.
- **Complejidad:** baja.
- **Dependencias externas:** el esquema de respuesta 200 no está publicado.

### AUD-15. El ping de conectividad apunta a `/api`

- **Descripción:** el ping hace `GET ENV.API_URL`, que corresponde a `/api` y responde 307.
- **Causa raíz:** se eligió una URL base en lugar del endpoint de health.
- **Archivos afectados:** `src/stores/connectivityStore.ts:159`.
- **Evidencia:** sondeo anónimo: `GET /api` → 307 y `/api/health` → 200.
- **Impacto funcional:** la lógica trata cualquier respuesta como «alcanzable», así que funciona por accidente. No detecta un gateway sano con los microservicios caídos.
- **Riesgo de no corregirlo:** el banner de conectividad informa mal.
- **Solución propuesta:** ping a `/api/health`, o a `/api/health/servicios` para el detalle.
- **Complejidad:** baja.
- **Dependencias externas:** no.

### AUD-16. Patente en mayúsculas y estados fuera del catálogo

- **Descripción:** la patente se convierte a mayúsculas y hay 2 estados que no existen en MS2.
- **Causa raíz:** código compartido anterior al contrato.
- **Archivos afectados:** `src/services/vehicles.service.ts:103` y `:206` (mock); `src/constants/orderStatus.ts:13`, `:16`; `OrderDetailScreen.tsx:42-43`; `VehicleDetailScreen.tsx:93-94`; `OrderDetailView.tsx:60`.
- **Evidencia:** el contrato de `VehiculoCrear` dice «no se prescribe formato». El catálogo de `estado_codigo` tiene 1 a 8.
- **Impacto funcional:** bajo.
- **Riesgo de no corregirlo:** confusión al mantener el código y diferencias con los datos del backend.
- **Solución propuesta:** decidir D-6 y D-7.
- **Complejidad:** baja.
- **Dependencias externas:** sí, D-6 y D-7.

### AUD-17. El aviso «Reintentar aplicación» se pierde al recargar

- **Descripción:** si se recarga la pantalla, desaparece el aviso de reintento del envío.
- **Causa raíz:** el estado `sendPending` es local (`BudgetManagementPanel.tsx`, búsqueda «sendPending»).
- **Archivos afectados:** `src/components/budgets/BudgetManagementPanel.tsx`, `budget-edit-actions.ts`.
- **Evidencia:** revisión de código. Tras recargar, la versión aparece «Esperando decisión» sin ofrecer el reintento.
- **Impacto funcional:** la orden queda en el estado 2 mientras MS3 la considera enviada. El Administrador no tiene cómo completarla salvo repitiendo el envío, que responde 409.
- **Riesgo de no corregirlo:** una inconsistencia MS2/MS3 sin salida en la interfaz.
- **Solución propuesta:** consultar `GET /presupuestos/{id}/envio-inicial` al abrir el presupuesto si la versión 1 está enviada y la orden sigue en el estado 2.
- **Complejidad:** baja-media.
- **Dependencias externas:** no.

### AUD-18 (nuevo). `getAllMs2Pages` no deduplica

- **Descripción:** la paginación por desplazamiento no elimina duplicados ni detecta omisiones.
- **Causa raíz:** paginación por `desde` sobre datos que cambian. El contrato no fija el orden de `/ordenes` ni de `/vehiculos`.
- **Archivos afectados:** `src/services/api/pagination.ts:32-40`.
- **Evidencia:** revisión de código. Si se crea una orden entre la página 1 y la 2 y el orden es descendente por fecha, el último elemento de la página 1 se repite en la 2.
- **Impacto funcional:** filas duplicadas, avisos de `key` duplicada en React y totales del panel inflados. Con otro orden, un elemento puede omitirse.
- **Riesgo de no corregirlo:** P2 solo con más de 100 registros y escrituras concurrentes.
- **Solución propuesta:** deduplicar por id en el mapper del llamador. La omisión no tiene solución sin un orden estable o un cursor del backend.
- **Complejidad:** baja.
- **Dependencias externas:** sí, el orden de MS2.

### AUD-19 (nuevo). Respuestas ambiguas en las escrituras no idempotentes

- **Descripción:** si la respuesta de una escritura se pierde, la interfaz no se reconcilia con el estado real.
- **Causa raíz:** solo los movimientos de inventario usan `clave_operacion`. Los demás POST no tienen clave de idempotencia en el contrato.
- **Archivos afectados:** `order-lifecycle.service.ts`, `budget-edit-actions.ts`, `PartManagement.tsx`, `VehicleForm.tsx`.
- **Evidencia:** revisión de código y contrato (§4).
- **Impacto funcional:** si se pierde la respuesta de `POST …/versiones`, reintentar crea una versión adicional. En `markReady`, `createOrder` o `send`, el reintento responde 409 aunque la operación sí se hizo.
- **Riesgo de no corregirlo:** versiones duplicadas y mensajes de error engañosos.
- **Solución propuesta:** ante un timeout o error de red en una escritura, recargar automáticamente el recurso antes de permitir el reintento, y mostrar «verificando estado».
- **Complejidad:** media.
- **Dependencias externas:** sí, la validación real.

### AUD-20 (nuevo). El login espera el perfil de MS2

- **Descripción:** el login no termina hasta que `POST /clientes/perfil` responde o vence su timeout.
- **Causa raíz:** `await clientProfileService.ensureProfile()` dentro de `login` (`authStore.ts:191`). El timeout es de 15 s (`config/env.ts:40`).
- **Archivos afectados:** `src/stores/authStore.ts`, `src/services/client-profile.service.ts`.
- **Evidencia:** revisión de código. `login.tsx:81` navega solo después de `await login()`.
- **Impacto funcional:** con MS2 lento o caído, el Cliente espera hasta 15 s en la pantalla de login, aunque la sesión ya es válida.
- **Riesgo de no corregirlo:** mala experiencia y percepción de un login fallido.
- **Solución propuesta:** no esperar el perfil (lanzarlo y no bloquear), o usar un timeout corto específico. Además, reintentarlo al rehidratar la sesión y ante un 404 de vehículos.
- **Complejidad:** baja.
- **Dependencias externas:** no.

### AUD-21 (nuevo). Cobertura de integración insuficiente en las pantallas nuevas

- **Descripción:** las pruebas del panel de ciclo de vida, el detalle de repuesto y los formularios inyectan acciones simuladas. Ninguna prueba renderiza `(admin)/ordenes/[id]`, `(admin)/repuestos/[id]` ni `(admin)/repuestos` con sus servicios.
- **Causa raíz:** se priorizó la cobertura de servicios y componentes.
- **Archivos afectados:** `__tests__/order-lifecycle-panel.test.tsx`, `inventory-management.test.tsx`, `vehicle-form.test.tsx`.
- **Evidencia:** §7.
- **Impacto funcional:** un error de cableado entre la ruta y el componente no lo detectaría ninguna prueba. Ejemplos: el rol equivocado, el panel no renderizado, o un filtro que no llega a `getSpareParts`.
- **Riesgo de no corregirlo:** regresiones silenciosas.
- **Solución propuesta:** una prueba de ruta por pantalla nueva, con el cliente HTTP real y un adaptador simulado.
- **Complejidad:** media.
- **Dependencias externas:** no.

---

## 3. Decisiones de negocio

Ver [decisiones-pendientes.md](decisiones-pendientes.md) (D-1 a D-8, formato completo). **D-1 está deshabilitada** (`85b37fa`, `src/constants/permissions.ts:20`).

---

## 4. Auditoría de riesgos de las implementaciones nuevas

**Leyenda:**
- **C:** riesgo confirmado por el código o el contrato.
- **V:** requiere validación real.

### Perfil de MS2 (AUD-05)

| Riesgo | Tipo | Detalle |
|---|---|---|
| Idempotencia | V | La garantiza el contrato («201 si lo crea, 200 si ya existía; en paralelo deja un único perfil»). No se ha verificado en real. |
| Fallo parcial | C | Si el POST falla, la sesión sigue válida, pero no se reintenta al rehidratar (`hydrateSession` no lo llama). Los vehículos responden 404 hasta el siguiente login (AUD-20). |
| Solicitudes concurrentes | C | Un doble envío del formulario de login genera dos POST. Es seguro por contrato (V). |
| Perfil ya existente | V | Se espera un 200; la app no distingue 200 de 201. |
| MS2 caído | C | Hasta 15 s de espera en el login (AUD-20). Si el POST devolviera 401, el interceptor cerraría la sesión recién creada. Es improbable justo después del login. |
| Impacto en el login | C | El login de Mecánico y Administrador no cambia. La prueba `auth-client-profile` lo cubre. |

### Paginación (AUD-07)

| Aspecto | Evaluación |
|---|---|
| Solicitudes | `ceil((N+1)/100)` GET secuenciales por listado. El panel admin recorre `/ordenes` **dos veces** por carga: `administrador.tsx:53`, y el respaldo de avisos derivados de `notifications.service.ts:218`, que se usa cuando el contrato de notificaciones está deshabilitado. La secuencia de `order-functional` lo confirma. Con N = 1000 son 11 + 11 solicitudes. |
| `VehicleDetailScreen` | Carga **todas** las órdenes del taller para filtrar las del vehículo (`VehicleDetailScreen.tsx:131`). Existe `GET /ordenes/vehiculo/{id}/historial`, paginado, sin uso (P3). |
| Memoria | DTOs pequeños, unos 300 B cada uno. 5000 registros ocupan del orden de 1–2 MB más el modelo mapeado. No es crítico. |
| Tiempo | Lineal en el número de páginas. 50 páginas a 50–300 ms suman 2,5–15 s. Estas latencias se observaron en `/health/servicios` (26–223 ms) y no se midieron con datos reales. |
| Tope de 5000 registros (`MS2_MAX_PAGES = 50`, `pagination.ts:13`) | **No tiene respaldo en el contrato.** Es un límite defensivo elegido para acotar el tiempo de carga a unos 15 s en el peor caso, y falla de forma explícita. El valor es arbitrario y debe revisarse con volúmenes reales. |
| Paginación bajo demanda | No es viable sin cambios en el backend. Las vistas admin filtran por estado y buscan por patente en el cliente, porque MS2 no ofrece esos filtros ni un total. Con la carga bajo demanda, la búsqueda y los contadores del panel serían incorrectos. Alternativa: que MS2 agregue `estado`, `q` y `total`. Así se podría usar `useLoadMore` como en MS3. |
| Condiciones de carrera | C: AUD-18. Además, `useDataQuery` descarta respuestas antiguas al refrescar, según su diseño previo. |

### Inventario (AUD-09)

| Aspecto | Evaluación |
|---|---|
| Doble clic | Lo bloquea `inFlight` (useRef) en `useGuard` (`PartManagement.tsx`). Es **solo una protección de interfaz** dentro del mismo componente montado. |
| Idempotencia real | El backend la ofrece con `clave_operacion` según el contrato («reenviar la misma… devuelve el movimiento original con 200 y `repetido: true`»), pero no se ha validado en real (V). El frontend reutiliza la clave en los reintentos tras un error (`PartManagement.tsx:348`) y la renueva tras un éxito o al cambiar el tipo o la cantidad. La prueba `inventory-management` lo verifica. |
| Fallo de red después de un éxito | C: la clave vive en un `useRef`. Si el usuario sale de la pantalla o recarga antes de reintentar, se genera una clave nueva y **el movimiento puede duplicarse**. Mitigación propuesta: persistir la clave pendiente por repuesto, tipo y cantidad en el almacenamiento, o recargar el historial antes de reintentar. |
| Generación de la clave | `crypto.randomUUID`. Si no existe, usa `Date.now() + Math.random()` (`inventory.service.ts:179`). En Hermes, `randomUUID` puede no estar disponible (V); entonces el respaldo tiene una probabilidad de colisión baja pero no nula, y no es criptográfico. Una colisión haría que el backend devolviera otro movimiento como `repetido`. |
| Concurrencia | Dos administradores pueden ajustar el mismo repuesto. La consistencia depende del backend (V). El frontend recarga el stock tras cada movimiento. |
| Consistencia del stock | No se consume stock al reparar (D-4). Las reservas pueden no liberarse nunca (V, D-4). |

### Órdenes y presupuestos (AUD-03, AUD-06, AUD-12)

| Operación | Idempotencia según el contrato | Si se pierde la respuesta | Tipo |
|---|---|---|---|
| `POST /ordenes` | Una sola orden activa por vehículo; el segundo intento da 409 | Error engañoso, pero sin duplicado | C |
| `PUT …/mecanico` | PUT (reasignar al mismo mecánico lo deja igual) | Seguro | V |
| `PATCH …/estado` 5→6 | No; el segundo intento da 409 por transición inválida | Error engañoso | C |
| `POST …/entrega` | Sí («repetir devuelve el registro original») | Seguro | V |
| `POST …/devolucion` | Sí («repetir conserva los datos») | Seguro | V |
| `POST …/cancelacion` | Sí, con el mismo motivo | Seguro si el motivo no cambia | V |
| `POST …/cancelacion/confirmacion` | No declarada | Desconocido | V |
| `POST /inventario/ordenes/{id}/disponibilidad` | El 503 indica que debe repetirse | Seguro por diseño | V |
| `POST /presupuestos` | No declarada (409 listado) | Probable 409 | V |
| `POST …/versiones` | **No** | **Versión duplicada** | C (AUD-19) |
| `PUT …/items` | Reemplazo total | Seguro | C |
| `POST …/envio` | El segundo intento da 409 (ya no es borrador) | Error engañoso | C |
| `POST …/envio-inicial/aplicacion` | Sí | Seguro | V |

**Fallos parciales entre microservicios:**
- Envío del presupuesto (MS3→MS2): AUD-12 lo cubre durante la sesión y AUD-17 al recargar.
- Decisión del Cliente (MS3→MS2): ya existía.
- Reserva (MS3→MS2): repetir.
- Cancelación: MS2 consulta MS3.

En todos los casos la app depende de los mensajes del backend.

**Consistencia eventual:** tras cada éxito se recarga el recurso. Tras un error no se recarga (AUD-19).

**Permisos:**
- La interfaz solo ofrece las acciones del rol y del estado (`OrderLifecyclePanel.tsx:43`, `:106`).
- El backend sigue siendo la autoridad. No hay validación real de los 403 por rol (V, plan QA flujos 9 y 16).

---

## 5. Avisos de ESLint (46 en `npm run lint`)

`expo lint` analiza `src/`. Con `eslint .` aparecen 65 avisos: 17 en `__tests__/`, 1 en `scripts/` y 1 en `.expo/`.

**Origen**, según `git blame` línea por línea contra `3704c78..HEAD`: **los 65 son anteriores a la auditoría. Las fases 1, 2 y 2.5 no introdujeron ninguno.**

Clasificación de los 46 de `src/`:

| Regla | N.º | Archivos | Clasificación | Comentario |
|---|---|---|---|---|
| `import/no-named-as-default-member` | 26 | 19 en `src/__tests__/interceptors.test.ts`; `client.ts`, `interceptors.ts`, `auth.service.ts` ×2, `budgets.service.ts`, `connectivityStore.ts` ×2 | Estilo y mantenibilidad | `axios.isAxiosError(...)` es correcto en tiempo de ejecución. Lo seguro es usar el import con nombre. Sin riesgo funcional. |
| `@typescript-eslint/array-type` | 15 | 13 en `interceptors.test.ts`; `api/types.ts`, `auth.service.ts` | Estilo | `Array<T>` frente a `T[]`. |
| `@typescript-eslint/no-unused-vars` | 3 | `ConnectivityBanner.tsx:10` (`colors`), `dto/notification.dto.ts:4` (`NotificationPriority`), `mappers/evidence.mapper.ts:23` (`normalizeContext`) | Mantenibilidad | Código muerto. `normalizeContext` sin uso puede indicar que el contexto de evidencia no se normaliza donde debería (riesgo funcional bajo, por verificar). |
| `@typescript-eslint/no-require-imports` | 1 | `interceptors.ts:321` | Falso positivo justificado | `require` diferido para evitar la dependencia circular `client` ↔ `authStore`. |
| Directiva `eslint-disable` sin uso | 1 | `interceptors.ts:320` | Mantenibilidad | Desactiva `no-var-requires`, una regla que ya no aplica. Debería apuntar a `no-require-imports`. |

**Riesgo de seguridad:** ninguno de los 46. **Riesgo de rendimiento:** ninguno.

Fuera de `src/` destaca `scripts/qa-web-login-form.mjs:93` (`no-undef: Buffer`): es un script de Node lintado como navegador y no afecta a la app.

No se desactivó ninguna regla.

---

## 6. Actualización controlada de Expo (AUD-13), en una rama aparte

- **Rama:** `chore/expo-58.1`, creada desde `08c2316`, que era el HEAD de `Victor` al empezar la Fase 2.5.
- **Worktree:** `scratchpad/wt-expo`.
- **Commits:** `b2bc540` (`package.json` y lock) y `7c002ae` (`app.json`).
- **No se integró en `Victor` ni se hizo push.**

| Comprobación | Resultado |
|---|---|
| Fuente de compatibilidad oficial | `expo/bundledNativeModules.json` de expo 58.1.0: `@expo/ui ~58.0.30`, `expo-glass-effect ~58.0.6`, `expo-image ~58.0.19`, `expo-router ~58.0.33`, `expo-splash-screen ~58.0.15`, `jest-expo ~58.0.16`, `react 19.3.0`, `react-native 0.88.1` |
| Cambio de SDK | No. `react` y `react-native` sin cambios. |
| `package.json` | Los 7 rangos indicados por `expo install --fix`, sin otros cambios |
| Lockfile, versiones transitivas | `@expo/cli` 58.1.21→22, `@expo/config` 58.0.12→13, `@expo/config-plugins` 58.0.13→14, **`@expo/fingerprint` 0.21.10→0.22.0** (minor), `@expo/metro-config` 58.0.23→24, `@expo/router-server` 58.0.23→24, **`@expo/ws-tunnel` 2.0.1→2.1.1**, `babel-preset-expo` 58.0.26→27, `expo-file-system` 58.0.14→15, **`expo-modules-core` 58.1.0→58.2.0** (minor), `expo-modules-jsi` 58.0.23→24 y otros parches. **Se eliminó `@react-native-masked-view/masked-view` 0.3.2**, que no se usa en `src` ni en la configuración. |
| `app.json` | `expo install --fix` agregó el plugin `expo-image`. |
| Instalación limpia | `rm -rf node_modules && npm ci` con el lock nuevo: OK. Con `allowScripts` quedan bloqueados los scripts de `@parcel/watcher` y `unrs-resolver`, igual que en `Victor`. |
| Jest y regresión | 1610/1610 y 1142/1142 sobre `08c2316`, sin el commit D-1, que no afecta a dependencias |
| tsc / lint | 0 errores / 0 errores y 46 avisos |
| Expo Doctor | **20/20** |
| Export web / Android | OK / OK |
| `npm audit` | 22 moderadas antes y después; ni mejora ni empeora |
| Riesgos | `expo-modules-core` y `@expo/fingerprint` son versiones menores: el fingerprint de EAS cambia y obliga a una build nativa nueva si se usa EAS Update. No se validó en dispositivo. |

**Para integrarla cuando se apruebe:**
1. `git switch Victor && git cherry-pick b2bc540 7c002ae`, o hacer merge de la rama.
2. `npm ci`.
3. Repetir las validaciones.

Hay que revisar los changelogs de `expo` 58.1.0 y `expo-router` 58.0.33.

---

## 7. Revisión crítica de las 1610 pruebas

### Clasificación de las 104 suites

Análisis estático de `__tests__/` y `src/__tests__/`. Una suite puede tener varias características.

| Característica | Suites aprox. | Qué verifica realmente |
|---|---|---|
| Unitarias puras (mappers, esquemas, validaciones, utilidades) | 30 | Transformaciones y validaciones contra fixtures escritos a partir del OpenAPI, no contra respuestas reales |
| Servicio con `apiClient` simulado (`jest.mock`) | 20 aprox. | Que el servicio llama con ciertos argumentos. **Acopladas a la implementación**: por ejemplo, `toHaveBeenCalledWith('/ordenes', {params})`. No ejercitan los interceptores. |
| Cliente HTTP real con adaptador simulado | 16 | Ruta, método, cuerpo, interceptores, reintentos y normalización de errores. **Es el nivel más cercano a la integración real.** |
| Router (Expo Router) con servicios simulados | 25 aprox. | Navegación, `RoleGuard` y estados de vista |
| Componente con acciones o servicios inyectados | 20 aprox. | Interacción de la interfaz. **Pasarían aunque el servicio real estuviera roto.** |

### Pruebas que podrían pasar con la funcionalidad real rota

1. **Contratos:** todo depende de fixtures escritos a mano según el OpenAPI. Si MS2 o MS3 responden distinto (campos, tipos, `detail` como lista en un 422), las pruebas siguen pasando.
2. **AUD-21:** `order-lifecycle-panel`, `inventory-management` (formularios) y `vehicle-form` inyectan acciones. No hay prueba de ruta que confirme que `(admin)/ordenes/[id]` monta el panel con `role="administrador"`, ni que `(admin)/repuestos` pasa los filtros a `getSpareParts`.
3. **`budget-edit-actions.test.ts`:** solo comprueba la solicitud ante una respuesta 422. No verifica el mapeo de una respuesta exitosa de `createBudget`, `replaceItems` ni `createVersion`.
4. **`role-capabilities`:** el caso «el administrador siempre puede enviar» es trivial.
5. **Modo mock:** `budget-demo-empty` y otras suites del modo demo verifican datos simulados, no la integración.

### Pruebas redundantes o muy acopladas

- `order-functional` y `views-services-integration` fijan la secuencia exacta de solicitudes. Detectan cambios de comportamiento, pero obligan a editarlas ante cualquier llamada nueva, como pasó en AUD-05 y AUD-07.
- `parts-views-integration` fija los argumentos exactos de `getSpareParts`. Por eso la ruta de repuestos conserva dos ramas de llamada (`(admin)/repuestos.tsx`).

### Pruebas existentes modificadas en las fases 1 a 2.5

Todas las modificaciones están en el diff `3704c78..HEAD`.

| Archivo | Fase y hallazgo | Cambio | Justificación |
|---|---|---|---|
| `__tests__/order-role-access.test.tsx` | 1, AUD-01 | Los casos de URL compartida esperan la pantalla del propio rol en lugar del inicio. Se agregan rutas sustitutas. | Cambio de comportamiento intencional. Siguen verificando que no se monta la vista de otro rol y que no hay solicitudes. **Un auditor debe confirmar que el comportamiento nuevo es el deseado.** |
| `__tests__/evidence-role-visibility.test.tsx` | 1, AUD-01 | El caso `cliente /(admin)/ordenes/31` sale del `each` y espera el grupo `(cliente)`. | Ídem. Se retiró la aserción de «sin lista de evidencias» porque la vista propia del cliente sí muestra su lista. **Con esto, la prueba es más débil.** |
| `__tests__/admin-query-states.test.tsx` | 1, AUD-02 | El mock de `expo-router` agrega `useSegments` y `usePathname`. | Lo exige `AppScreen`; no cambia aserciones. |
| `src/__tests__/notifications.service.test.ts` | 1, AUD-04 | Rutas `leer`/`leer-todas` y PATCH | Contrato OpenAPI 3.1.0 |
| `__tests__/budget-views-integration.test.tsx` | 1, AUD-03 | «El mecánico no accede» pasa a «abre el presupuesto». | Ruta nueva. Con D-1 deshabilitada, el mecánico abre una vista de solo lectura y la prueba sigue siendo válida. |
| `__tests__/order-functional.test.tsx` | 2, AUD-05 | Agrega `post /clientes/perfil` a las secuencias y a los conteos. | Contrato. Se hizo después de un commit con la prueba fallando (`fb43f57`). |
| `src/__tests__/orders.service.test.ts`, `vehicles.service.test.ts`, `__tests__/order-contract-compatibility.test.tsx`, `views-services-integration.test.tsx` | 2, AUD-07 | `toHaveBeenCalledWith(url)` pasa a `(url, { params: { limite: 100, desde: 0 } })`. | Contrato de paginación. No se relajó ninguna aserción. |
| `__tests__/budget-parts-management.test.tsx`, `budget-edit-actions.test.ts`, `navigation-deep-links.test.tsx` | 2 | Casos agregados (suites creadas en la fase 1) | Funcionalidad nueva |
| `__tests__/role-capabilities.test.tsx` | 2.5, D-1 | Espera `false` | Instrucción del equipo |
| `test-utils/test-utils.tsx` | 1 | `getRouteSegments()` | `screen.getSegments` no está tipado |

No se deshabilitó ninguna prueba (`it.skip` o `xit`). Comprobación: `grep -rn "it.skip\|xit(\|describe.skip" __tests__ src/__tests__`.
