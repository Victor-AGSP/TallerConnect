# Revisión de las correcciones de fase 3.5

Los informes de entrada se usaron como hipótesis. El rango verificado es `6d2e0cc..c675873`, no el historial de una sola sesión de recuperación. La relación completa de commits y archivos está en [repositorio-inicial.json](evidencias/repositorio-inicial.json). Los bloques B y C fueron inspeccionados expresamente.

| Bloque/commit | Contraste independiente y conservación | Veredicto |
|---|---|---|
| A — `fd18e2a` | `authStore` separa autenticación de readiness MS2; single-flight por revisión; perfil vinculado a `usuario_id`; interceptor compara generación antes de usar credenciales y al resolver 401 | Causa local corregida; autorización remota pendiente |
| Fixtures — `708030c` | Solo cambia dos archivos de prueba. Perfil `{cliente_id:1,usuario_id:1,telefono:null}` y usuario Cliente `id:'1'` corresponden al contrato MS2. La sesión preestablecida de acceso por rol declara perfil listo; no pretende probar la preparación | Ajuste legítimo de fixtures; no prueba integral por sí solo |
| B — `935f60c` | Diario antes del POST; clave/canónico/estado por usuario y repuesto; reintento exacto conserva identidad. No se equipara 409 a éxito | Mitigación local válida, CODEX-02 parcial |
| C — `1ddad69` | Reserva valida DTO/orden/aplicación; 503 de gateway o prevalidación no acredita hecho. Envío exige los campos de persistencia del contrato. Recuperación consulta hecho MS3 y estado MS2. Creación de versión consulta antes y después de timeout/409 | Causas locales mitigadas; regresiones de recuperación e IDs corregidas en 3.6; CODEX-11 parcial |
| D — `069a3f5` | Barridos validan páginas, deduplican y avanzan por filas recibidas. Total estable no implica snapshot. Selector supera 2000 usuarios y cancelaciones supera 100 | Regresiones confirmadas en integración hook/servicio y terminación; corregidas |
| E — `963fc34` | Comparado con router/esquema MS1 y OpenAPI 3.1.0 del backend congelado. `limite`, `offset`, `solo_no_leidas`, cabeceras y PATCH 204 coinciden | Adaptación contractual válida; recorrido y sesión reforzados en 3.6 |
| F — `3a65d98` | Segundos/fecha GMT, negativos/inválidos, límite de espera y escrituras sin retry están probados. Parser de ID estricto se usa en los endpoints modificados | Espera y transporte se acotan en 3.6; alcance global de IDs no estaba cerrado |
| G — `c79a1d8` | Máximos MS3 publicados: stock/umbrales 1 000 000, observación 500, nombre 120; vehículo exige enteros seguros. Precio sigue manual y D-1 false | Sin regresión observada en los límites modificados; no inventar rango de negocio de vehículo |
| H — `133fce6` | Layouts, pantallas, servicios e interceptores reales; se sustituye transporte. Siete desconexiones de paneles causan siete fallos en copias aisladas | Corrige la brecha de composición concreta; no equivale a cobertura de todos los flujos |
| Cierre — `c675873` | Documentación contrastada con ejecución y código, sin cambio funcional propio | Se corrigen las afirmaciones demasiado amplias en este informe |

## Fixtures y evidencia de las doce pruebas

`scripts/phase36-mutations.py` extrae snapshots con `git archive` bajo `/tmp` y utiliza las dependencias ya instaladas, sin instalar paquetes. [mutaciones-y-fixtures.json](evidencias/mutaciones-y-fixtures.json) contiene los nombres de las doce pruebas afectadas:

| Snapshot | Suites focales | Satisfactorias | Fallidas | Salida |
|---|---:|---:|---:|---:|
| `6d2e0cc` | 2 | 33 | 0 | 0 |
| `fd18e2a` | 2 | 21 | 12 | 1 |
| `708030c` | 2 | 33 | 0 | 0 |

Se conserva el 404 de recurso ajeno y el 503 de dominio/transporte. `verification-phase36` comprueba con store e interceptores reales que un perfil de otro usuario, 404 o 503 **no permite emitir GET /vehiculos**, mantiene la sesión y deja readiness en error. Por tanto, los fixtures verdes no sustituyen ni relajan la validación de identidad. La preparación de perfil no acepta identidad en el cuerpo: la toma del JWT en MS2.

El cambio de offset **3→4** del bloque D está justificado por dos filas iniciales más dos recibidas, aunque una sea repetida. La prueba conserva tres llamadas, deduplicación visible y el offset exacto. El total cambia 4→5→4, por lo que sirve como prueba de desplazamiento sobre un conjunto mutable; no acredita snapshot. `useLoadMore` permite cambios de total y mantiene esa semántica. Los barridos completos de MS1/MS2 optan por rechazar cambios de total.

Las pruebas de cancelación elegidas comprueban efectos: filas tardías no se incorporan después de refresh/cambio de consulta, no se inicia otra página del barrido, no se publica recuperación de otro presupuesto y el pendiente no se conserva en otro recurso. Una aserción `signal: expect.any(AbortSignal)` sola no se contabiliza como prueba de cancelación efectiva.

## Paginación, terminación y memoria

`getOrdersPage` y `getVehiclesPage` conservan `ArrayPage` hasta `useOffsetList`; la API anterior que retorna arrays permanece para sus demás consumidores. Los adaptadores simulados conservan un fallback por tamaño. En el transporte real, una página corta con total pendiente mantiene `hasMore`; el total incompatible es error. Una respuesta tardía de otra generación no añade filas ni inicia otra página con el usuario siguiente.

Los barridos completos tienen 30 s, comprobación de reloj entre páginas, aborto del transporte al vencer, un máximo operacional de 1000 páginas y 100 000 filas. Los acumuladores incrementales tienen tope de 100 000 filas recibidas; alcanzar el tope es error visible de incompletitud. Una página enteramente repetida se rechaza incluso si el offset ya alcanzó el total. Ningún límite devuelve una lista parcial como completa. La constante heredada `MS2_MAX_PAGES=50` sigue disponible para consumidores que elijan explícitamente ese límite; ya no es el máximo predeterminado.

Se probaron los tamaños 0/1/50/51/100/101/2000/2001/4999/5000/5001 y páginas inválidas, cortas, vacías, repetidas, totales cambiantes, refresh y errores intermedios. No se midió heap ni rendimiento en Android. Los límites restringen filas y solicitudes, no bytes arbitrarios dentro de cada DTO. Deduplicar no recupera filas omitidas por cambios concurrentes ni garantiza snapshot.

## Idempotencia, persistencia y resultados distribuidos

El diario guarda únicamente usuario/repuesto/tipo/cantidad/canónico/clave/estado. No guarda JWT, contraseña, precio, observación ni datos de contacto. En Android usa la abstracción SecureStore; en web, localStorage, visible a scripts del mismo origen. Persisten metadatos de actividad de inventario: no se presenta como almacenamiento sin sensibilidad.

Se verificaron: respuesta perdida con un solo efecto simulado, nueva instancia del diario, desmontaje, usuario/recurso distinto, contenido incompatible, logout y nueva sesión del mismo usuario, noventa días pendientes, corrupción local y fallo de persistencia antes del POST. Un registro corrupto se conserva y bloquea el envío. No hay expiración automática de incertidumbres; borrarlas permitiría crear otra clave. El borrado manual de datos o la pérdida del dispositivo destruye esta protección y exige conciliación externa. No hay idempotencia global entre dispositivos ni exclusión transaccional entre pestañas independientes.

Las pruebas locales distinguen reserva aplicada/pending/rejected/uncertain/incompatible; 503 previo no afirma envío y 503 posterior solo se interpreta con el hecho contractual. Un 200 vacío no acredita aplicación. Se recuperan borradores tras respuesta perdida y se rechaza una conciliación con contenido incompatible. Un borrador compatible se ofrece para revisión; no se atribuye autoría de la operación. Otro Administrador autorizado puede recuperar un envío pendiente mediante GET, con su credencial nueva y sin reenviar POST.

Permanecen los bloqueos de identidad global, concurrencia, reserva diferida y conciliación del servidor. D-4 sigue siendo de MS2/MS3/negocio: ninguna corrección consume o libera inventario automáticamente.

## Notificaciones y red

La fuente consultada es `backend/services/ms1_auth/{routers/notificaciones.py,schemas/notificacion.py}` y `backend/docs/openapi/sgtm-gateway-3.1.0.json`, ambos en la copia congelada de backend. Los conteos provienen de cabeceras; no se inventa `actualizadas` tras 204. `tipo` se conserva, `solicitud_id` y contexto nullable se mapean. Categoría/prioridad son decisiones de presentación, no campos atribuidos al contrato. Se mantienen pruebas de más de 100 avisos, filtros, marcado repetido, errores y consulta posterior al marcado.

El recorrido ahora tiene plazo y límites operacionales, evita bandejas/conteos de una sesión reemplazada y no acepta una última página repetida como final satisfactorio. La derivación operativa de respaldo ante contrato deshabilitado/404/501 permanece diferenciada mediante su estado contractual.

Retry conserva máximo predeterminado de dos reintentos, cancelación de la espera, `Retry-After` como mínimo y rechazo de esperas que excedan el límite. POST/PUT/PATCH/DELETE siguen sin retry automático. El plazo incluye ahora transporte y espera; cada reenvío reduce su timeout al tiempo restante. Esto no mide ni controla el tiempo de suspensión del proceso por el sistema operativo. Las fechas probadas son HTTP en GMT; no se acredita una implementación exhaustiva de todos los formatos históricos.

## Calidad de rutas

El control de H pasa 4/4 antes de mutar. Retirar Lifecycle de Admin/Mecánico/Cliente, evidencias de Admin/Cliente, captura de Mecánico o cancelaciones Admin deja una prueba fallida por mutación. No se sustituyen esos componentes por simulaciones. Los homes/login del mapa de H sí son fixtures: no se acredita su composición completa mediante esas cuatro pruebas.

La aserción nueva de `evidence-role-visibility` protege la política vigente: una URL compartida redirige al grupo propio y un 404 de la orden no monta evidencias ni herramientas del personal. La mutación focal sobre la rama denegada de `OrderDetailScreen` la hace fallar: [log](evidencias/mutacion-recurso-ajeno-focal.log). No se restauró la expectativa antigua incompatible de negar toda URL compartida.

Una primera mutación de captura dejó un ternario sin expresión y falló por sintaxis; se corrigió el harness para reemplazar por un fragmento vacío. Solo la ejecución posterior con una aserción fallida cuenta como mutación detectada. La inyección amplia en `mis-ordenes` no era la ruta protegida por la nueva aserción; se conserva el intento, pero se utiliza la mutación focal como evidencia de ese requisito.
