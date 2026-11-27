# Guía de validación manual

**Estado al 2026-11-26: no se ejecutó ninguna validación manual.** Esta guía describe cómo hacerlas. Las casillas que no estén marcadas son pruebas sin ejecutar.

Hay dos modos:
- **L (local, sin backend):** usa los datos simulados de `src/mocks`. No requiere cuentas.
- **R (real):** gateway UCT con cuentas QA. Requiere el entorno y los datos de [plan-validacion-qa.md](plan-validacion-qa.md) y autorización para escribir.

## 0. Preparación

```bash
cd TallerConnect && git switch Victor && git status   # debe estar limpio
npm ci
```

Comandos para iniciar la app:

| Modo | Plataforma | Comando |
|---|---|---|
| L | Web | `EXPO_PUBLIC_USE_MOCK_SERVICES=true EXPO_PUBLIC_USE_MOCK_AUTH=true npx expo start --web --clear` |
| R | Web | `EXPO_PUBLIC_USE_MOCK_SERVICES=false EXPO_PUBLIC_USE_MOCK_AUTH=false EXPO_PUBLIC_API_URL=https://api-tallerconnect.inf.uct.cl/api npx expo start --web --clear` |
| R | Android | Igual que R web, pero con `npx expo start --android` y un emulador o dispositivo con Expo Go. **Este equipo no tiene SDK de Android, adb ni emulador.** |

- **Variables de entorno:** las variables de la línea de comandos tienen prioridad sobre `.env`/`.env.local`. No edites esos archivos.
- **Cuentas en modo L:** son las cuentas demo de `src/services/auth.service.ts` (`DEMO_USERS`, una por rol).
- **Cuentas en modo R:** se usan cuentas QA entregadas fuera del repositorio.

**Evidencia a capturar en cada caso:**
- Una captura de pantalla.
- En R, además:
  1. Activa `EXPO_PUBLIC_HTTP_TRACE=true`.
  2. Registra el método, la ruta, el estado HTTP y el `X-Request-ID` desde DevTools → Network.
- **Nunca** captures tokens ni la cabecera `Authorization`.

### Limitaciones del modo L

En modo mock, las operaciones siguientes responden a propósito «requiere conexión con el servidor», porque no tienen simulación:
- Entrega, devolución, solicitud, listado y confirmación de cancelaciones.
- Disponibilidad y reserva por orden.
- Listado de mecánicos (`/auth/usuarios`).
- Todo `stockService`: stock, alertas, movimientos y umbral.

Además, el presupuesto creado o editado en modo L **no reaparece al recargar**. La lectura usa `mockBudgetsByOrder` (`src/services/budgets.service.ts`, `LegacyBudgetService`) y la escritura usa otro adaptador simulado. Validarlo en L solo muestra la interfaz; la persistencia requiere R.

## 1. Navegación (todos los roles)

| # | Modo | Rol | Ruta y acción | Resultado esperado | Ejecutado |
|---|---|---|---|---|---|
| N1 | L o R, web | Mecánico | Escribe `/ordenes` en la barra y recarga con F5 | Sigue en «Mis órdenes asignadas». No vuelve a `/mecanico` (AUD-01). | ☐ |
| N2 | L o R, web | Admin | `/vehiculos/<id>` y luego F5 | Detalle de vehículo del administrador | ☐ |
| N3 | L o R, web | Cliente | `/inventario` | Redirige a `/cliente` porque el cliente no tiene esa pantalla | ☐ |
| N4 | L o R, web y Android | Todos | En cada pantalla interna, pulsa «‹ Atrás» | Vuelve a la pantalla anterior. En el inicio del rol no aparece el botón. | ☐ |
| N5 | L o R, web | Admin | Abre `/proveedores/1` en una pestaña nueva y pulsa «Atrás» | Va a `/proveedores`, sin historial | ☐ |
| N6 | Android | Todos | Botón físico «atrás» | Mismo comportamiento que «‹ Atrás». No sale de la app desde las pantallas internas. | ☐ |

## 2. Administrador

| # | Modo | Ruta y acción | Resultado esperado | Ejecutado |
|---|---|---|---|---|
| A1 | L o R | `/vehiculos` → detalle → «Crear orden de trabajo» → confirmar | Abre `/ordenes/<nueva>` en estado Recibido. En R, repetir sobre el mismo vehículo da el 409 de orden activa. | ☐ |
| A2 | R | Detalle de una orden Recibida → «Asignar mecánico» → elegir | Estado «Esperando diagnóstico». El historial muestra 1→2. | ☐ |
| A3 | L o R | «Ver presupuesto» → «Crear presupuesto» → buscar un repuesto → agregarlo → cantidad y precio → mano de obra → «Crear presupuesto» | Borrador con subtotales y total. En R persiste al recargar. | ☐ |
| A4 | R | Borrador → «Verificar stock» | Muestra los faltantes por repuesto | ☐ |
| A5 | R | Borrador → «Enviar al cliente» → confirmar | La orden pasa a Esperando aprobación. Si MS2 falla (503), aparece «Reintentar aplicación». | ☐ |
| A6 | R | Orden Esperando repuestos → «Verificar disponibilidad» → «Reservar repuestos…» | La orden pasa a En reparación | ☐ |
| A7 | R | Orden Lista → «Registrar entrega» | La orden queda Entregada. Ya no hay acciones. | ☐ |
| A8 | R | `/ordenes` → «Ver solicitudes pendientes» → confirmar | La orden queda Cancelada. Luego, en su detalle, «Registrar devolución». | ☐ |
| A9 | L o R | `/repuestos` → «Registrar repuesto», luego búsqueda y «Solo bajo el umbral» | En R el filtro se aplica en el servidor y «Cargar más» respeta el filtro | ☐ |
| A10 | R | `/repuestos/<id>` → movimiento «Ingreso» +5, luego «Ajuste» −2 → «Ver historial» | El stock cambia. Aparecen 2 movimientos. | ☐ |
| A11 | R | `/repuestos` → «Ver alertas» y «Consultar umbral general» → guardar un valor | Alertas que calcula MS3. El umbral se actualiza. | ☐ |
| A12 | L o R | `/proveedores` → registrar → detalle → editar → eliminar | En R, eliminar un proveedor con repuestos muestra el 409 | ☐ |
| A13 | R | Más de 100 órdenes o vehículos | El listado está completo (AUD-07). Medir el tiempo de carga. | ☐ |

## 3. Mecánico

| # | Modo | Ruta y acción | Resultado esperado | Ejecutado |
|---|---|---|---|---|
| M1 | L o R | `/ordenes` → orden → «Ver presupuesto» | Presupuesto en **solo lectura**: sin «Crear» ni «Editar», porque D-1 está deshabilitada | ☐ |
| M2 | R | Orden En reparación asignada → «Marcar como lista» → confirmar | Estado Listo. Con otro mecánico, el botón aparece deshabilitado y el backend responde 403. | ☐ |
| M3 | L o R | Bitácora y evidencias en `/ordenes-asignadas/<id>` | Igual que en las fases anteriores | ☐ |
| M4 | L o R | `/inventario` | Solo consulta | ☐ |

## 4. Cliente

| # | Modo | Ruta y acción | Resultado esperado | Ejecutado |
|---|---|---|---|---|
| C1 | R | Login | En Network aparece `POST /clientes/perfil` (201 la primera vez, 200 después) antes de usar los vehículos | ☐ |
| C2 | L o R | `/mis-vehiculos` → «Registrar vehículo» | Abre el detalle del nuevo vehículo. En R, una patente repetida da 409. | ☐ |
| C3 | L o R | Detalle del vehículo → «Editar vehículo» | Solo se envían los campos cambiados. La patente no es editable. | ☐ |
| C4 | R | Orden en estado 1–3 → «Solicitar cancelación» con motivo | Mensaje «Solicitud… el taller debe confirmarla». El estado no cambia. | ☐ |
| C5 | R | Presupuesto enviado → aprobar o rechazar | Igual que en las fases anteriores | ☐ |
| C6 | L o R | «Ver historial de estados» | Lista cronológica | ☐ |

## 5. Comprobaciones transversales

| # | Modo | Comprobación | Ejecutado |
|---|---|---|---|
| T1 | L o R | Pulsar dos veces rápido cada botón de envío: debe generarse una sola solicitud en Network | ☐ |
| T2 | R | Cortar la red (DevTools → Offline) durante un envío: aparece un error y los datos siguen en el formulario | ☐ |
| T3 | R | Token expirado: un 401 cierra la sesión y un 403 muestra el error sin cerrarla | ☐ |
| T4 | Web y Android | Lector de pantalla (VoiceOver o TalkBack) sobre los botones nuevos: todos tienen una etiqueta legible | ☐ |
| T5 | Android | Formularios largos (presupuesto, repuesto) con el teclado abierto: los campos no quedan ocultos | ☐ |
