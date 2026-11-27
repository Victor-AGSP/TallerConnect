# Hallazgos independientes CODEX-01 a CODEX-18

Los estados describen la evidencia, no la corrección del producto. Ninguna corrección fue implementada. CONFIRMADO puede corresponder a código o a una simulación explícita; no significa una explotación o corrupción del backend real. Los bloqueos no se convierten en PASS por tener mocks satisfactorios.

| ID | Criticidad | Evidencia | Título |
|---|---|---|---|
| CODEX-01 | CRÍTICA | BLOQUEADO | Consumo, liberación y reversión de inventario sin responsable demostrado |
| CODEX-02 | ALTA | CONFIRMADO | La clave pendiente de inventario se descarta y permite repetir efectos |
| CODEX-03 | ALTA | CONFIRMADO | La sesión se publica antes del perfil y no recupera su inicialización |
| CODEX-04 | ALTA | CONFIRMADO | Un 401 de una solicitud anterior cierra una sesión posterior válida |
| CODEX-05 | ALTA | CONFIRMADO | Una página MS2 inválida se convierte en listado parcial exitoso |
| CODEX-06 | MEDIA | CONFIRMADO | La paginación offset duplica y omite registros con cambios concurrentes |
| CODEX-07 | MEDIA | CONFIRMADO | Exactamente 5000 registros supera un límite anunciado de 5000 |
| CODEX-08 | ALTA | CONFIRMADO | La UI afirma reserva/aplicación sin evidencia suficiente |
| CODEX-09 | ALTA | CONFIRMADO | Un 503 anterior al envío se anuncia como presupuesto enviado |
| CODEX-10 | ALTA | CONFIRMADO | Actualizar o recargar elimina la recuperación de un envío pendiente |
| CODEX-11 | ALTA | CONFIRMADO | Reintentos de creación de versión pueden crear dos versiones |
| CODEX-12 | MEDIA | CONFIRMADO | Cancelaciones pendientes limitadas silenciosamente a la primera página |
| CODEX-13 | MEDIA | CONFIRMADO | El selector omite mecánicos posteriores a los primeros 2000 usuarios |
| CODEX-14 | MEDIA | CONFIRMADO | La regresión de componentes no detecta la desconexión de una ruta |
| CODEX-15 | MEDIA | CONFIRMADO | El retry HTTP ignora Retry-After del gateway |
| CODEX-16 | MEDIA | CONFIRMADO | Dependencias con dos advisories y 22 entradas moderadas sin resolver |
| CODEX-17 | MEDIA | CONFIRMADO | La conversión de ID int64 cambia silenciosamente el recurso solicitado |
| CODEX-18 | INFORMATIVA / BLOQUEO QA | BLOQUEADO | Disponibilidad de integración degradada durante el sondeo público |

## CODEX-01 — Consumo, liberación y reversión de inventario sin responsable demostrado

- **Criticidad:** CRÍTICA
- **Estado:** BLOCKED; pendiente de evidencia externa
- **Clasificación de evidencia:** BLOQUEADO
- **Archivo y línea:** src/services/order-lifecycle.service.ts:154; src/services/inventory.service.ts:256
- **Commit de origen:** de722a7 expone finalización/entrega; el problema de dominio no puede atribuirse solo a ese commit
- **Causa raíz:** El frontend ofrece cierre de orden, pero el contrato no acredita el automatismo entre cierre MS2 y movimientos MS3.
- **Comportamiento esperado:** Toda pieza usada afecta P y su reserva una sola vez; el cierre concilia remanentes y deja movimientos trazables.
- **Comportamiento observado:** No hay llamadas cliente a consumos/liberación; no hay evidencia del backend que confirme o descarte que lo haga internamente.
- **Procedimiento de reproducción:** Buscar consumos/liberacion en src; cotejar operaciones del JSON OpenAPI y la matriz de 04. La comprobación completa requiere QA y trazas P/R/A.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Posible stock físico incorrecto o reservas huérfanas. Es un riesgo crítico, no corrupción remota demostrada.
- **Propuesta de corrección:** Resolver las preguntas de 04 con MS2/MS3/MS4; definir autoridad, claves y reconciliación antes de proponer escrituras adicionales.
- **Pruebas necesarias:** Dos órdenes/última pieza; consumo parcial, cierre, modificación, cancelación y reversión; interrupciones y repetición.
- **Dependencias externas:** MS2, MS3 y MS4; entorno/dataset/cuentas QA.
- **Nivel de confianza:** Alta sobre la falta de evidencia; indeterminada sobre el automatismo real.

## CODEX-02 — La clave pendiente de inventario se descarta y permite repetir efectos

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/components/inventory/PartManagement.tsx:339,348,369,386
- **Commit de origen:** faf4a91
- **Causa raíz:** La identidad de la operación vive en useRef y se anula al seleccionar tipo o editar cantidad, incluso sin cambio semántico.
- **Comportamiento esperado:** Una misma intención ambigua conserva una clave hasta reconciliarse, aunque se remonte o recargue.
- **Comportamiento observado:** Servidor local simulado con Map por clave aplica +2, pierde respuesta y aplica otro +2 después del remontaje. Elegir otra vez Ingreso también cambia la clave.
- **Procedimiento de reproducción:** Ejecutar casos “lost response then remount” y “already selected type” del fixture codex-adversarial. Pasa de P=10 a 12 y 14 con dos claves distintas.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Duplicación de ingresos/ajustes pese a un servidor que respeta la idempotencia por clave. La idempotencia de servidor no puede reconocer dos claves como la misma intención.
- **Propuesta de corrección:** Persistir un intento pendiente por usuario/operación/payload; reconciliar respuesta ambigua; no invalidar clave al elegir el mismo tipo. Diseñar cambio de intención explícito.
- **Pruebas necesarias:** Misma pantalla, desmontaje, F5, reinicio, sesión expirada, cambio de cantidad equivalente y mismo tipo, éxito seguido de fallo de refresh.
- **Dependencias externas:** Confirmar alcance/retención de clave y eventual consulta por clave con MS3.
- **Nivel de confianza:** Alta; duplicación local reproducida. Estado real remoto no observado.

## CODEX-03 — La sesión se publica antes del perfil y no recupera su inicialización

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/stores/authStore.ts:89,185,191,210; src/app/(auth)/login.tsx:81
- **Commit de origen:** fb43f57; 3f48c43 no cambia implementación
- **Causa raíz:** authenticate termina y pone isAuthenticated=true/isLoading=false antes del await de MS2. No existe estado de perfil pendiente ni reintento en hydrateSession.
- **Comportamiento esperado:** La autenticación y la preparación de MS2 tienen estados separados; los consumidores dependientes esperan/reintentan perfil, las funciones independientes siguen accesibles.
- **Comportamiento observado:** Mientras ensureProfile está pendiente, la sesión ya es utilizable y loading es false, aunque login no resuelve. En flujo normal la navegación del formulario espera hasta el timeout; una ruta abierta directamente puede consultar MS2 antes del perfil.
- **Procedimiento de reproducción:** Casos “authentication is published” y “failed profile is not retried”. Mantener la promesa del perfil pendiente y observar store; rechazarla y rehidratar: una sola llamada.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Carrera perfil/vehículos, navegación de login retenida hasta 15 s con botón ya habilitado, fallos persistentes de MS2 hasta un nuevo login. No implica indisponibilidad total de la sesión en todos los recorridos.
- **Propuesta de corrección:** Separar autenticación del estado del perfil por usuario; inicialización single-flight recuperable antes de consumidores MS2, con retry explícito/al rehidratar y cancelación por generación.
- **Pruebas necesarias:** Perfil lento, existente 200, nuevo 201, 503, logout, navegación directa mientras inicializa y restauración posterior.
- **Dependencias externas:** MS2 garantiza por contrato idempotencia del perfil; verificación real pendiente.
- **Nivel de confianza:** Alta sobre store/race local; disponibilidad de funcionalidades concretas se debe medir por ruta.

## CODEX-04 — Un 401 de una solicitud anterior cierra una sesión posterior válida

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/api/interceptors.ts:304; src/stores/authStore.ts:191
- **Commit de origen:** Manejo global anterior: 5a8b4c6/93b9057; fb43f57 agrega el nuevo request que lo expone
- **Causa raíz:** El interceptor no compara la identidad/generación/token de la solicitud fallida con la sesión vigente. El revision de authStore no protege el interceptor.
- **Comportamiento esperado:** Una respuesta de la sesión A no invalida la sesión B.
- **Comportamiento observado:** Perfil con token sintético A queda pendiente; logout y login/set Auth Admin B; al resolver el perfil A con 401 se borra B.
- **Procedimiento de reproducción:** Caso “401 from an older profile request logs out a newer valid session”; usa Axios/interceptores reales y almacenamiento en memoria.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Cierre indebido de sesión, pérdida de trabajo y carrera entre dispositivos/pestañas o reautenticaciones locales. No se demostró escalamiento de privilegios.
- **Propuesta de corrección:** Correlacionar requests con generación de sesión y aplicar logout solo si sigue vigente; cancelar solicitudes anteriores donde proceda.
- **Pruebas necesarias:** 401 de sesión vigente sí cierra; 403 no cierra; 401 antiguo no cierra; logout concurrente y renovación.
- **Dependencias externas:** No requiere cambio contractual para el control de generación local.
- **Nivel de confianza:** Alta, reproducido.

## CODEX-05 — Una página MS2 inválida se convierte en listado parcial exitoso

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/api/pagination.ts:37
- **Commit de origen:** 71b75b5
- **Causa raíz:** Para page>0, un cuerpo no array retorna items en vez de propagar error. El comentario afirma que llegará al mapper, pero no es cierto para páginas posteriores.
- **Comportamiento esperado:** Cualquier página inválida invalida la operación o se informa explícitamente la incompletitud.
- **Comportamiento observado:** Primera página de 100 y segunda {items:[],error:...} produce resolución exitosa con 100 registros.
- **Procedimiento de reproducción:** Caso “silently accepts a malformed second page”. Comparar con la prueba original que solo invalida la primera página.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Listados, búsquedas y métricas incompletos presentados como completos.
- **Propuesta de corrección:** Rechazar todas las páginas de formato inválido; validar antes de acumular; no devolver éxito parcial implícito.
- **Pruebas necesarias:** Formato inválido en primera, intermedia y última página; 200 null, objeto, string y array con elemento inválido.
- **Dependencias externas:** Ninguna para corregir cliente; respuestas reales pendientes.
- **Nivel de confianza:** Alta, reproducido.

## CODEX-06 — La paginación offset duplica y omite registros con cambios concurrentes

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/api/pagination.ts:32,39
- **Commit de origen:** 71b75b5; limitación del contrato de MS2
- **Causa raíz:** El acumulado concatena páginas por offset sin deduplicación ni un snapshot/orden estable declarado.
- **Comportamiento esperado:** Evitar duplicados visibles y expresar límites de completitud; garantía de snapshot cuando se requieran cifras exactas.
- **Comportamiento observado:** Insertar al comienzo tras página 1 duplica id=100; eliminar primero omite id=101 que sigue existiendo.
- **Procedimiento de reproducción:** Casos de inserción y eliminación en codex-adversarial; dataset inicial de 150 y páginas de 100.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Resultados y contadores incorrectos. Deduplicar no recupera IDs omitidos ni garantiza ver los recién insertados.
- **Propuesta de corrección:** Deduplicar por ID y mantener avance por filas recibidas; acordar con MS2 orden estable y semántica de snapshot/cursor si se exige completitud concurrente. No asumir campos nuevos ya disponibles.
- **Pruebas necesarias:** Los ocho tamaños solicitados y mutaciones entre páginas; filas repetidas dentro de una página, filtros y actualizaciones simultáneas.
- **Dependencias externas:** MS2 para garantía de orden/completitud; mitigación visual local posible.
- **Nivel de confianza:** Alta para los contraejemplos; comportamiento concurrente real remoto no observado.

## CODEX-07 — Exactamente 5000 registros supera un límite anunciado de 5000

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/api/pagination.ts:13,32,43
- **Commit de origen:** 71b75b5
- **Causa raíz:** El loop admite 50 páginas completas pero no hace la consulta vacía de comprobación; lanza error cuando la página 50 tiene 100 filas.
- **Comportamiento esperado:** Distinguir N=5000 de N>5000 o documentar un umbral real coherente.
- **Comportamiento observado:** N=5000 falla igual que N=5001; el mensaje dice “supera los 5000”.
- **Procedimiento de reproducción:** Casos static dataset N=5000 y N=5001; ambos hacen 50 GET y rechazan ListTooLargeError.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Cualquier listado en el límite queda inutilizable; no es truncamiento silencioso.
- **Propuesta de corrección:** Definir límite de producto y detectar correctamente la frontera, o eliminarlo con una estrategia acordada. Evitar presentar un límite arbitrario como contractual.
- **Pruebas necesarias:** 4999,5000,5001 y series exactas de 100.
- **Dependencias externas:** Acordar volumen aceptable con producto/MS2; arreglo de frontera es local.
- **Nivel de confianza:** Alta, reproducido.

## CODEX-08 — La UI afirma reserva/aplicación sin evidencia suficiente

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/order-lifecycle.service.ts:251,254; src/components/orders/OrderLifecyclePanel.tsx:245
- **Commit de origen:** de722a7
- **Causa raíz:** Se interpreta cualquier 503 como persistencia, ausencia de flag como true, y el panel ignora el resultado applied.
- **Comportamiento esperado:** Solo afirmar persistencia/aplicación con un hecho validado; distinguir saturación gateway, coordinación y respuestas inválidas.
- **Comportamiento observado:** 503 con error.codigo=GATEWAY_SATURADA dice “La reserva quedó registrada”; 200 {} retorna applied:true; applied:false produce aviso de transición exitosa.
- **Procedimiento de reproducción:** Tres casos de reserva en codex-adversarial: Gateway 503, empty 200 y panel applied=false.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** El operador puede creer reservado/reparando algo que no ocurrió, o reintentar basándose en un estado falso.
- **Propuesta de corrección:** Validar esquema de éxito; clasificar el 503 por hecho/código y reconciliar estado; el panel debe respetar applied o un resultado tipado.
- **Pruebas necesarias:** 503 gateway, 503 coordinación, timeout tras commit, 200 inválido, applied:false, reserva ya aplicada y refresh fallido.
- **Dependencias externas:** Confirmar respuesta persistida de MS3 y reconciliación en MS2.
- **Nivel de confianza:** Alta sobre mensajes/lógica; applied:false no es un 200 válido del esquema actual y sirve como prueba de robustez.

## CODEX-09 — Un 503 anterior al envío se anuncia como presupuesto enviado

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/components/budgets/budget-edit-actions.ts:23,57
- **Commit de origen:** 171eb61
- **Causa raíz:** La heurística usa status 503 y ausencia de propiedad error, sin exigir presupuesto_id, reintento ni hecho persistido.
- **Comportamiento esperado:** Distinguir error de validación previa en MS2 de envío ya persistido pendiente de aplicación.
- **Comportamiento observado:** 503 {detail:"MS2 no disponible para validar la orden"} se transforma en SendApplicationPendingError y el mensaje afirma envío guardado.
- **Procedimiento de reproducción:** Caso “pre-send MS3 503”; cotejar descripción 503 de /envio que contempla validación previa y coordinación.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Mensajes incorrectos; botón de aplicación para un envío que puede no existir.
- **Propuesta de corrección:** Validar el DTO de coordinación, comprobar IDs y estado o consultar hecho antes de afirmar enviado; conservar error original si no hay evidencia.
- **Pruebas necesarias:** 503 con DTO completo, detail solo, gateway error, cuerpo inesperado y request perdido.
- **Dependencias externas:** MS3 debe aclarar ambigüedad del 503/prevalidación y lectura del hecho.
- **Nivel de confianza:** Alta en transformación reproducida; existencia efectiva del envío en ese escenario remoto bloqueada.

## CODEX-10 — Actualizar o recargar elimina la recuperación de un envío pendiente

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/components/budgets/BudgetManagementPanel.tsx:72,233; src/components/orders/OrderBudgetView.tsx:257
- **Commit de origen:** 171eb61; AUD-17 ya reconocido
- **Causa raíz:** sendPending es estado local y el key de panel cambia cuando la versión pasa de borrador a enviada; no se consulta un hecho persistido al abrir.
- **Comportamiento esperado:** Recuperar coordinación pendiente después de refresh, navegación y reinicio.
- **Comportamiento observado:** Tras 503 aparece retry; la actualización que devuelve versión enviada remonta el panel y desaparece el botón sin ejecutar aplicación.
- **Procedimiento de reproducción:** Caso “pending send recovery disappears”; refresh con versión enviada. La suite original solo prueba retry durante la misma instancia.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Orden puede quedarse esperando diagnóstico aunque el presupuesto ya esté enviado; recuperación depende de otra vía externa.
- **Propuesta de corrección:** Reconstruir pendiente desde estado autoritativo/endpoint de aplicación idempotente compatible con permisos. Persistencia local sola no garantiza recuperación entre dispositivos.
- **Pruebas necesarias:** Refresh, F5, cierre app, otro dispositivo, aplicación ya completada, sesión renovada y errores de lectura.
- **Dependencias externas:** Validar acceso Admin a GET envio-inicial o respuesta adecuada de retry con MS3/MS2.
- **Nivel de confianza:** Alta, reproducido localmente.

## CODEX-11 — Reintentos de creación de versión pueden crear dos versiones

- **Criticidad:** ALTA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/components/budgets/budget-edit-actions.ts:50; src/components/budgets/BudgetManagementPanel.tsx:174; src/services/budgets.service.ts:770
- **Commit de origen:** 06e76ac conecta una escritura preexistente no idempotente
- **Causa raíz:** El bloqueo inFlight solo dura una petición/montaje; POST versiones no incluye clave ni precondición y no se reconcilia tras fallo ambiguo.
- **Comportamiento esperado:** Reintentar una misma intención no crea una nueva versión sin advertir al usuario.
- **Comportamiento observado:** Servidor simulado persiste antes de perder respuesta: dos pulsaciones secuenciales producen dos POST/commits; no hay GET de reconciliación.
- **Procedimiento de reproducción:** Caso “two user retries create two versions”. El adaptador cuenta commits y rechaza con timeout; la app permite el segundo intento.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Versiones duplicadas o número inesperado; no se afirma que el backend real permita cada duplicado bajo todas sus reglas.
- **Propuesta de corrección:** Acordar idempotencia/precondición con MS3. Mientras tanto leer estado tras resultado ambiguo y distinguir “consultar resultado” de “crear otra versión”.
- **Pruebas necesarias:** Doble clic concurrente, timeout después de commit, navegación, reintento en otro dispositivo, 409 y 503.
- **Dependencias externas:** MS3 para garantía fuerte, alcance de claves y reglas de versiones simultáneas.
- **Nivel de confianza:** Alta sobre dos intentos cliente y simulación; garantía remota BLOCKED.

## CODEX-12 — Cancelaciones pendientes limitadas silenciosamente a la primera página

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/order-lifecycle.service.ts:204; src/components/orders/Order Admin Tools.tsx:42
- **Commit de origen:** de722a7
- **Causa raíz:** getPendingCancellations pide limite 100/desde 0 una vez; la pantalla no ofrece paginación.
- **Comportamiento esperado:** Todas las solicitudes accesibles o una indicación/control de páginas.
- **Comportamiento observado:** Dataset simulado de 101 devuelve solo las primeras 100; la solicitud 101 nunca se consulta.
- **Procedimiento de reproducción:** Caso “pending cancellations silently hide record 101”.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Solicitudes pueden no revisarse ni confirmarse aunque el panel parezca completo.
- **Propuesta de corrección:** Recorrer paginación existente o agregar carga incremental con un final explícito; no hacen falta filtros nuevos para este arreglo.
- **Pruebas necesarias:** 0,1,100,101, errores intermedios y solicitudes que cambian durante el recorrido.
- **Dependencias externas:** Ninguna para usar limite/desde; orden estable lo debe definir MS2.
- **Nivel de confianza:** Alta, reproducido.

## CODEX-13 — El selector omite mecánicos posteriores a los primeros 2000 usuarios

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/order-lifecycle.service.ts:86,266,280
- **Commit de origen:** de722a7
- **Causa raíz:** Tope 20 páginas de usuarios devuelve resultados parciales como completos; se filtran mecánicos después de descargar cada página.
- **Comportamiento esperado:** No declarar agotamiento al llegar a un tope defensivo sin comprobar la última página.
- **Comportamiento observado:** Dataset de 2001 usuarios, el último único mecánico: resultado vacío tras 20 requests.
- **Procedimiento de reproducción:** Caso “mechanics beyond the first 2000 users”.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Un mecánico válido no puede asignarse desde la interfaz; mensaje de lista vacía engañoso.
- **Propuesta de corrección:** No truncar silenciosamente; recorrer hasta final o informar límite, manteniendo parámetros existentes.
- **Pruebas necesarias:** 1999,2000,2001; usuarios sin roles/inactivos; error en página posterior.
- **Dependencias externas:** MS1 para orden estable y eventual filtro de rol; no asumir filtro inexistente.
- **Nivel de confianza:** Alta, reproducido.

## CODEX-14 — La regresión de componentes no detecta la desconexión de una ruta

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/app/(admin)/ordenes/[id].tsx:32; __tests__/order-lifecycle-panel.test.tsx:43; __tests__/navigation-deep-links.test.tsx:27
- **Commit de origen:** de722a7/c1cad5d; AUD-21 pendiente
- **Causa raíz:** Componentes prueban acciones inyectadas; deep links mantienen pantallas cargando y no afirman sus acciones finales.
- **Comportamiento esperado:** Una regresión que elimina el panel de una ruta debe fallar.
- **Comportamiento observado:** Retirar solo OrderLifecyclePanel de la ruta Admin deja 97 casos de 5 suites en verde; prueba nueva de ruta falla.
- **Procedimiento de reproducción:** Ver mutation-existing.json y mutation-route.json. La mutación solo existe en /tmp/tc-codex-audit/mutant.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** La suite permite publicar una pantalla sin la funcionalidad que sus pruebas unitarias certifican.
- **Propuesta de corrección:** Agregar pruebas de rutas con layouts, servicios/interceptores reales y adaptador HTTP, esperando carga y acción visible. Sustituir aserciones debilitadas por controles de alcance.
- **Pruebas necesarias:** Cinco rutas ejecutadas en fixture; extender a operación→refresh→navegación y todos los roles.
- **Dependencias externas:** Ninguna para cobertura local; autorización real necesita QA.
- **Nivel de confianza:** Alta; no se extrapola a que las 104 suites completas sobrevivan a la mutación.

## CODEX-15 — El retry HTTP ignora Retry-After del gateway

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/api/retry.ts:136,142
- **Commit de origen:** 56bc8c4, anterior al rango
- **Causa raíz:** Se usa exclusivamente el backoff local; nunca se consulta error.response.headers.
- **Comportamiento esperado:** El GET recuperable debe respetar espera Retry-After contractual, con límite razonable y cancelación.
- **Comportamiento observado:** 503 con retry-after 60 reintenta con 1 ms en cliente configurado para esa demora. En configuración normal serían 1 s/2 s aunque el servidor pida más.
- **Procedimiento de reproducción:** Caso “Retry-After 60 seconds” del fixture. El OpenAPI pide como máximo 2 GET y respetar la espera.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Amplifica saturación y viola política de integración. No introduce repetición automática de POST: esos métodos están excluidos correctamente.
- **Propuesta de corrección:** Leer y validar Retry-After, combinar con backoff y presupuesto máximo; permitir cancelación por navegación/sesión.
- **Pruebas necesarias:** Cabecera segundos/fecha/inválida, 429/503, máximo 2, cancelar durante espera y métodos de escritura sin retry.
- **Dependencias externas:** Confirmar con gateway si admite solo segundos como publica actualmente.
- **Nivel de confianza:** Alta, reproducido.

## CODEX-16 — Dependencias con dos advisories y 22 entradas moderadas sin resolver

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** package.json:15,48; package-lock.json (paths en vulnerabilidades-22.csv)
- **Commit de origen:** Anterior al rango; 3704c78 conserva las versiones; rama Expo tampoco resuelve
- **Causa raíz:** glob/minimatch vulnerables se propagan por las cadenas de herramientas Expo/Jest. Contar paquetes afectados como si fueran vulnerabilidades raíz confunde el riesgo.
- **Comportamiento esperado:** Trazabilidad por advisory, versión/cadena, superficie y solución compatible antes de release.
- **Comportamiento observado:** npm audit online devuelve 22 moderadas en ambas ramas; advisories raíz CVE-2026-118773 y CVE-2026-118764.
- **Procedimiento de reproducción:** npm audit --json; contrastar versión instalada con rango y cadena, y los advisories enlazados en 06. No se ejecutó un exploit sobre la app.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Riesgo de consumo de CPU/I/O/memoria en herramientas Node si un actor controla patrones/árboles bajo las condiciones del advisory. Alcance desde web/Android no demostrado.
- **Propuesta de corrección:** Evaluar fixes upstream/actualizaciones compatibles. No aplicar downgrade de Expo 52/Jest 29 que npm sugiere ni overrides mayores sin pruebas.
- **Pruebas necesarias:** Instalación limpia, árbol antes/después, build/export, suites y revisión de patrón/control de entrada.
- **Dependencias externas:** Mantenedores Expo/Jest/glob/minimatch; política de aceptación de riesgo de build/CI.
- **Nivel de confianza:** Alta sobre presencia/rangos; exposición de explotación concreta PROBABLE/condicional.

## CODEX-17 — La conversión de ID int64 cambia silenciosamente el recurso solicitado

- **Criticidad:** MEDIA
- **Estado:** ABIERTO; sin corrección
- **Clasificación de evidencia:** CONFIRMADO
- **Archivo y línea:** src/services/inventory.service.ts:18,203; src/services/order-lifecycle.service.ts:93
- **Commit de origen:** 06e76ac/faf4a91/de722a7 incorporan parsers sin safe-integer
- **Causa raíz:** Una regex decimal positiva se considera suficiente y luego Number pierde precisión por encima de 2^53.
- **Comportamiento esperado:** Rechazar IDs fuera de precisión soportada o conservar una representación exacta compatible con el contrato.
- **Comportamiento observado:** get Stock("9007199254740993") envía /inventario/stock/9007199254740992.
- **Procedimiento de reproducción:** Caso “int64 identifier above JS precision”.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** Consulta/acción potencial sobre otro recurso para IDs grandes. No demuestra acceso no autorizado: el servidor debe aplicar permisos igualmente.
- **Propuesta de corrección:** Number.is Safe Integer antes de convertir; acordar strings exactos si el backend realmente usa int64 grandes. No convertir identificadores inválidos a uno diferente.
- **Pruebas necesarias:** MAX_SAFE_INTEGER, +1,+2, ceros/límites, valores no finitos y IDs ajenos.
- **Dependencias externas:** MS2/MS3 para rango real; rechazo local seguro no exige cambio de servidor.
- **Nivel de confianza:** Alta sobre conversión; presencia de IDs de ese tamaño en datos reales no observada.

## CODEX-18 — Disponibilidad de integración degradada durante el sondeo público

- **Criticidad:** INFORMATIVA / BLOQUEO QA
- **Estado:** BLOCKED; pendiente de evidencia externa
- **Clasificación de evidencia:** BLOQUEADO
- **Archivo y línea:** evidencias/health.headers:1; evidencias/health.json:1
- **Commit de origen:** Estado externo, no atribuible a un commit frontend
- **Causa raíz:** Causa desconocida; health informa timeout de MS1/MS4 mientras MS2/MS3 responden.
- **Comportamiento esperado:** Antes de ejecutar integración autenticada, servicios necesarios disponibles y entorno identificado como QA.
- **Comportamiento observado:** GET health/servicios devolvió 503 con status degradado y gateway ok; request-id 7538882 a 60496 fc 5 e 16 c 8 b 65 d 6 ec 324 f.
- **Procedimiento de reproducción:** Revisar respuesta conservada, fechada 27-11-2026 14:26:02 GMT. Repetir GET antes del futuro QA, sin atribuir una caída permanente a una observación.
- **Evidencia:** Fixtures y JSON/logs en evidencias/. Los contraejemplos y la mutación se ejecutaron exclusivamente en copias aisladas; ver 09-evidencias-validacion.md.
- **Impacto:** No permite validar ahora auth/MS4 de extremo a extremo. No es un defecto confirmado del frontend.
- **Propuesta de corrección:** Coordinar salud y acceso de QA; registrar ventana y request IDs.
- **Pruebas necesarias:** Health estable y flujos autorizados MS1/MS4 con cuentas de prueba.
- **Dependencias externas:** Responsables gateway/MS1/MS4 y cuentas QA.
- **Nivel de confianza:** Alta sobre el sondeo puntual; causa/duración desconocidas.

## Riesgos sin defecto confirmado adicional

Almacenamiento web en localStorage: un XSS o script del mismo origen podría leer el token, pero no se encontró ni explotó un XSS en esta fase. Alterar el rol local permite cambiar presentación, no demuestra que el servidor autorice acciones. Falta validar propiedad de órdenes/vehículos y asignación con dos cuentas reales; permanece BLOCKED. La reserva/consumo concurrente en base de datos, la idempotencia entre dispositivos y la reversión remota no se pueden certificar con este repositorio frontend.
