**04-integridad-inventario.md**

**D-4: brecha estática confirmada; aceptación funcional bloqueada.**

Para abreviar referencias, todos estos archivos pertenecen a B:

| Alias | Archivo |
|---|---|
| O2 | `backend/services/ms2_taller/services/ordenes.py` |
| RO2 | `backend/services/ms2_taller/routers/ordenes.py` |
| P3 | `backend/services/ms3_presupuestos/services/presupuestos.py` |
| RP3 | `backend/services/ms3_presupuestos/routers/presupuestos.py` |
| R3 | `backend/services/ms3_presupuestos/services/reservas.py` |
| D3 | `backend/services/ms3_presupuestos/services/disponibilidad.py` |
| DR3 | `backend/services/ms3_presupuestos/services/disponibilidad_repuestos.py` |
| RI3 | `backend/services/ms3_presupuestos/routers/inventario.py` |
| I3 | `backend/services/ms3_presupuestos/services/inventario.py` |
| RM3 | `backend/services/ms3_presupuestos/persistencia/repositorios.py` |
| U3 | `backend/services/ms3_presupuestos/persistencia/unidad_de_trabajo.py` |

Las rutas públicas siguientes llevan prefijo `/api`.

**Cadena de ejecución**

| Transición | Endpoint y controlador | Función y persistencia | Comunicación, repetición y errores |
|---|---|---|---|
| Crear → Recibido, estado 1 | `POST /ordenes`; RO2:859 `registrar_orden` | O2:486 `crear_orden` → :393 `registrar_orden_sin_confirmar`; ingreso, orden, historial y outbox | Lock de vehículo y validación de cupo; commit local. Otra orden activa produce conflicto; no recibo por intención |
| Primera asignación 1→2 | `PUT /ordenes/{id}/mecanico`; RO2:1915 | Verifica destino en MS1 en :1955; O2:525 `asignar_mecanico`; asignación/historial/capacidad | Mismo responsable no duplica historial. Fallo MS1 antes de escribir →503 |
| Crear presupuesto | `POST /presupuestos`; RP3:151 `crear` | P3:112 `crear_presupuesto`; presupuesto único por orden y borrador 1 | Consulta MS2, valida asignación y orden abierta. Transacción MS3; presupuesto existente →409 |
| Editar/versionar | `PUT …/versiones/{n}/items`; `POST …/versiones` o `/modificacion` | P3:130, :157 y :222 | Lock de presupuesto; borrador editable; aprobada protegida. Sin efectos físicos de stock |
| Envío inicial 2→3 | `POST …/versiones/{n}/envio`; RP3:415 | P3:275 congela y registra aviso; después coordinador →MS2; O2:1110 aplica estado/historial | Prevalidación puede fallar antes de guardar. Fallo posterior →503 con hecho y ruta de aplicación. Retry por presupuesto |
| Primera aprobación 3→5 o 3→4 | `POST …/versiones/{n}/decision`; RP3:501 | P3:320, especialmente :360–397; evaluación, reserva y decisión en transacción MS3 | Propiedad verificada en MS2. Después MS2 consulta decisión y aplica en O2:1035. Fallo posterior conserva decisión/reserva |
| Rechazo inicial 3→8 | Mismo endpoint | Guarda rechazo con motivo y confirmación; MS2 aplica Cancelado | No reserva por el rechazo. No realiza reversión física de piezas |
| Reserva pendiente | `POST /inventario/ordenes/{id}/reserva`; RI3:302 | R3:110 calcula pendiente y ajusta compromiso | Transacción local; `reservado:false` si falta stock. No cambia estado MS2 |
| Reserva e inicio 4→5 | `POST …/disponibilidad`; RI3:385 | DR3:34 reserva; después coordinador →MS2; O2:1164 aplica | Clave `disp:orden:version_id`. Timeout/5xx →pendiente. Rechazo 4xx →movimientos compensatorios |
| Consumo explícito | `POST …/consumos`; RI3:327 | R3:128; reduce stock y registra movimientos | No llamado por finalización/entrega. Lote atómico; misma identidad por pieza devuelve previo |
| Liberación explícita | `POST …/liberacion`; RI3:351 | R3:177; registra liberaciones de saldos | No aumenta stock físico. Defectos de identidad descritos abajo |
| Finalización 5→6 | `PATCH /ordenes/{id}/estado`; RO2:1569 | O2:767 `cambiar_estado_orden`; estado, historial y outbox | Solo mecánico asignado para finalizar. No consulta consumos ni reservas; sin compensación de stock |
| Entrega 6→7 | `POST …/entrega`; RO2:1697 | O2:956; fecha/actor de entrega, salida de ingreso, estado e historial | Lock local; repetición conserva entrega. No invoca MS3 |
| Solicitud de cancelación | `POST …/cancelacion`; RO2:2109 | O2:171; registra solicitud, sin cambiar estado | Solo propietario; estados 1/2/3; consulta aprobación MS3. Repetición compatible recupera solicitud |
| Confirmación →8 | `POST …/cancelacion/confirmacion`; RO2:2299 | O2:233; solicitud, Cancelado e historial | Reconsulta aprobación MS3 bajo lock local. No libera reservas ni compensa consumos |
| Devolución física | `POST …/devolucion`; RO2:1825 | O2:917; fecha/actor y cierre de ingreso; conserva 8 | Repetición conserva registro. No representa devolución de repuestos |
| Liberación oportunista de cierre | Intentar ciertas escrituras de presupuesto cerrado; RP3:112 | RP3:117 → P3:100 → R3:177 | Confirma liberación y después responde 409 por orden cerrada. No se dispara al entregar/cancelar |

La búsqueda de llamadas y la inspección AST localizaron `consumir_para_orden` solamente desde el router de inventario. `liberar_reservas_de_orden_cerrada` se invoca desde el guard de escrituras de presupuestos. No se encontró un consumidor de eventos de MS2 que cierre inventario en MS3.

La prueba `backend/services/ms3_presupuestos/tests/test_conexion_ordenes.py:119` confirma el alcance de su escenario: simula una orden cancelada y **después intenta crear una versión** para provocar la liberación. No prueba una liberación automática durante la cancelación real.

**Efectos**

`P`: stock físico. `R`: reserva de la orden. `A=P−reservas totales`. `q`: cantidad usada o reservada.

| Evento | Efecto esperado para un ciclo conciliado | Efecto implementado |
|---|---|---|
| Crear/asignar | Sin cambio de P/R/A | Sin movimientos de stock |
| Crear/editar/enviar | Sin consumo físico | Sin consumo; envío cambia presupuesto y puede aplicar estado 3 |
| Aprobar con stock | P igual; R aumenta; A disminuye | Sí, sobre cantidades pendientes de los repuestos presentes en la versión |
| Aprobar sin stock | Política explícita de espera | No agrega reserva nueva; decisión aprobada con faltantes |
| Aprobar modificación que reduce una pieza presente | Liberar sobrante | Ajusta esa pieza |
| Aprobar modificación que elimina una pieza | Liberar su reserva remanente | **No la incluye en el objetivo; puede conservar reserva huérfana** |
| Consumir reservado q | P−q, R−q; A global normalmente igual | Implementado por consumo explícito |
| Consumir libre q | P−q; no apropiarse de reservas ajenas | Permitido por disponibilidad libre; no exige que corresponda al alcance aprobado |
| Liberar q | P igual, R−q, A+q | Implementado explícitamente |
| Finalizar | Conciliar piezas usadas y remanentes según política | Solo estado 5→6; P/R quedan como estaban |
| Entregar | Cierre sin reservas huérfanas | Solo cierre MS2; P/R quedan como estaban |
| Cancelar | Liberar remanentes legítimos; resolver hechos previos | Sin operación MS3 en la confirmación |
| Devolver vehículo | Sin reintegro automático de piezas | Solo salida física MS2 |
| Devolver pieza | Movimiento trazable ligado al consumo original | No se identificó un flujo específico de devolución de piezas |
| Ajustar físico por debajo de reservas | Rechazo o déficit explícitamente gestionado | Permite P<R sin reconciliación asociada |

Ejemplo derivado del código: aprobar dos piezas con `P=10` deja `P=10,R=2,A=8`. Finalizar y entregar sin consumo explícito deja los mismos valores. Una escritura posterior bloqueada del presupuesto puede liberar R, pero seguirá `P=10`; **liberar no acredita que las piezas usadas hayan sido descontadas**.

**Defectos determinantes**

- `R3:86` recorre exclusivamente claves del objetivo. Las piezas eliminadas de la modificación no se liberan.
- `DR3:49` calcula cantidades totales aprobadas; no resta lo consumido, a diferencia de `D3:156`.
- `DR3:117` registra liberación de reserva anterior usando el prefijo que `DR3:180` interpreta como reserva ya liberada. Puede invalidar su propia confirmación cuando existía reserva previa.
- `DR3:65` y :169 comprueban movimientos históricos, no necesariamente el saldo reservado actual después de consumos o liberaciones realizadas por otros endpoints.
- `RI3:98` omite verificación remota de orden para Administrador. Consumos pueden referenciar órdenes inexistentes.
- Los endpoints de consumo no aplican un control de estado terminal ni un límite contra el alcance aprobado.
- Un cambio de presupuesto posterior a la primera aprobación puede generar faltantes sin aplicar un cambio de estado en MS2: `RP3:530` coordina exclusivamente la primera decisión.

**Fallo parcial e idempotencia**

La unidad de trabajo confirma o revierte escrituras locales en `U3:51`. No existe transacción distribuida.

- Si MS3 guarda y MS2 falla, el hecho permanece y debe aplicarse posteriormente.
- Reserva diferida compensa ciertos rechazos definitivos mediante movimientos; ante timeout conserva el pendiente.
- Un 503 del gateway no demuestra que MS3 haya recibido la solicitud.
- Un 409 posterior puede significar operación previa ya realizada, conflicto de datos o estado incompatible. No debe traducirse automáticamente a éxito.
- Una clave nueva puede repetir un efecto de una intención anterior.
- Las garantías de consumo/liberación por lote presentan los defectos descritos en los tickets B-05 y B-06.

**Cierre de D-4**

La evidencia estática resuelve quién administra inventario y demuestra la ausencia de conciliación en las transiciones examinadas. **No permite aprobar la integridad del despliegue.**

MS2/MS3 y negocio deben acordar el evento de consumo, remanentes, devoluciones, cancelación posterior a aprobación y recuperación. Después deben ejecutar en QA: última unidad concurrente, consumo parcial, modificación que retira una pieza, cierre sin consumo, respuesta perdida, compensación y reconciliación.
