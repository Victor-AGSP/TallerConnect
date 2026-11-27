**10-tickets-segundo-anio.md**

Los escenarios siguientes son especificaciones para QA posterior. No se ejecutaron. Cada ticket describe orientación y alternativas, sin parche.

**B-01 — Cierre de orden sin conciliación de inventario**

1. **Identificador:** B-01.
2. **Responsable:** MS2 y MS3; aprobación de negocio.
3. **Criticidad:** Crítica.
4. **Descripción:** finalizar/entregar no consume ni concilia reservas.
5. **Contexto:** una orden cerrada debe conservar evidencia de piezas realmente usadas y remanentes.
6. **Archivo/línea:** O2:767, :956; RP3:112; P3:100.
7. **Cadena:** PATCH estado →commit MS2; entrega →commit MS2; sin llamada a consumo/liberación.
8. **Evidencia reproducible:** aprobar dos piezas, finalizar y entregar sin consumo; inspeccionar P/R/movimientos. Estáticamente no existe invocación en esa cadena.
9. **Causa raíz:** cierre local desacoplado del inventario; liberación posterior dependiente de otra escritura.
10. **Impacto:** físico incorrecto o reservas huérfanas.
11. **Conceptos:** invariantes, transacción local, saga, outbox, reconciliación.
12. **Orientación:** acordar cuándo registrar uso y qué condición permite cerrar.
13. **Alternativas:** consumo explícito previo con cierre validado; coordinación por eventos; saga de cierre.
14. **Pruebas:** uso parcial, remanentes, cierre repetido, respuesta perdida, servicio caído.
15. **Aceptación:** orden cerrada con consumos trazables y reservas resueltas; ningún efecto duplicado.
16. **Defensa:** ¿por qué liberar una reserva no demuestra ni revierte consumo?

**B-02 — Una modificación no libera piezas retiradas**

1. **Identificador:** B-02.
2. **Responsable:** MS3.
3. **Criticidad:** Alta.
4. **Descripción:** el ajuste solo recorre repuestos del nuevo objetivo.
5. **Contexto:** retirar una pieza propuesta debe resolver su compromiso anterior.
6. **Archivo/línea:** P3:418; R3:82 y :86.
7. **Cadena:** decidir modificación →pendientes de nueva versión →`ajustar_reserva`.
8. **Evidencia reproducible:** reservar A=2; aprobar modificación que contiene solo mano de obra; comprobar reserva de A.
9. **Causa raíz:** no se incorpora la unión de repuestos anteriores y nuevos.
10. **Impacto:** stock disponible artificialmente reducido.
11. **Conceptos:** diferencia de conjuntos, saldo, alcance vigente.
12. **Orientación:** definir objetivo cero para remanentes retirados y registrar liberación auditable.
13. **Alternativas:** normalizar objetivo completo; operación explícita de reconciliación de alcance.
14. **Pruebas:** retirar uno/todos, sustituir A por B, consumo parcial previo.
15. **Aceptación:** reservas coinciden con el pendiente aprobado; consumos previos intactos.
16. **Defensa:** ¿cómo se distingue retirar una pieza pendiente de devolver una ya consumida?

**B-03 — Reserva diferida con semántica y confirmación inconsistentes**

1. **Identificador:** B-03.
2. **Responsable:** MS3, integración MS2.
3. **Criticidad:** Alta.
4. **Descripción:** la reserva diferida usa cantidades totales y marcadores históricos incompatibles con otros flujos.
5. **Contexto:** continuar una reparación debe reservar únicamente lo pendiente y confirmar un hecho válido.
6. **Archivo/línea:** DR3:49, :65, :117, :169 y :180.
7. **Cadena:** RI3:395 →reserva →coordinador →MS2 →verificación de reserva.
8. **Evidencia reproducible:** comparar presupuesto de cinco, dos consumidos: `/reserva` calcula tres y `/disponibilidad` calcula cinco. Con reserva anterior, revisar el marcador de liberación y la confirmación.
9. **Causa raíz:** dos algoritmos y significado ambiguo de “liberación” del mismo prefijo.
10. **Impacto:** sobrereserva, rechazo de reserva recién creada o confirmación histórica sin saldo actual.
11. **Conceptos:** identidad de hechos, saldo versus historial, compensación.
12. **Orientación:** unificar significado de pendiente y separar reemplazo de reserva de su anulación.
13. **Alternativas:** agregado persistente de reserva; cálculo común con recibo de operación.
14. **Pruebas:** reserva previa, consumo parcial, liberación externa, modificación, retry después de timeout.
15. **Aceptación:** ambos flujos respetan el mismo pendiente y la confirmación acredita la reserva correspondiente.
16. **Defensa:** ¿qué demuestra un movimiento de compromiso antiguo sobre el saldo actual?

**B-04 — Movimientos con referencia a orden no verificada**

1. **Identificador:** B-04.
2. **Responsable:** MS3.
3. **Criticidad:** Alta.
4. **Descripción:** Administrador puede operar stock con una referencia lógica de orden que no se valida.
5. **Contexto:** todo consumo debe ser atribuible a una orden real.
6. **Archivo/línea:** RI3:98, :150 y :334; R3:128.
7. **Cadena:** guard Administrador →omite verificador →consumo/movimiento →persistencia.
8. **Evidencia reproducible:** en QA, intentar consumo con stock libre y orden positiva inexistente.
9. **Causa raíz:** excepción administrativa omite integridad referencial, además de autorización.
10. **Impacto:** movimientos huérfanos y pérdida de trazabilidad.
11. **Conceptos:** autorización, referencias entre servicios, validación de dominio.
12. **Orientación:** validar existencia también para Administrador; acordar estados y alcance permitido.
13. **Alternativas:** consulta autoritativa; referencia local sincronizada con garantías explícitas.
14. **Pruebas:** inexistente, cerrada, ajena, asignada, MS2 caído.
15. **Aceptación:** referencias inválidas no producen movimientos; indisponibilidad no equivale a existencia.
16. **Defensa:** ¿por qué privilegio administrativo no reemplaza integridad de datos?

**B-05 — Identidad incompleta del consumo por lote**

1. **Identificador:** B-05.
2. **Responsable:** MS3.
3. **Criticidad:** Alta.
4. **Descripción:** la clave se comprueba por repuesto, sin recibo del conjunto original.
5. **Contexto:** una clave debe identificar una operación completa.
6. **Archivo/línea:** R3:144–154.
7. **Cadena:** clave K →claves `K:repuesto` →consulta solo de repuestos recibidos.
8. **Evidencia reproducible:** consumir `{A,B}` con K; repetir solo `{A}` se acepta como repetido. Reutilizar K con conjunto disjunto puede consumir otra vez.
9. **Causa raíz:** identidad del lote derivada exclusivamente de sus elementos.
10. **Impacto:** payload diferente no rechazado consistentemente; recuperación engañosa.
11. **Conceptos:** idempotencia, fingerprint canónico, ámbito de clave.
12. **Orientación:** guardar identidad y resultado del lote completo.
13. **Alternativas:** tabla de operaciones; cabecera de lote y movimientos hijos.
14. **Pruebas:** mismo conjunto reordenado, subconjunto, superconjunto, disjunto y cantidades distintas.
15. **Aceptación:** misma intención recupera resultado íntegro; misma clave con otro contenido produce 409.
16. **Defensa:** ¿por qué unicidad de `K:A` no garantiza unicidad semántica de K?

**B-06 — Liberación confunde prefijos y no conserva resultados vacíos**

1. **Identificador:** B-06.
2. **Responsable:** MS3.
3. **Criticidad:** Alta.
4. **Descripción:** cualquier movimiento con el prefijo puede considerarse una liberación previa.
5. **Contexto:** reintentar liberar debe recuperar la liberación original.
6. **Archivo/línea:** R3:181–196.
7. **Cadena:** `liberar_orden` →búsqueda por `startswith` →retorno anticipado.
8. **Evidencia reproducible:** consumir con K y luego liberar con K: puede devolver consumos como repetición. Liberar sin saldo no deja recibo; reservar después y repetir K puede producir un efecto nuevo.
9. **Causa raíz:** identidad sin tipo de operación ni registro independiente de resultado.
10. **Impacto:** reserva sin liberar o repetición con efectos nuevos.
11. **Conceptos:** namespaces, resultados nulos, idempotencia durable.
12. **Orientación:** identificar operación, orden, tipo y resultado incluso sin movimientos.
13. **Alternativas:** recibo de operación; agregado de liberación.
14. **Pruebas:** colisión con consumo, prefijos anidados, cero saldo, reserva posterior, concurrencia.
15. **Aceptación:** colisiones rechazadas; repetir resultado vacío sigue sin efectos.
16. **Defensa:** ¿una operación sin filas de movimiento deja de necesitar identidad?

**B-07 — Ajuste físico deja compromisos sin cobertura**

1. **Identificador:** B-07.
2. **Responsable:** MS3 y negocio.
3. **Criticidad:** Alta.
4. **Descripción:** el ajuste verifica P≥0, pero permite P<R sin tratamiento asociado.
5. **Contexto:** una diferencia física puede invalidar promesas a órdenes.
6. **Archivo/línea:** I3:178–189; modelo Repuesto `proveedor.py:99`.
7. **Cadena:** ajuste →nuevo stock no negativo →commit; reservas permanecen.
8. **Evidencia reproducible:** P=10,R=8; ajuste −5 deja P=5,R=8,A=−3.
9. **Causa raíz:** control exclusivo del físico, sin gestión del déficit comprometido.
10. **Impacto:** reparación considerada abastecida sin stock suficiente.
11. **Conceptos:** invariantes, disponibilidad, conciliación.
12. **Orientación:** aprobar política de rechazo o déficit explícito y auditable.
13. **Alternativas:** impedir ajuste incompatible; aceptar conteo físico y activar resolución de reservas.
14. **Pruebas:** ajuste al límite, por debajo, varias órdenes y consumo concurrente.
15. **Aceptación:** déficit rechazado o representado y resuelto de forma explícita; ninguna corrección física se oculta.
16. **Defensa:** ¿qué debe priorizarse si el conteo real contradice una reserva?

**B-08 — Modificación aprobada con faltantes conserva estado de reparación**

1. **Identificador:** B-08.
2. **Responsable:** MS3/MS2 y negocio.
3. **Criticidad:** Alta.
4. **Descripción:** solo la primera decisión coordina un cambio de estado.
5. **Contexto:** una modificación puede cambiar las necesidades materiales del trabajo vigente.
6. **Archivo/línea:** P3:390–397; RP3:529–534.
7. **Cadena:** aprobar modificación →nueva vigente/faltantes →sin aplicación MS2.
8. **Evidencia reproducible:** orden en 5; aprobar modificación que necesita más stock del disponible; inspeccionar estado y reservas.
9. **Causa raíz:** coordinación limitada a la primera decisión.
10. **Impacto:** estado y alcance material pueden quedar contradictorios.
11. **Conceptos:** máquina de estados, alcance autorizado, cambios de versión.
12. **Orientación:** definir si se pausa trabajo, se conserva alcance anterior o se separa trabajo adicional.
13. **Alternativas:** transición coordinada; subalcance pendiente; bloqueo de activación de modificación.
14. **Pruebas:** modificación con/sin stock, orden 4/5/6 y rechazo de modificación.
15. **Aceptación:** estado y alcance ejecutable reflejan una política aprobada; no se declara material disponible sin respaldo.
16. **Defensa:** ¿qué parte del trabajo puede continuar cuando falta solo una pieza adicional?

**B-09 — Estado remoto inválido permite continuar validaciones**

1. **Identificador:** B-09.
2. **Responsable:** MS3; coordinación con MS2.
3. **Criticidad:** Alta.
4. **Descripción:** estado ausente/inválido se convierte en `None`; varias reglas permiten continuar.
5. **Contexto:** MS3 depende de MS2 para conocer si puede modificar o decidir.
6. **Archivo/línea:** `integracion_ms2.py:141–149`; P3:87–96.
7. **Cadena:** respuesta 200 incompleta →`OrdenVisible(...,None)` →reglas de estado omitidas.
8. **Evidencia reproducible:** sustituir en QA la respuesta MS2 por un 200 con ID/asignación válidos y sin estado; comprobar que no se trata como dependencia inválida.
9. **Causa raíz:** compatibilidad permisiva sobre un dato autoritativo.
10. **Impacto:** persistencia MS3 sin precondición de estado acreditada.
11. **Conceptos:** validación de contratos, fallo cerrado, autoridad.
12. **Orientación:** exigir estado válido para operaciones que lo necesitan.
13. **Alternativas:** DTO estricto por operación; respuesta de capacidad explícita.
14. **Pruebas:** estado ausente, null, texto, booleano y fuera de catálogo.
15. **Aceptación:** respuesta incompatible produce error de dependencia antes de escribir.
16. **Defensa:** ¿cuándo es seguro aceptar un dato desconocido en una operación de negocio?

**B-10 — Investigar compensación ante commit de evidencia incierto**

1. **Identificador:** B-10.
2. **Responsable:** MS4.
3. **Criticidad:** Alta; riesgo potencial, no corrupción reproducida.
4. **Descripción:** toda excepción de commit provoca borrado del objeto.
5. **Contexto:** la base puede confirmar y perderse la respuesta del commit.
6. **Archivo/línea:** `services/ms4_evidencias/services/evidencias.py:246–259`.
7. **Cadena:** subir objeto →commit →excepción →rollback local →borrar objeto.
8. **Evidencia reproducible:** inyectar fallo después de confirmar en base, antes de que el cliente reciba confirmación.
9. **Causa raíz:** excepción equiparada a ausencia de commit confirmado.
10. **Impacto:** posible fila confirmada sin archivo; reintento puede crear otra evidencia.
11. **Conceptos:** resultado incierto, compensación, idempotencia.
12. **Orientación:** verificar resultado durable antes de compensar un commit ambiguo.
13. **Alternativas:** estados de carga y reconciliación; identidad persistente del intento.
14. **Pruebas:** fallo precommit, postcommit, refresh, borrado fallido y respuesta HTTP perdida.
15. **Aceptación:** ningún fallo deja una fila confirmada apuntando a objeto borrado; recuperación documentada.
16. **Defensa:** ¿qué puede y qué no puede deshacer un rollback después de perder la conexión?

**B-11 — Paginación de evidencias sin desempate único**

1. **Identificador:** B-11.
2. **Responsable:** MS4.
3. **Criticidad:** Media.
4. **Descripción:** ordena exclusivamente por fecha.
5. **Contexto:** varias evidencias pueden compartir `creada_en`.
6. **Archivo/línea:** `services/ms4_evidencias/services/evidencias.py:321`.
7. **Cadena:** listado →ORDER BY fecha →LIMIT/OFFSET.
8. **Evidencia reproducible:** preparar fechas iguales y recorrer páginas en distintas ejecuciones/planes.
9. **Causa raíz:** orden parcial.
10. **Impacto:** duplicación u omisión entre páginas, incluso sin cambios de negocio.
11. **Conceptos:** orden total, desempate, paginación.
12. **Orientación:** añadir una clave única como segundo criterio y documentar el orden.
13. **Alternativas:** orden fecha+ID; cursor compuesto si se requiere.
14. **Pruebas:** fechas iguales atravesando frontera de página y filtros de visibilidad.
15. **Aceptación:** dataset estático se recorre sin duplicados ni omisiones; límite concurrente explícito.
16. **Defensa:** ¿por qué una fecha no define necesariamente un orden único?
