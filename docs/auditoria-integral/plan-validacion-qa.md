# Plan de validación autenticada real

**Estado:** BLOQUEADO POR FALTA DE ACCESO. No existen cuentas QA.

Este plan permite ejecutar la validación en cuanto Integración 2 entregue cuentas y datos. No contiene credenciales. Las credenciales se entregan fuera del repositorio y se cargan por variables de entorno locales que no se versionan; el `.env` no se modifica.

## 1. Entorno

- **Gateway:** `https://api-tallerconnect.inf.uct.cl/api`. Se pasa por la línea de comandos: `EXPO_PUBLIC_API_URL=… npx expo start --web`.
- **Verificación previa:** `scripts/demo-preflight.sh` (GET anónimos) y `GET /api/health/servicios`, que debe responder `ok` en MS1–MS4.
- **Restricción del entorno:** debe ser de integración o QA, **nunca producción**. Hay que confirmar con Integración 2 que el entorno UCT no es productivo antes de cualquier escritura.

## 2. Cuentas y datos necesarios

| Cuenta | Rol | Datos previos |
|---|---|---|
| QA-ADMIN | administrador | — |
| QA-MEC-1 | mecanico | Activo; asignable. |
| QA-MEC-2 | mecanico | Activo; para la reasignación y para probar el 403 de un «mecánico no asignado». |
| QA-CLI-1 | cliente | Perfil MS2 creado por la app (AUD-05). Al menos 1 vehículo. |
| QA-CLI-2 | cliente | Otro propietario, para probar el aislamiento: 404 o 403 en recursos ajenos. |

Datos de MS3 que deben crearse en el entorno QA:
- 2 proveedores.
- 3 repuestos:
  - R1 con stock suficiente.
  - R2 con stock bajo el umbral.
  - R3 con stock 0.
- Umbral general configurado.

## 3. Flujos a validar

Cada fila registra el `X-Request-ID` de la respuesta como evidencia. En la columna de autorización, **Sí** indica una escritura que necesita aprobación explícita antes de ejecutarla.

| # | Flujo | Rol | Endpoints | Resultado esperado | Escribe (requiere autorización) |
|---|---|---|---|---|---|
| 1 | Login de Cliente y perfil | QA-CLI-1 | `POST /auth/login`, `POST /clientes/perfil` | 200 y luego 201/200. Los vehículos ya no responden 404. | Sí (perfil) |
| 2 | Registrar y editar un vehículo | QA-CLI-1 | `POST /vehiculos`, `PATCH /vehiculos/{id}`, `GET /vehiculos` | 201; repetir la patente da 409; la edición se refleja en el listado. | Sí |
| 3 | Crear una orden | QA-ADMIN | `POST /ordenes` | 201 con estado Recibido. Repetir sobre el mismo vehículo da 409. | Sí |
| 4 | Asignar mecánico | QA-ADMIN | `GET /auth/usuarios`, `PUT /ordenes/{id}/mecanico` | El listado incluye a QA-MEC-1. 1→2 y el historial registra el cambio. | Sí |
| 5 | Crear un presupuesto con repuestos | QA-MEC-1 (D-1) y QA-ADMIN | `GET /repuestos?q=`, `POST /inventario/disponibilidad`, `POST /presupuestos`, `PUT …/items` | Borrador con R1 y R3. La disponibilidad marca faltantes de R3. Un mecánico no asignado recibe 404. | Sí |
| 6 | Enviar el presupuesto | QA-ADMIN | `POST …/envio` y, si hay 503, `POST …/envio-inicial/aplicacion` | La orden queda en 3. Repetir no duplica. | Sí |
| 7 | Decisión del Cliente | QA-CLI-1 | `POST …/decision` | Aprobar lleva a 4 o 5 según el stock. | Sí |
| 8 | Reservar e iniciar la reparación | QA-ADMIN | `GET`/`POST /inventario/ordenes/{id}/disponibilidad` | De 4 a 5 con reserva. Un 503 se resuelve repitiendo. | Sí |
| 9 | Orden lista | QA-MEC-1 y QA-MEC-2 | `PATCH /ordenes/{id}/estado` | QA-MEC-1 pasa de 5 a 6. QA-MEC-2 recibe 403. | Sí |
| 10 | Entrega | QA-ADMIN | `POST /ordenes/{id}/entrega` | De 6 a 7. Repetir devuelve el registro original. | Sí |
| 11 | Cancelación | QA-CLI-1 y QA-ADMIN | `POST …/cancelacion`, `GET /cancelaciones/pendientes`, `POST …/confirmacion`, `POST …/devolucion` | Pendiente → Cancelado → devolución registrada. | Sí |
| 12 | Inventario | QA-ADMIN | `POST`/`PATCH`/`DELETE /repuestos`, `POST /inventario/movimientos`, `GET /inventario/alertas`, `PUT /umbral-general` | Reenviar la misma `clave_operacion` responde `repetido: true`. Eliminar un repuesto usado da 409. | Sí |
| 13 | Proveedores | QA-ADMIN | `POST`/`PATCH`/`DELETE /proveedores` | Eliminar un proveedor con repuestos da 409. | Sí |
| 14 | Paginación | QA-ADMIN | `GET /ordenes` y `GET /vehiculos` con más de 100 registros | El listado completo no tiene duplicados (AUD-07). | No (requiere datos sembrados) |
| 15 | Sesión | Todos | Cualquiera, con un token expirado | Un 401 cierra la sesión y un 403 no. | No |
| 16 | Aislamiento por rol | QA-CLI-2 | `GET /ordenes/{id}` y `/vehiculos/{id}` de QA-CLI-1 | 404 o 403, y la app no muestra datos ajenos. | No |
| 17 | Notificaciones | QA-ADMIN | `GET /notificaciones`, `PATCH …/leer` | Valida AUD-04 y el esquema de respuesta, que no está publicado. | Sí (leído) |

## 4. Preparación y limpieza

- **Preparación:** la ejecuta Integración 2 o un script aprobado. No se usan datos de clientes reales.
- **Limpieza:** el contrato no ofrece `DELETE` de órdenes ni de vehículos. Las órdenes de prueba se cierran por entrega o cancelación más devolución. Los repuestos y proveedores de prueba solo se pueden eliminar si nunca se usaron. Lo que no se pueda eliminar se marca con el prefijo `QA-` en el nombre o la patente, para identificarlo.
- **Registro de evidencias:** guardar en `docs/auditoria-integral/evidencias-qa/` (por crear) la fecha, el rol, el endpoint, el estado HTTP y el `X-Request-ID`. No guardar tokens ni datos personales.

## 5. Operaciones que requieren autorización explícita

Todas las filas marcadas con «Sí» en la tabla de flujos. Además:
- Configurar el umbral general.
- Mover stock.
- Cualquier operación en un entorno que no esté confirmado como QA.
