# Handoff para la auditoría independiente

Este documento lo escribió el mismo agente que implementó los cambios. Trátalo como **la versión del autor**. El objetivo es que puedas cuestionarlo; no es un argumento a favor de aprobar. Verifica cada afirmación contra el código y el historial. Las secciones 8 y 13 enumeran los puntos donde es más probable que haya errores.

## 1. Contexto del proyecto

- **Qué es:** TallerConnect, app de gestión de taller mecánico.
- **Stack:** React Native 0.88.1, Expo SDK 58 (expo 58.0.26 en `Victor`), Expo Router (rutas por archivos en `src/app`), TypeScript 6, Zustand, Axios, Jest con jest-expo y Testing Library. Web y Android.
- **Backend:** API Gateway (`https://api-tallerconnect.inf.uct.cl/api`) más MS1 (auth y usuarios), MS2 (vehículos y órdenes), MS3 (presupuestos, repuestos e inventario) y MS4 (evidencias).
- **Contrato:** `GET /openapi.json` del gateway, versión 3.1.0, 94 operaciones. Copia de trabajo del 2026-11-26. Vuelve a descargarlo: puede haber cambiado.
- **Repositorio colaborativo:** hay varios integrantes y `Victor` es la rama del usuario. Otros autores que aparecen en el historial: JmonsalvezUct, Juan, LeonardoPlaceres y Victor-AGSP.
- **Sin cuentas QA:** **no existe ninguna validación autenticada contra el backend real.**

## 2. Arquitectura relevante

```
src/app/(admin|mecanico|cliente|auth)/…   rutas; cada grupo envuelto en RoleGuard (_layout.tsx)
src/components/…                          vistas; AppScreen es el contenedor común
src/services/*.service.ts                 clientes HTTP (adaptador real o mock según EXPO_PUBLIC_USE_MOCK_*)
src/services/api/{client,interceptors,retry,pagination}.ts
src/dto | models | mappers | schemas      contrato ↔ dominio
src/constants/{route-registry,permissions,orderStatus}.ts
```

- **Reintentos automáticos:** solo en GET, HEAD y OPTIONS (`src/services/api/retry.ts:21`).
- **Sesión:** un 401 cierra la sesión y un 403 no (`interceptors.ts:304`).
- **Timeout:** 15 s (`config/env.ts:40`).

## 3. Estado de Git

| Elemento | Valor |
|---|---|
| Commit base anterior a la auditoría | `3704c78` |
| `origin/Victor` | `5de503b` |
| HEAD | El commit «docs(AUD): cierre fase 2.5…», hijo de `85b37fa`. Para verlo: `git log --oneline -3 Victor`. |
| Por delante de `origin/Victor` | 19 commits: `3704c78` previo, los 16 de la auditoría, `85b37fa` y el commit de documentación |
| Rama de evaluación de Expo | `chore/expo-58.1` (`7c002ae`), en un worktree temporal en el scratchpad de la sesión. Puede no existir en tu entorno; los commits están en el repositorio local. |

**Commits** (`git log --oneline 3704c78..Victor`):

| Commit | Fase | Hallazgo |
|---|---|---|
| `4912b1b` | 1 | AUD-01: redirección por grupo |
| `59dd291` | 1 | AUD-02: «Atrás» |
| `06e76ac` | 1 | AUD-03: presupuesto con repuestos |
| `8e8941d` | 1 | AUD-04: notificaciones |
| `ebf074c` | 1 | Documentación |
| `fb43f57` | 2 | AUD-05: perfil Cliente. **Contiene 3 pruebas fallando.** |
| `3f48c43` | 2 | AUD-05: ajuste de pruebas |
| `de722a7` | 2 | AUD-06: ciclo de la orden |
| `71b75b5` | 2 | AUD-07: paginación |
| `68f6488` | 2 | AUD-08: vehículos |
| `faf4a91` | 2 | AUD-09: inventario y proveedores |
| `66fe845` | 2 | AUD-10: umbral |
| `011493e` | 2 | AUD-11: flag por rol |
| `171eb61` | 2 | AUD-12: reintento del envío |
| `c1cad5d` | 2 | Regresión |
| `08c2316` | 2 | Documentación |
| `85b37fa` | 2.5 | D-1 deshabilitada |
| (siguiente) | 2.5 | Documentación |

- **Archivos:** `git diff --name-status 3704c78..Victor`. El inventario y los coautores de cada archivo están en `cierre-fase-2-5.md` §1.
- **Dependencias:** ningún commit de `Victor` toca dependencias, `.env` ni `.env.local`.

## 4. Hallazgos AUD-01 a AUD-21

| ID | Prioridad | Estado | Código principal | Prueba | Qué cuestionar |
|---|---|---|---|---|---|
| AUD-01 | P1 | Implementado | `RoleGuard.tsx:75`, `route-registry.ts` | `navigation-deep-links`, `route-registry` | ¿Es correcto llevar a un rol a «su» pantalla equivalente cuando la URL pertenece a otro grupo? ¿Hay URLs que no deberían reinterpretarse? |
| AUD-02 | P1 | Implementado | `BackButton.tsx:29`, `route-registry.ts:103` | `navigation-deep-links` | En Android, ¿el botón físico y `router.back()` se comportan igual? No se validó en dispositivo. |
| AUD-03 | P1 | Implementado; edición del mecánico deshabilitada | `BudgetManagementPanel.tsx`, `budget-draft.ts:92` | `budget-parts-management`, `budget-draft` | Reglas de validación: enteros solo con `repuesto_id`, precio vacío = «0», decimales como string. |
| AUD-04 | P2 | Implementado | `notifications.service.ts:301` | `notifications.service.test` | El esquema de respuesta 200 no está publicado; el mapeo no está verificado. |
| AUD-05 | P0 | Implementado | `authStore.ts:191`, `client-profile.service.ts:21` | `auth-client-profile` | El login espera la respuesta (AUD-20) y no se reintenta al rehidratar. |
| AUD-06 | P1 | Implementado | `order-lifecycle.service.ts`, `OrderLifecyclePanel.tsx:43`, `:106` | `order-lifecycle-*` | ¿Coincide la tabla de transiciones con el comportamiento real de MS2? |
| AUD-07 | P1 | Implementado | `api/pagination.ts:13`, `:32`; `orders.service.ts:376`; `vehicles.service.ts:291`, `:296`, `:301` | `ms2-pagination` | El tope de 5000 es arbitrario; ver AUD-18 (duplicados). |
| AUD-08 | P1 | Implementado | `VehicleForm.tsx` | `vehicle-form` | Solo el Cliente crea y edita, según el contrato. ¿El Admin necesita registrar para un cliente? |
| AUD-09 | P1 | Implementado | `PartManagement.tsx:348`, `inventory.service.ts:179`, `:260` | `inventory-management` | La clave de idempotencia vive en memoria (ver `cierre` §4). |
| AUD-10 | P2 | Implementado | `admin-dashboard.service.ts:228` | `hardcoded-threshold` | El servicio no lo usa ninguna pantalla. |
| AUD-11 | P2 | Implementado | `permissions.ts:20` | `role-capabilities` | — |
| AUD-12 | P2 | Implementado | `budget-edit-actions.ts:23`, `BudgetManagementPanel.tsx:202` | `budget-edit-actions` | La detección de un 503 «de coordinación» frente a uno «de Gateway» se basa en la ausencia de `error` en el cuerpo. Es una heurística, derivada del OpenAPI. |
| AUD-13 | P3 | Rama aparte | `package.json` | — | `cierre` §6 |
| AUD-14 | P3 | Pendiente | `notifications.service.ts:243` | — | — |
| AUD-15 | P3 | Pendiente | `connectivityStore.ts:159` | — | — |
| AUD-16 | P3 | Pendiente | `vehicles.service.ts:103`, `orderStatus.ts:13`, `:16` | — | — |
| AUD-17 | P3 | Pendiente | `BudgetManagementPanel.tsx` (`sendPending`) | — | — |
| AUD-18 | P2 | Pendiente (nuevo) | `api/pagination.ts:32` | — | — |
| AUD-19 | P2 | Pendiente (nuevo) | Escrituras no idempotentes | — | — |
| AUD-20 | P2 | Pendiente (nuevo) | `authStore.ts:191` | — | — |
| AUD-21 | P2 | Pendiente (nuevo) | Faltan pruebas de ruta | — | — |

El detalle completo de AUD-13 a AUD-21 está en `cierre-fase-2-5.md` §2.

## 5. Decisiones D-1 a D-8

Ver `decisiones-pendientes.md`. **Ninguna está aprobada.** D-1 está deshabilitada en el código. D-4 (consumo y liberación de stock) es la que tiene más riesgo de inconsistencia de datos.

## 6. Matriz de endpoints

Ver `matriz-endpoints.md`: 54 implementados sin validación real, 2 parciales, 17 no implementados, 21 que no aplican al frontend y **0 validados con autenticación**.

**Qué demuestra la evidencia del gateway.** El gateway responde 404 o 405 por su cuenta antes de autenticar; se verificó con rutas inexistentes. Por eso un 401 en un GET solo indica que la ruta GET está publicada. Las escrituras no se sondearon.

## 7. Resultados de las pruebas (`Victor` en `85b37fa`, 2026-11-26)

| Validación | Resultado |
|---|---|
| `npm test` | 104 suites / 1611 PASS |
| `npm run test:regression` | 67 / 1143 PASS |
| `npm run typecheck` | 0 errores |
| `npm run lint` | 0 errores / 46 avisos, todos anteriores a la auditoría según `git blame` |
| `npx expo-doctor` | 19/20; falla el check de 7 paquetes desalineados. En `chore/expo-58.1`: 20/20. |
| Export web / Android | OK / OK |
| Validación real autenticada | **Bloqueada**: no hay cuentas QA |
| Validación manual | **No ejecutada**. Ver `validacion-manual.md`. |

## 8. Cambios sobre pruebas existentes

Ver `cierre-fase-2-5.md` §7. Los más sensibles de revisar:
- `order-role-access` y `evidence-role-visibility`: cambió el comportamiento esperado de las redirecciones, y en `evidence-role-visibility` **se eliminó una aserción**.
- `budget-views-integration`: «el mecánico no accede» se cambió por «el mecánico abre el presupuesto».
- Cuatro suites pasaron a esperar `{ params: { limite: 100, desde: 0 } }`.

## 9. Riesgos técnicos

Ver `cierre-fase-2-5.md` §4. Los confirmados en código son:
- La clave de movimiento vive en memoria.
- `POST …/versiones` puede duplicarse ante una respuesta ambigua.
- Algunos reintentos de escritura reciben un 409 engañoso.
- El login espera hasta 15 s al perfil de MS2.
- La paginación no deduplica.
- Doble recorrido de `/ordenes` en el panel admin.
- `VehicleDetailScreen` carga todas las órdenes del taller.

## 10. Bloqueos externos y dependencias pendientes

- Cuentas y dataset QA (ver `plan-validacion-qa.md`).
- Dispositivo o emulador Android.
- Precio de catálogo en MS3 (D-3).
- Esquema de respuesta de las notificaciones.
- Definición del consumo y la liberación de stock (D-4).
- Orden estable o cursor en los listados de MS2 (AUD-18).
- Filtros y total en MS2, para paginar bajo demanda.
- Aprobación de AUD-13.

## 11. Reproducir

```bash
git switch Victor && git status          # limpio
npm ci
npm test && npm run test:regression && npm run typecheck && npm run lint
CI=1 npx expo-doctor
CI=1 npx expo export --platform web --output-dir /tmp/tc-web
CI=1 npx expo export --platform android --output-dir /tmp/tc-android
# Navegación con el árbol real:
npx jest __tests__/navigation-deep-links.test.tsx __tests__/route-registry.test.ts
# Comprobar que AUD-01 falla sin el fix (se esperan 7 fallos) y restaurar:
git checkout 4912b1b^ -- src/components/auth/RoleGuard.tsx
npx jest __tests__/navigation-deep-links.test.tsx -t "enlaces directos"
git checkout Victor -- src/components/auth/RoleGuard.tsx && git status   # debe quedar limpio
# Ídem para AUD-10 (se espera 1 fallo):
git checkout 66fe845^ -- src/services/admin-dashboard.service.ts && npx jest __tests__/hardcoded-threshold.test.ts; git checkout Victor -- src/services/admin-dashboard.service.ts
```

- **Validación manual:** `validacion-manual.md`.
- **Validación real:** `plan-validacion-qa.md`. Requiere cuentas y autorización antes de cualquier escritura.

## 12. Restricciones que se respetaron (verificables)

- No se hizo push, merge, rebase ni reescritura de historial: `git reflog`.
- No se modificaron `.env` ni `.env.local`: `git log -- .env .env.local` y comparar con `3704c78`.
- No se cambiaron dependencias en `Victor`: `git diff 3704c78..Victor -- package.json package-lock.json` debe salir vacío.
- No se enviaron solicitudes de escritura al gateway real. Un intento de DELETE anónimo fue bloqueado por el clasificador del entorno y no llegó a ejecutarse.

## 13. Dónde buscar errores

1. **El supuesto de transiciones de MS2.** `order-lifecycle.service.ts` y `OrderLifecyclePanel` codifican, a partir de las descripciones del OpenAPI:
   - qué estados permiten cada acción;
   - `CLIENT_CANCELLABLE = [1,2,3]`, inferido de «no exista una aprobación inicial».

   Si MS2 se comporta distinto, la interfaz ofrecerá acciones que fallan o esconderá acciones válidas.
2. **`RoleGuard` reinterpretando URLs de otros grupos (AUD-01).** Hay que evaluar si esto puede exponer una pantalla con un alcance inesperado. La autorización la sigue aplicando el backend.
3. **Mapeos inventados por falta de esquema.** Por ejemplo:
   - `confirmAvailability` considera aplicada la reserva salvo que llegue `aplicacion_confirmada === false`;
   - `isPendingApplication` (AUD-12) decide si un 503 es de coordinación;
   - `getAllMs2Pages` devuelve tal cual las respuestas que no son un arreglo.
4. **Validaciones de formularios frente al contrato:**
   - movimientos de inventario: entero distinto de 0, dentro de ±1 000 000;
   - umbral: entero ≥ 0;
   - presupuesto: los límites de `ItemEntrada`.

   Hay que confirmar que no rechazan valores válidos ni dejan pasar inválidos.
5. **Componentes grandes.** `PartManagement.tsx` reúne siete componentes y `OrderLifecyclePanel.tsx` construye las confirmaciones en cada render. Conviene revisar la mantenibilidad y los renderizados.
6. **Accesibilidad.** Los botones nuevos usan el `Button` común, que genera la etiqueta a partir del título. No se probó con un lector de pantalla.
7. **Duplicación con código de otros integrantes.** Hay dos detalles de orden (`OrderDetailScreen` y `OrderDetailView`) y dos capas de repuestos (`part.*` y `parts.*`). El panel nuevo se insertó en ambos detalles. Hay que confirmar que no aparece duplicado en ninguna ruta.
8. **AUD-21.** Lo nuevo no tiene pruebas de ruta. Un error de cableado no lo detectaría ninguna prueba.
