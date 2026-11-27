# Decisiones de negocio pendientes (D-1 a D-8)

- **Estado:** ninguna decisión está aprobada. Cada fila del resumen indica lo que hace hoy el frontend.
- **Actualización 2026-11-26 (Fase 2.5):** D-1 queda **deshabilitada** por instrucción del equipo (`85b37fa`).

| ID | Tema | Comportamiento actual | Recomendación técnica | Aprueba |
|---|---|---|---|---|
| D-1 | El mecánico crea y edita el presupuesto | Solo lectura | Alternativa B, tras la confirmación formal | Product owner con Integración 2 (MS3) |
| D-2 | Modificar un presupuesto aprobado | Usa `POST …/versiones` | Confirmar con MS3; probablemente alternativa B | Responsable de MS3 |
| D-3 | Precio de catálogo del repuesto | Precio manual en cada ítem | Alternativa A para la entrega actual | Product owner; MS3 si se elige B |
| D-4 | Consumo y liberación de repuestos | Solo reserva; no consume ni libera | Definir el flujo (B o C) con MS2 y MS3 | Integración 2 |
| D-5 | Nuevas atenciones y capacidad del taller | Sin pantallas | A hasta que exista el requisito | Product owner |
| D-6 | Normalización de la patente | Mayúsculas al registrar | Consultar a MS2 si la unicidad distingue mayúsculas | Autor del servicio y MS2 |
| D-7 | Estados que no están en el catálogo de MS2 | 2 estados extra, solo etiquetas | Alternativa C | Equipo frontend |
| D-8 | Registro público de Cliente | Sin pantalla | Confirmar el alcance | Product owner |

---

## D-1. El mecánico crea y edita el presupuesto

**Comportamiento anterior (antes de AUD-03):**
- Solo el Administrador veía el presupuesto con permisos de gestión.
- El mecánico no tenía ruta de presupuesto.

**Comportamiento actual:**
- El mecánico abre `/(mecanico)/ordenes/[id]/presupuesto` en **solo lectura**, porque `ROLE_CAPABILITIES.MECHANIC_EDITS_BUDGET = false` (`src/constants/permissions.ts:20`).
- El mecanismo de edición se conserva.

**Contrato del backend:**
- Gateway 3.1.0: `POST /presupuestos` y `PUT …/versiones/{n}/items` indican «Mecánico o Administrador».
- MS3 exige que la orden esté asignada al mecánico.
- `docs/visibilidad-campos-por-rol.md`, sobre MS3 0.1.0, ya lo indicaba.
- La restricción anterior era de interfaz: `docs/integracion-ms3.md` dice «no está confirmado que otro rol tenga permiso».

| Alternativa | Riesgo |
|---|---|
| A. Mantener deshabilitado (actual) | El mecánico no puede proponer ítems ni repuestos. El Administrador concentra la carga y el diagnóstico se transcribe a mano. |
| B. Habilitar sin envío | Si MS3 no aplicara la regla de asignación, un mecánico podría editar órdenes ajenas. Mitigación: validarlo con QA-MEC-2 (plan QA, flujo 5). |
| C. Habilitar con envío | El contrato no lo permite: el envío es «Solo Administrador». **Descartada.** |

**Recomendación técnica:** alternativa B tras la confirmación formal y la validación del flujo 5 del plan QA. El cambio es una línea.

**Aprueba:** product owner junto con Integración 2 (MS3).

---

## D-2. Modificar un presupuesto aprobado

**Comportamiento anterior:** no existía.

**Comportamiento actual:** «Proponer modificación» llama a `POST /presupuestos/{id}/versiones` (`src/components/budgets/budget-edit-actions.ts`).

**Contrato del backend:**
- `POST …/modificacion` crea una versión con `es_modificacion: true` y mantiene vigente la aprobada.
- `POST …/versiones` dice que sirve para «proponer una modificación tras una aprobación».
- No queda claro si ambas producen el mismo efecto sobre `es_modificacion` y sobre la orden.

| Alternativa | Riesgo |
|---|---|
| A. `…/versiones` (actual) | Si MS3 solo marca `es_modificacion` con `/modificacion`, el cliente no vería el aviso «Modificación…» y la regla «rechazar una modificación no cancela» podría aplicarse distinto. |
| B. `…/modificacion` cuando la versión está aprobada | Requiere cambiar `createVersion` según el estado. El riesgo es bajo. |

**Recomendación técnica:** confirmar con MS3. Si `es_modificacion` solo lo fija `/modificacion`, conviene la alternativa B.

**Aprueba:** responsable de MS3.

---

## D-3. Precio de catálogo del repuesto

**Comportamiento anterior y actual:** el precio se escribe en cada ítem del presupuesto.

**Contrato del backend:** `RepuestoSalida` no tiene precio.

| Alternativa | Riesgo |
|---|---|
| A. Precio manual (actual) | Hay errores de digitación y precios inconsistentes entre presupuestos. |
| B. Agregar un precio de lista en MS3 | Requiere un cambio de contrato y migración de datos. |
| C. Precio de lista local en el frontend | Es una regla de negocio en el cliente, sin persistencia ni auditoría. **No recomendada.** |

**Recomendación técnica:** A para la entrega actual. Si el negocio necesita precio de lista, B.

**Aprueba:** product owner; MS3 si se elige B.

---

## D-4. Consumo y liberación de repuestos durante la reparación

**Comportamiento actual:**
- Solo se reserva el alcance aprobado (`POST /inventario/ordenes/{id}/disponibilidad`, paso 4→5).
- Nunca se llama a `…/consumos` ni a `…/liberacion`.

**Contrato del backend:** los endpoints existen, pero el contrato no dice qué evento de la orden los dispara ni quién los ejecuta.

| Alternativa | Riesgo |
|---|---|
| A. No implementar (actual) | El stock físico no se descuenta al usar las piezas. El stock comprometido queda reservado indefinidamente al entregar o cancelar, salvo que MS2 o MS3 lo hagan internamente (no verificable). |
| B. Consumir automáticamente al pasar de 5 a 6 | Es una regla inventada en el frontend; si MS2 o MS3 ya lo hacen, se descontaría dos veces. |
| C. Acción manual del mecánico «Registrar repuestos usados» | Depende de la disciplina del usuario. |

**Recomendación técnica:** preguntar a Integración 2 si MS2 o MS3 consumen o liberan internamente al entregar o cancelar. Si no lo hacen, definir B o C. **Riesgo alto de inconsistencia de stock si nadie lo hace.**

**Aprueba:** Integración 2.

---

## D-5. Nuevas atenciones y capacidad del taller

**Comportamiento actual:** no hay pantallas para `/ordenes/nuevas-atenciones*` ni para `/ordenes/configuracion/capacidad/*`.

**Contrato del backend:** los endpoints existen.

| Alternativa | Riesgo |
|---|---|
| A. No implementar | Si `POST /ordenes` rechaza la creación por falta de cupo diario, el Administrador no puede ajustarlo desde la app. |
| B. Implementar las pantallas | Alcance adicional sin requisito confirmado. |

**Recomendación técnica:** A hasta que exista el requisito. Hay que validar en QA el mensaje de error cuando se agota el cupo.

**Aprueba:** product owner.

---

## D-6. Normalización de la patente

**Comportamiento actual:** `buildCreateVehiclePayload` convierte la patente a mayúsculas (`src/services/vehicles.service.ts:103`). Es código de otro integrante y no se cambió.

**Contrato del backend:** «No se prescribe formato ni largo; solo se eliminan espacios exteriores».

| Alternativa | Riesgo |
|---|---|
| A. Mantener las mayúsculas | La patente guardada difiere de lo escrito. Si la unicidad del backend distingue mayúsculas, el frontend impide duplicados que el backend admitiría. El riesgo es bajo. |
| B. Quitar las mayúsculas | Un mismo vehículo podría registrarse dos veces con distinta capitalización, si el backend distingue mayúsculas. |

**Recomendación técnica:** preguntar a MS2 si la unicidad distingue mayúsculas, y decidir según la respuesta.

**Aprueba:** autor del servicio de vehículos y MS2.

---

## D-7. Estados que no están en el catálogo de MS2

**Comportamiento actual:**
- `pausado_por_presupuesto_rechazado` y `control_calidad` están declarados en `src/constants/orderStatus.ts:13` y `:16`.
- Se usan como etiquetas en `OrderDetailScreen.tsx:42`, `VehicleDetailScreen.tsx:93` y `OrderDetailView.tsx:60`.
- No tienen código MS2, así que nunca llegan del backend.

**Contrato del backend:** el catálogo oficial tiene 8 estados.

| Alternativa | Riesgo |
|---|---|
| A. Mantenerlos | Es código muerto que sugiere estados inexistentes. |
| B. Retirarlos | Pueden afectar a las vistas demo y a otros módulos. |
| C. Marcarlos como solo demo | Bajo. |

**Recomendación técnica:** C ahora y B en una limpieza coordinada con sus autores.

**Aprueba:** equipo frontend.

---

## D-8. Registro público de Cliente

**Comportamiento actual:** no hay pantalla. Las cuentas se crean fuera de la app.

**Contrato del backend:** `POST /auth/register` crea una cuenta con rol Cliente.

| Alternativa | Riesgo |
|---|---|
| A. No implementar | Dependencia operativa del taller para crear las cuentas. |
| B. Implementar el registro | Hay que validar contraseñas, el consentimiento y el abuso (el rate limit no está documentado). |

**Recomendación técnica:** confirmar el alcance. Si se implementa, debe seguir el flujo de registro, login y perfil (AUD-05).

**Aprueba:** product owner.
