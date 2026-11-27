# Calidad de pruebas, concurrencia y contraejemplos

## Qué se revisó y ejecutó

Se inventariaron los 104 archivos ejecutados y sus 1611 casos; se revisaron los cambios sobre pruebas del rango, las suites nuevas y los límites de sus dobles. El [índice por suite](evidencias/inventario-104-suites.csv) y [nombres/resultados de todos los casos](evidencias/suite-inventory.json) permiten localizar la evidencia. Este inventario no es una medición de cobertura de ramas ni una revisión formal de cada aserción de 1611 casos. No se ejecutó instrumentación de cobertura ni se certifica que todos los requisitos estén cubiertos.

El análisis estático encontró 54 suites con `jest.mock`,30 con router,28 con render de componente y 18 que referencian un adaptador/cliente HTTP; las categorías se solapan y no constituyen una partición. Las otras 26 no coinciden con esas marcas y requieren interpretar sus dependencias; no se deben etiquetar automáticamente como puras.

La suite completa original pasa 104/1611; regresión 67/1143 es un subconjunto. Una suite puede pasar porque su servidor simulado permite el comportamiento que el autor supuso. Ningún caso original acredita una transacción remota autenticada.

## Fortalezas y huecos demostrados

| Familia | Valor real | Qué puede pasar inadvertido |
|---|---|---|
| Esquemas/mappers/validaciones | Rechazan tipos o formatos de fixtures; comprueban transformaciones | Esquema incompleto, supuestos compartidos con fixture, límites no elegidos por el autor |
| Servicio con api Client simulado | Verifica método, path y payload contra expectativas | Interceptores, token, timeout, formato real y efectos de servidor |
| HTTP con adaptador simulado | Ejecuta Axios, serialización, interceptores y normalización | Persistencia, bloqueo/transacciones, permisos y concurrencia reales |
| Router con servicios simulados | Verifica montaje, navegación y estado de vista | Servicio conectado erróneo o reacción real al DTO |
| Componentes con acciones inyectadas | Verifica interacción, confirmaciones, guard local y mensajes | Ruta que no monta componente; action real con firma/mapper incorrecto |
| Modo demo | Distingue vacío/error/demo y evita cifras ficticias en varios escenarios | Persistencia de negocio: las lecturas y escrituras de presupuesto mock usan almacenes distintos |

Ejemplos concretos:

- `auth-client-profile` rechaza con `new Error('503')`; así no ejecuta el interceptor 401. Su nombre de prueba «no cierra sesión si falla» no acredita todos los fallos HTTP.
- `ms2-pagination` verifica formato inválido solo en la primera página y error HTTP en una posterior. No detecta que un **200 con formato inválido posterior** se transforma en éxito parcial. El caso de muchos registros nunca elige exactamente 5000.
- `budget-edit-actions` llama a endpoints con fixtures de error y no valida toda respuesta exitosa de creación/versionado. Su caso 503 asume dos formas elegidas por el autor y omite prevalidación MS2.
- `budget-parts-management` conserva la misma respuesta borrador durante el retry. Falta actualizarla a enviada, que desmonta el estado de recuperación.
- `navigation-deep-links` deja el adapter pendiente. Es una prueba real del árbol/guard, pero no de que la pantalla cargada tenga acciones nuevas.
- El caso de `role-capabilities` cuyo título incluye que «el cliente nunca recibe acciones» solo comprueba que una factory llamada con `canSend:true` tenga `sendVersion`. No verifica la parte del Cliente ni autorización de servidor.
- `services-public-exports` parece una comparación del mismo objeto, pero **no es tautológica**: compara exports del barrel contra módulos distintos y detecta omisiones/reexportaciones incorrectas. No se debe descalificar por su apariencia.
- `budget-demo-empty` aporta estados de vista, no integración de presupuestos. Las expectativas sobre fixtures no son inútiles, pero tampoco garantizan consistencia del servidor.

No se detectaron pruebas deshabilitadas en el rango para obtener el resultado original. Los cuatro casos skipped de `mutation-route.json` se deben al filtro `-t` de la prueba independiente, no a cambios en las pruebas originales.

## Pruebas existentes modificadas

| Suite/utilidad | Evaluación independiente |
|---|---|
| `order-role-access` | Reinterpreta URL compartida usando la misma regla que producción y sustituye detalle propio con texto. Mantiene no montar vista ajena, pero la pantalla final/propiedad deben comprobarse con implementación real |
| `evidence-role-visibility` | Retira «sin lista y sin requests» del caso Cliente→URLAdmin; el sustituto solo afirma grupo y pathname. Era razonable cambiar la expectativa tras AUD-01, insuficiente borrar el requisito de aislamiento sin su equivalente |
| `budget-views-integration` | Cambia negar Mecánico por abrir presupuesto. Con flag false hay que afirmar también ausencia de crear/editar/enviar, no solo navegación |
| `admin-query-states` | Agrega mocks use Segments/use Pathname por BackButton; no debilita aserciones por sí mismo |
| `notifications.service` | Alinea método/path. Sigue sin demostrar respuesta contractual real y fija query role |
| `order-functional` | Contabiliza el POST perfil y acomoda handlers. Los tres fallos del padre se reproducen y el hijo los corrige, sin probar readiness del perfil |
| `orders.service`, `vehicles.service`, `order-contract-compatibility`, `views-services-integration` | Agregan querylimite 100/desde 0 a expectativas. No solucionan huecos de paginación mutante ni esquema posterior |
| `budget-parts-management`, `budget-edit-actions`, `navigation-deep-links` | Casos ampliados dentro de suites nacidas en el rango; conservan las lagunas descritas |
| `role-capabilities` | Correctamente cambia a false con D-1; es necesario conservar esta prueba en candidata Expo |
| `test-utils` | Agrega lectura de segmentos del router; no habilita acceso por sí misma |
| `jest.regression.config.cjs` | Incorpora nuevas suites por selección. Mayor cantidad no prueba cableado, efectos remotos o idempotencia |

Hay redundancia de secuencias en `order-functional` y `views-services-integration`: detectan llamadas extra, pero ambas pueden compartir el mismo supuesto incorrecto. Conviene conservar una prueba de recorrido y expresar otras por resultado/contrato, sin borrar comprobaciones de seguridad para reducir mantenimiento.

## Experimentos independientes

Los fixtures se conservan como `.tsx.txt` dentro de documentación. Solo se ejecutaron al copiarlos a `__tests__` de una extracción temporal; no modifican la selección de Jest de Victor.

| Experimento | Resultado | Interpretación |
|---|---|---|
| Auditoría adversarial |26/26 satisfactorios | Incluye contraejemplos del comportamiento defectuoso y controles positivos; no es aceptación del producto |
| Rutas reales |5/5 satisfactorias | HEAD conecta los cuatro flujos locales positivos elegidos y el rechazo de recurso ajeno simulado |
| `fb43f57`, dos suites focales |3 fallos/20 casos | Reproduce que el commit no estaba verde |
| `3f48c43`, mismas suites |20/20 | Repara esas expectativas, no problemas de store |
| Mutación: retirar panel Lifecycle de ruta Admin |97/97 en cinco suites originales | La regresión elegida no detecta la desconexión |
| Misma mutación + caso independiente de ruta Admin |1 fallo esperado | La nueva prueba discrimina la ruta sin panel de HEAD |

La mutación se limita a una línea en `/tmp/tc-codex-audit/mutant`. No se afirma que las 104 suites completas sobrevivieran: se ejecutaron las cinco documentadas. Los primeros intentos de fixtures independientes tuvieron errores de harness (cleanup asíncrono, acceso opcional a params y comparación de texto exacto); se corrigieron **solo los fixtures temporales** y no forman parte de los 26+5 resultados finales.

## Matriz de operaciones de escritura

Guard UI es prevención de clic repetido en **una instancia**. Clave cliente permite repetir **la misma intención** si se conserva. Idempotencia servidor necesita clave/precondición y persistencia. Consistencia distribuida requiere además hecho y aplicación recuperable entre servicios. Son cuatro propiedades distintas.

| Operación | Protección cliente actual | Garantía documentada/pendiente | Riesgo ambiguo o concurrente |
|---|---|---|---|
| Login /perfil Cliente | Store serializa almacenamiento; perfil no single-flight ni ligado a revisión | Perfil 200/201 y concurrencia única según contrato, BLOCKED real | Carrera con consumidores MS2 y 401 antiguo; el login puede volver a enviarse |
| Crear orden | Ref en componente | Una orden activa por vehículo, segundo intento 409; real BLOCKED | No duplicar activa no equivale a recuperar éxito perdido; reintento puede parecer fallo |
| Asignar/reasignar | Ref por panel, PUT | Mismo valor suele ser convergente; historial/idempotencia real no comprobados | Dos administradores pueden sobrescribir asignación; no hay control optimista cliente |
| Crear presupuesto | Bloqueo del editor | Unicidad/409 documentado parcialmente, sin clave cliente | Respuesta perdida requiere consultar antes de repetir |
| Crear versión/modificación | Ref de panel | POST sin clave o precondición en contrato cliente | Dos versiones en simulación tras respuesta perdida; entre dispositivos guard no existe |
| Reemplazar ítems | Bloqueo del editor, PUT lista completa | Congelación de enviada 409; reemplazo sobre borrador | Última escritura puede pisar cambios de otro editor; idempotencia no evita lost-update |
| Enviar versión | Ref+confirmación | POST deja de ser borrador, repetición puede 409 | Timeout no se reconcilia;503 anterior/posterior confundidos |
| Aplicar envío en MS2 | Ref; pending volátil | Endpoint idempotente documentado | Pierde recuperación al remontar; falta evidencia de hecho aplicado real |
| Aprobar/rechazar presupuesto | Ref+confirmación, decisión pendiente con ID | Decisión persistida y retry `/aplicacion`; real BLOCKED | Refresh/cierre pierde estado local; se debe recuperar hecho y aplicación, no decidir otra vez |
| Movimientos/ajustes | Ref y clave en memoria | Misma clave devuelve original/repetido | Nueva clave tras desmontar/reseleccionar permite duplicación; simultaneidad entre Admin depende de MS3 |
| Reserva por orden | Ref+confirmación | Contrato coordina persistencia y transición | Gateway 503 no acredita reserva; atomicidad de stock entre órdenes no probada |
| Cambiar estado 5→6 | Ref+confirmación, PATCH | Transición e historial atómicos localmente en MS2 | Si éxito se pierde, siguiente PATCH puede 409; frontend no relee tras error |
| Solicitar cancelación | Ref+motivo | Mismo motivo reutiliza pendiente según contrato | Cambiar motivo o carrera con aprobación requiere MS2/MS3 autoritativos |
| Confirmar cancelación | Ref+confirmación | Transacción local MS2; idempotencia repetida no declarada | Éxito seguido de fallo al recargar puede presentarse como fallo de confirmación |
| Entrega/devolución vehículo | Ref+confirmación | Repetición conserva registros según contrato | No garantiza por sí sola consumo/liberación MS3 |
| Alta/edición vehículo | Ref; PATCH campos cambiados | Patente única 409, propiedad/roles por MS2 | Alta con respuesta perdida debe reconciliar; ediciones concurrentes sin precondición |
| Repuestos/proveedores CRUD | Guard por formulario/pantalla | DELETE tiene restricciones de uso; PATCH contractual | POST sin clave; éxito ambiguo/creación repetida; conflictos de edición |
| Umbral general | Guard, PUT | Reemplazo por valor, auditoría MS3 | Concurrencia puede sobrescribir un ajuste; falta máximo local 1 M |
| Marcar leído/todos | Sin garantía global añadida | Debe ser convergente por hecho leído; respuesta sin esquema | Se desconocen cuerpo 200 y contratos reales; fallback solo memoria |
| Evidencias subir/eliminar | Panel/ref y timeout extendido, no retry automático POST | Operaciones MS4; sin garantía global de carga deduplicada verificada | Respuesta de carga perdida puede duplicar si se repite; propiedad y carga/reasignación remotas BLOCKED |

## Escenarios transversales

| Escenario solicitado | Resultado de auditoría |
|---|---|
| Doble clic simultáneo | Guards síncronos funcionan en las pruebas de componentes elegidas; no garantizan entre instancias/dispositivos |
| Solicitudes concurrentes | Perfil se publica antes de readiness; cancelación/aprobación y stock concurrentes requieren autoridad servidor |
| Pérdida de conexión/timeout después de éxito/respuesta perdida | Movimientos y versiones reproducidos; las escrituras no se reintentan automáticamente, pero el usuario sí puede repetirlas |
| F5/cierre app/desmontaje/navegación | Se pierde clave y pending de envío; sin reconciliación durable. Guard desmontado no protege nueva instancia |
| Reintento desde otro dispositivo | No comparte refs; garantías de servidor y recuperación por hecho BLOCKED |
| Sesión expirada/cambio de usuario |401 vigente cierra;403 conserva.401 de request previo puede borrar sesión nueva, confirmado |
|409 | No significa necesariamente “no se guardó”: puede corresponder a reintento de un éxito o a carrera. Hace falta releer el recurso y conservar causa |
|503 | Distinguir gateway sin hecho, prevalidación MS2 y coordinación posterior; hay dos clasificaciones incorrectas reproducidas |
| Fallo parcial entre servicios | Retry específico cubre algunos casos durante el montaje; no acredita reconciliación al cerrar app ni stock consistente |

## Paginación y rendimiento

| N estático | GET esperados/observados por listado | Resultado independiente |
|---:|---:|---|
|0|1|Vacío correcto|
|1|1|Correcto|
|50|1|Correcto|
|51|1|Correcto: solicita 100, no 50|
|100|2|Página llena más vacía|
|1000|11|Diez llenas más vacía|
|5000|50|Error de frontera; falta comprobar página vacía|
|5001|50|Error explícito; no se consulta registro 5001|

En el dashboard Admin el fallback de avisos vuelve a cargar órdenes: con 1000 registros son 22 GET de órdenes, además de vehículos/presupuestos/repuestos. `VehicleDetailScreen` carga todas las órdenes visibles para filtrar vehículo; existe historial por vehículo, pero hay que comprobar que su DTO satisfaga la vista antes de sustituirlo.

No se midieron latencias reales con dataset ni heap en Android. La estimación anterior de 300 B por DTO y 1–2 MB no es una medición. Tampoco 50 páginas garantizan 15 s: son solicitudes secuenciales, cada GET tiene timeout 15 s y hasta dos retries más 1 s/2 s. Un recorrido que obtiene éxito al tercer intento de cada página puede aproximarse a 50×48 s≈40 min, sin un plazo global. Es una cota de cálculo, no latencia observada.

`useDataQuery` descarta respuestas obsoletas al cambiar query o desmontar, pero no aborta el transporte ni el barrido de páginas: `getAllMs2Pages` no recibe signal. El frontend puede cancelar GET/avance, evitar cargas duplicadas, validar todas las páginas y deduplicar. No puede garantizar snapshot consistente, orden estable o filtros inexistentes. `useLoadMore` de MS3 deduplica pero calcula siguiente offset por elementos mostrados: con cambios concurrentes también necesita cuidado; no se certificó completitud de MS3 bajo mutación.
