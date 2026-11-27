**05-permisos-y-roles.md**

**D-1 permanece deshabilitada en el frontend.**

| Operación de presupuesto | Permiso implementado en MS3 | Restricción adicional |
|---|---|---|
| Crear | Mecánico o Administrador | Mecánico asignado; orden abierta |
| Editar borrador | Mecánico o Administrador | Asignación; versión editable |
| Crear versión | Mecánico o Administrador | Asignación; reglas de borrador/versionado |
| Crear modificación | Mecánico o Administrador | Asignación; aprobación previa |
| Enviar | Solo Administrador | Última versión, ítems y precios válidos |
| Aprobar/rechazar | Cliente | Propiedad confirmada por MS2 |
| Reintentar envío inicial | Administrador | Hecho de envío persistido |
| Reintentar decisión | Cliente responsable | Decisión inicial persistida |

Evidencia: `RP3:73`, :151, :306, :345, :374, :415 y :501; verificador MS2 `backend/services/ms3_presupuestos/integracion_ms2.py:97`.

El gateway transporta estas solicitudes; las restricciones efectivas se aplican dentro de MS3.

El verificador exige que `mecanico_actual_id` coincida con la identidad autenticada, salvo Administrador. La lectura por otro rol de una cuenta multirol no sustituye esa comprobación para editar. Para decidir, se solicita explícitamente propiedad y se exige la cabecera de confirmación de MS2.

**Alcance de lectura**

Los handlers de listado, detalle y versión de MS3 permiten acceso global al personal del taller: `RP3:189`, :256 y :276. No aplican la misma comprobación de asignación que las escrituras.

Esto es una diferencia real respecto de MS2, donde el mecánico tiene alcance por asignación. Debe decidirse si la lectura global de presupuestos es un requisito aprobado. No se clasifica automáticamente como acceso indebido sin esa decisión.

**Documentación y negocio**

- Permiso de creación/edición por mecánico: implementado y documentado.
- Envío por mecánico: denegado por implementación.
- Habilitación de la interfaz móvil: **no aprobada**.
- Restricción móvil vigente: `M/src/constants/permissions.ts:20`, `MECHANIC_EDITS_BUDGET=false`.

No corresponde habilitar el flag a partir de esta auditoría.

**Seguridad pendiente**

MS1–MS4 validan firma y expiración del JWT. Los guards normalmente utilizan los roles contenidos en el token; no consultan el rol vigente en cada operación.

Retirar un rol no invalida inmediatamente un token ya emitido mediante el código inspeccionado. Debe acordarse la ventana aceptable de revocación y probarse. Es una limitación del diseño observada, no una explotación demostrada.

QA debe cubrir dos mecánicos y dos clientes, recursos ajenos, reasignación, multirol, rol retirado, usuario inactivo y expiración durante coordinación entre servicios.
