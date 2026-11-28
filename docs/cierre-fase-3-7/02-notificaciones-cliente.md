# Bloque A — Bandeja personal del Cliente

## Causa y autorización de alcance

El inicio real Cliente solo tenía «Ver mis vehículos» y «Cerrar sesión». No existía archivo de pantalla, ruta registrada ni enlace a notificaciones. La reproducción independiente sobre la exportación inicial falla al buscar `client-notifications-open`: [resultado](evidencias/bandeja-baseline/result.json). No era un permiso incorrecto, un problema de fixtures o una guarda que ocultara una pantalla existente.

El alcance está sustentado por:

- `backend/docs/notificaciones-canales.md`, sección Eventos y destinatarios: cambios de estado y presupuestos enviados tienen al Cliente propietario como destinatario de bandeja; respuestas de nueva atención se dirigen al Cliente solicitante.
- MS1 `routers/notificaciones.py`: GET y ambos PATCH filtran con `principal.usuario_id`; no aceptan un destinatario elegido por el móvil.
- OpenAPI congelado `backend/docs/openapi/sgtm-gateway-3.1.0.json`: parámetros `limite`, `offset`, `solo_no_leidas`, cabeceras de conteo y PATCH 204.
- La matriz de endpoints previa identificaba el marcado como implementación parcial «sin bandeja en UI». El servicio y su modelo ya estaban disponibles.

Por tanto, se cerró la integración visual autorizada sin diseñar reglas nuevas, canales push/correo, diagnóstico de entregas o pantallas de nuevas atenciones.

## Integración

Commit `38992d5`. Ruta `/(cliente)/notificaciones`, protegida por el layout Cliente y registrada para enlaces directos/retorno. `ClientNotificationsScreen` reutiliza AppScreen, BackButton, Button, Card, Loading, ErrorMessage, EmptyState, useDataQuery y NotificationsService. No duplica el adaptador HTTP ni la lógica contractual.

El servicio existente recorre páginas MS1 de 100, valida/deduplica y aplica sus límites operacionales de fase 3.6. La pantalla presenta tandas de 25 sobre ese resultado; «Mostrar más» es paginación de presentación, no una nueva petición por cada clic. Las pruebas recorren 101 avisos con offsets 0/100 y muestran finalmente los 101 sin truncar. No se promete snapshot.

El conteo de no leídas se consulta al servicio; no se calcula restando uno ni se inventa desde el cuerpo vacío del PATCH. Tras 204 se recargan bandeja y conteo. Un bloqueo síncrono evita marcado concurrente dentro de la pantalla. Los avisos leídos no vuelven a enviarse por su botón; el marcado global sigue siendo convergente.

La bandeja no presenta como personales los avisos operativos derivados de respaldo. Si el contrato no está habilitado/disponible, muestra indisponibilidad explícita. El flag de entorno existente se conserva; las pruebas locales lo activan solo mediante variables de proceso. No se cambió configuración de producción.

El estado de pantalla se separa por usuario/token. Al cambiar de sesión se descartan filas, conteos y resultados de operaciones anteriores, aunque una respuesta llegue tarde. Los filtros también reemplazan la consulta. Los GET completos conservan el plazo operacional del servicio; no se afirma que todos los loaders antiguos del proyecto aborten su transporte al desmontar.

## Recursos y navegación

| Contexto contractual | Destino permitido |
|---|---|
| orden y presupuesto | Presupuesto de esa orden en el grupo Cliente |
| orden | Detalle `mis-ordenes/{id}` |
| vehículo sin orden | Detalle del vehículo Cliente |
| solo solicitud, repuesto u otro contexto sin ruta aprobada | Contexto informativo, sin enlace inventado a administración |

Los IDs se validan sin reinterpretar prefijos. El enlace no concede permisos: MS2/MS3 deben autorizar el recurso. La prueba de un 404 asociado conserva el detalle denegado y no monta evidencias. El retorno usa el historial real o el destino ascendente existente.

## Pruebas y resultados

`A-rojo.log` acredita el acceso ausente antes de implementar. `client-notifications-entry-phase37` verifica el enlace del inicio; `client-notifications-route-phase37` monta la ruta/layout/servicios/interceptores reales y simula solo transporte/almacenamiento. Cubre acceso/retorno, 101 avisos, offsets, conteos, filtros, 204 individual/global, repetición, error/reintento, vacío, recurso denegado, rol ajeno, sesión anónima, cambio de sesión y destinos sin correspondencia.

Las dos suites aportan 11 casos. El cierre A obtuvo 121 suites/1774 pruebas, regresión 84/1306, tipos 0 y ESLint 46 advertencias, todos con salida 0. La validación final incluye además el bloque B.

Firefox final: [Victor](evidencias/victor-final-firefox/result.json) y [Expo](evidencias/expo-final-firefox/result.json), 24/24 cada uno. El caso 24 entra desde el inicio, ve la bandeja, marca individual/global, observa conteo 0, abre la orden y retorna. Los resultados conservan las respuestas PATCH 204. La prueba de aislamiento entre destinatarios reales sigue pendiente de dos cuentas QA y MS1; los fixtures verifican la reacción del móvil, no la autorización del servidor.
