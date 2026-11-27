# Integridad de inventario y operaciones distribuidas

**Veredicto D-4: BLOCKED, prioridad crítica (CODEX-01).** Está confirmada la falta de llamadas de consumo/liberación desde este frontend. No está demostrada la ausencia de automatismos internos de MS2/MS3. No se debe agregar un descuento desde el frontend hasta resolver esa incógnita.

## Fuentes y responsabilidades

Se descargó mediante GET el [OpenAPI del gateway](https://api-tallerconnect.inf.uct.cl/openapi.json), versión 3.1.0, 94 operaciones. El JSON coincide semánticamente con la copia previa disponible en el scratchpad; se conserva con hash en `evidencias/openapi-current.json`. La coincidencia demuestra estabilidad del documento, no implementación del servidor.

| Servicio | Autoridad documentada | Lo que no puede inferirse |
|---|---|---|
| MS1 | Identidad, usuarios y roles; JWT original reenviado por gateway | Disponibilidad de MS2 o consistencia de inventario |
| MS2 | Vehículos, ingresos físicos, orden, estado e historial; entrega/devolución cierran ingreso en transacción local | Que su cambio 5→6 o 6→7 descuente stock o libere reservas en MS3 |
| MS3 | Presupuestos/versiones/decisiones; stock físico, compromisos y movimientos; coordinación de envío/decisión/reserva con MS2 | Atomicidad global con MS2; consumo/liberación automáticos en todas las salidas |
| MS4 | Evidencia multimedia y visibilidad del archivo | Que registrar una evidencia de reparación constituya un consumo; no existe tal efecto documentado |
| Gateway | Enrutamiento y errores de transporte | Transacciones de negocio o validación autoritativa del JWT |

## Flujo completo reconstruido

| Paso | Acción/cliente | Responsables y efecto documentado | Evidencia disponible y laguna |
|---|---|---|---|
| 1 Creación | Admin, `POST /ordenes` | MS2 crea orden Recibido y valida orden activa por vehículo | Servicio y pantalla implementados; sin ejecución autenticada |
| 2 Asignación | Admin, `PUT /ordenes/{id}/mecanico` | MS2 asigna; primera asignación 1→2, con historial | Interfaz y pruebas locales; autorización/asignación remotas pendientes |
| 3 Presupuesto | Admin, `POST /presupuestos`, `PUT .../items`, `POST .../versiones` | MS3 mantiene borradores/versiones; no es un consumo | Mecánico solo lectura por D-1; D-2 pendiente |
| 4 Envío | Admin, `POST .../envio` | MS3 persiste primer envío; coordina 2→3 en MS2; retry específico | Puede existir fallo anterior a la persistencia y fallo posterior; la UI los confunde |
| 5 Aprobación | Cliente propietario, `POST .../decision` | MS3 guarda decisión/evaluación; MS2 aplica 3→4/5/8 mediante hecho verificado | La respuesta publica `repuestos_reservados`; no se acreditó la reserva real por aprobar ni su atomicidad |
| 6 Reserva diferida | Admin, `POST /inventario/ordenes/{id}/disponibilidad` | MS3 reserva alcance aprobado; coordina 4→5 con MS2 | 503 de coordinación describe reserva persistida; 503 del gateway no acredita ese hecho |
| 7 Ejecución | Mecánico, bitácora/evidencia; consumo no expuesto | MS2 bitácora; MS4 archivos; MS3 ofrece `.../consumos` | Nadie acreditó qué evento registra las piezas efectivamente usadas |
| 8 Finalización | Mecánico asignado, `PATCH .../estado`, 5→6 | MS2 cambia estado e historial localmente | El propio contrato advierte que esta transición no acredita trabajo autorizado terminado; no declara consumo/liberación |
| 9 Entrega | Admin, `POST .../entrega`, 6→7 | MS2 registra entrega y cierra ingreso; repetición conserva registro | No describe conciliación con MS3 |
| 10 Cancelación | Cliente solicita; Admin confirma; rechazo inicial también puede cancelar | MS2 verifica en MS3 que no exista aprobación inicial; confirmación cambia estado/historial local | No confundir cancelar antes de aprobación con revertir consumos posteriores; automatismo de liberación sin acreditar |
| 11 Devolución | Admin, `POST .../devolucion` | MS2 registra devolución **física del vehículo**, conserva Cancelado y cierra ingreso | No representa una devolución de repuestos a stock |

Dos operaciones distintas no deben confundirse: `POST /inventario/disponibilidad` **solo consulta**, aunque sea POST; `POST /inventario/ordenes/{id}/disponibilidad` **reserva y coordina**. `POST .../reserva` ajusta compromisos al pendiente del presupuesto aprobado y publica si no pudo reservar. La matriz anterior llama por error D-5 a los bloqueos de consumo/liberación; corresponden a D-4.

## Matriz de efectos esperados: invariantes a acordar y comprobar

Definiciones: `P` stock físico; `R_o` reservado por una orden; `R_t=ΣR_o`; `A=P−R_t` libre para otras órdenes. Para una consulta de la propia orden, la disponibilidad puede incluir su reserva: `P−(R_t−R_o)`. No confundir ambos valores.

Esta tabla expresa **invariantes esperadas**, no operaciones automáticas demostradas del backend. `q` es la cantidad reservada/consumida; `r` el remanente. Si un ajuste negativo vulnera compromisos, MS3 debe definir rechazo o un procedimiento explícito; no corresponde inventarlo en el cliente.

| Evento | ΔP | ΔR_o | ΔA global | Movimiento/auditoría esperada | Orden | Presupuesto |
|---|---:|---:|---:|---|---|---|
| Crear/asignar | 0 | 0 | 0 | Historial MS2 según transición | 1→2 | Ausente/borrador |
| Crear/editar/enviar borrador | 0 | 0 | 0 | Historial/versionado MS3; envío MS2 | 2→3 al aplicar envío | Borrador→enviada |
| Aprobar sin repuestos | 0 | 0 | 0 | Decisión persistida y aplicación idempotente | 3→5 según contrato | Aprobada/vigente |
| Aprobar con stock | 0 | +q si esa operación efectivamente reserva | −q | Compromisos trazables; verificar hecho con MS3 | 3→5 | Aprobada |
| Aprobar sin stock | 0 | Según política todo/nada documentada por MS3 | Según compromiso efectivamente aplicado | Faltantes y evaluación guardada; no inventar reserva parcial | 3→4 | Aprobada |
| Consultar disponibilidad | 0 | 0 | 0 | Lectura/evaluación | Igual | Igual |
| Confirmar reserva diferida | 0 | +q pendiente | −q | Compromiso una vez por alcance/versión; coordinación recuperable | 4→5 al confirmar MS2 | Aprobada |
| Consumir q ya reservadas | −q | −q | 0 | Consumo auditable e idempotente | En reparación | Aprobada |
| Consumir q libres, si dominio lo permite | −q | 0 | −q | Consumo; nunca apropiarse de reserva ajena | Según regla a definir | Alcance a validar |
| Liberar remanente r | 0 | −r | +r | Liberación idempotente | Según evento a definir | Igual |
| Finalizar | Debe reflejar consumo real previo o atómico, sin doble descuento | Remanente reconciliado según política acordada | Derivado | Prueba de piezas usadas/pendientes; bloqueo o reconciliación si falta | 5→6 | Vigente |
| Entregar | Sin consumo físico adicional por el solo acto de entregar | No dejar reservas huérfanas tras cierre definitivo | Derivado | Entrega/ingreso MS2 y conciliación MS3 acreditada | 6→7 | Histórico vigente |
| Cancelar antes de aprobación | 0 salvo hechos previos que deban reconciliarse | Liberar cualquier reserva legítima remanente | +remanente | Motivo, actor, historial y liberación si aplica | →8 | Ausente/enviada/rechazada |
| Devolver vehículo cancelado | 0 por ese hecho | Según cierre de reservas ya resuelto | Derivado | Devolución física MS2 | 8 | Histórico |
| Devolver una pieza usada al almacén | +q solo si realmente reintegrable | No recrear reserva automáticamente | +q si libre | Movimiento inverso ligado al consumo, causa y responsable | Depende del dominio | No equivale a rechazar modificación |
| Repetir operación confirmada | 0 adicional | 0 adicional | 0 adicional | Mismo hecho o `repetido:true` | Sin duplicación de historial | Sin versión/decisión adicional |

No hay evidencia suficiente para asignar un valor real a las celdas condicionales de aprobación, cierre o reversión. En particular, `P=10,R_o=2,A=8` antes de una reparación no permite concluir si tras entregar quedará `P=8,R_o=0,A=8` o una reserva huérfana: hace falta observar MS3.

## Riesgos distribuidos y evidencia mínima

Las transacciones locales documentadas en MS2 no implican una transacción distribuida con MS3/MS4. Se necesitan correlación por orden/versión/operación, persistencia del hecho, aplicación idempotente y reconciliación. Outbox/saga es una posible implementación del backend; no se afirma que exista ni se prescribe agregarla sin conocerlo.

Para cada operación QA autorizada se deben capturar: P/R/A antes y después, compromisos por orden, movimientos con clave/actor/fecha, versión aprobada, estado e historial de orden y `X-Request-ID`. Introducir fallos **en QA** antes de persistir, después de persistir y antes/después de aplicar en el otro servicio. Repetir misma clave, otra clave, mismo actor y otro dispositivo. Verificar invariantes al restaurar los servicios y al cerrar la app.

Dos órdenes compitiendo por la última unidad deben producir un ganador o una reserva consistente, nunca dos compromisos sobre una unidad. Esta auditoría no verificó bloqueo/transacción SQL del backend ni ejecutó ese escenario remoto.

## Preguntas exactas que deben responder los responsables

**MS2:**

1. ¿Qué código/evento ejecuta MS2 al pasar 5→6, 6→7 y al cancelar? ¿Llama a consumos o liberación en MS3? Entregar implementación, contrato o traza de QA identificable.
2. ¿MS2 impide marcar Lista/Entregada con consumos pendientes o reservas sin conciliar? Si no, ¿qué servicio garantiza el cierre de esas reservas?
3. Si MS3 persiste y MS2 no aplica, ¿dónde queda el pendiente y quién lo reintenta tras una recarga, un cambio de usuario o el vencimiento del JWT?
4. ¿La devolución física del vehículo tiene algún efecto sobre MS3? Si sí, especificar evento y semántica; no inferirlo del nombre.
5. ¿Qué cancelaciones distintas del rechazo inicial y la solicitud previa a aprobación están soportadas? ¿Cómo se trata una reparación ya iniciada?

**MS3:**

1. ¿Aprobar reserva unidades, solo evalúa stock o realiza ambas cosas? ¿Qué significan exactamente `repuestos_reservados`, stock evaluado y compromiso persistido? Mostrar movimientos de la misma orden.
2. ¿Quién llama a `/consumos` y `/liberacion`, en qué momento y con qué clave estable? ¿Hay automatismos internos que ya las ejecutan?
3. ¿Qué evento libera remanentes después de una modificación, finalización, cancelación o entrega? ¿Cómo se evitan reservas huérfanas?
4. ¿Se aplican stock y movimientos en la misma transacción? ¿La validación de disponibilidad y reserva es atómica frente a dos órdenes concurrentes?
5. ¿Cuál es el alcance y la retención de `clave_operacion`? ¿Qué sucede con la misma clave y un payload distinto, otro actor o la respuesta original perdida?
6. ¿Se puede consultar un movimiento por clave para reconciliar antes de reintentar? El cliente actual no dispone de esa consulta en su flujo.
7. ¿Cómo se registran piezas no usadas, consumos parciales, devoluciones de piezas, anulaciones y reversos? ¿Hay una referencia al movimiento original?
8. ¿Cómo afecta aprobar/rechazar una modificación a reservas y consumos de la versión vigente? ¿En qué difieren `/versiones` y `/modificacion`?

**MS4:**

1. ¿Una evidencia de reparación o resultado final dispara algún efecto sobre MS2/MS3? Si no, confirmar explícitamente que no acredita consumo ni finalización.
2. ¿La carga se autoriza contra la asignación/propiedad vigente en MS2? ¿Qué sucede si se reasigna/cancela la orden durante una carga?
3. ¿Existe coordinación entre evidencia y finalización? ¿Cómo se recupera un archivo confirmado cuya respuesta se perdió o una referencia huérfana?

Hasta recibir respuestas y una prueba autenticada de P/R/A y movimientos, D-4 no puede recibir PASS ni considerarse una omisión exclusivamente visual.
