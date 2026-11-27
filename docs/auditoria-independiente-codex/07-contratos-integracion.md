# Contratos, navegación e integración

## Cotejo del contrato

El OpenAPI descargado por GET tiene versión 3.1.0 y 94 operaciones en 75 paths. Coincide semánticamente con la copia previa del scratchpad. Se cotejaron las 94 filas de la matriz: todos sus pares método/path siguen documentados. La distribución anterior es 54 «implementado sin validación real», dos parciales, 17 no implementados y 21 «no aplica». Estos son estados del documento anterior, no 54 integraciones certificadas.

La [matriz independiente de 94 operaciones](evidencias/matriz-94-operaciones.csv) conserva servicio, método, ruta, cliente/pantalla referenciados, clasificación anterior y limitación independiente. Ninguna fila tiene validación autenticada. El código de los nuevos clientes y sus cuerpos se revisó contra DTO/esquemas y descripciones; el cotejo de existencia no certifica todas las respuestas ni la implementación remota.

| Nivel de evidencia | Qué permite afirmar | Situación |
|---|---|---|
| Contrato documentado | La operación y su semántica están declaradas | JSON conservado, 94 operaciones |
| Ruta publicada | Un servidor enruta el par método/path | Sondeos anteriores no sustituyen integración; no se sondearon escrituras |
| Cliente implementado | Se construye una solicitud y se interpreta una respuesta | Revisado en código; defectos enumerados debajo |
| Pantalla conectada | Una ruta monta una vista que invoca ese cliente | Cinco pruebas independientes locales y revisión de rutas |
| Prueba con mocks | Funciona frente a la respuesta elegida para el adaptador | Suites originales e independientes |
| Integración autenticada real | Identidad, datos, efectos, errores y consistencia reales | **BLOCKED**, cero operaciones acreditadas |

No se usaron 401 como evidencia de éxito de ninguna operación. Un 200 del health tampoco probaría autorización, mappers ni stock. En esta ejecución el health de servicios dio 503 y dos timeouts; se conserva respuesta/cabeceras, sin atribuir causa permanente.

## Desajustes y límites relevantes

| Área | Cotejo y conclusión |
|---|---|
| Perfil Cliente | POST `/clientes/perfil`, `{}`, identidad por JWT, 200/201: cliente alineado. El problema está en sincronización/recuperación del store, no en agregar usuario/rol al body |
| Estados de orden | Tabla de ocho estados y operaciones especiales coincide con las descripciones. El PATCH solo 5→6 es correcto. La elegibilidad de cancelación basada solo en estado es una aproximación a «sin aprobación inicial»; MS2 debe verificar el hecho |
| Reserva | POST por orden correcto, pero todo 503 se interpreta como reserva persistida. Un 200 sin `aplicacion_confirmada` se acepta. El panel ignora `applied:false`: CODEX-08 |
| Envío inicial | Ruta de retry correcta; la ausencia de `error` en un 503 no prueba `envio_confirmado`. El contrato distingue también indisponibilidad de MS2 antes de guardar: CODEX-09 |
| Recuperación | GET `/envio-inicial` está documentado y el contrato expone el hecho; clasificarlo simplemente «no aplica al frontend» no resuelve recuperación tras recargar. Primero confirmar su permiso para Admin y alcance de aplicación; luego usar hecho o retry idempotente según contrato: CODEX-10 |
| Versiones/modificación | Ambos paths existen. `/versiones` copia por defecto la última; `/modificacion` copia la aprobada y fija `es_modificacion:true`. No es correcto dar por equivalentes ambos en todos los estados. D-2 necesita aclaración |
| Presupuesto decimal | Se envían cantidades/precios como strings y se respetan límites principales de ítems. La UI exige enteros para piezas ligadas a inventario; es más restrictiva que el decimal general de Item Entrada, aunque reserva exige enteros. Validar pieza fraccionable con MS3 |
| Notificaciones | Los PATCH `/leer` y `/leer-todas` coinciden; no hay esquema 200 suficiente para certificar el mapper. Se siguen pasando `role`/`unreadOnly` en lugar de construir solo query contractual. AUD-14 sigue abierto |
| Paginación MS2 | `limite` y `desde` son correctos; no hay total/cursor/filtros de estado o búsqueda disponibles en este contrato. No inventarlos como solución: CODEX-05/06/07 |
| Cancelaciones/usuarios | Ambos listados sí declaran `limite`/`desde`; el cliente puede recorrerlos sin cambiar el contrato. Hoy trunca: CODEX-12/13 |
| Inventario manual | POST con clave/tipo/cantidad y PUT de umbral correctos. Falta validar algunos máximos contractuales en formularios; p.ej. umbral/stock inicial ≤1 000 000 y observación ≤500. El servidor debe rechazarlos, no se demostró aceptación remota |
| Identificadores | Nuevos parsers usan `Number` sin `Number.isSafeInteger`: int64 superior a 2^53 puede apuntar a otro ID; CODEX-17 |
| Stock/alertas | DTO locales corresponden a campos publicados, pero validan solo parte de la respuesta. No asumir `comprometido:0` o éxito ante esquemas parciales |
| Evidencias | MS4 recibe orden/visibilidad y devuelve URL firmada; sus esquemas de lectura permiten textos no enumerados. No es un contrato de consumo o acreditación de reparación |
| D-4 | Consumo y liberación existen como operaciones MS3. Su responsable/automatismo sigue bloqueado; su ausencia en cliente no es prueba de ausencia en servidor |

## Navegación y autorización visual

Se inventariaron los 35 archivos de `src/app` (incluidos layouts/rutas raíz). Los grupos mantienen RoleGuard. El registro de rutas se contrasta con el árbol de archivos mediante la suite original `route-registry`; no basta para probar el contenido de cada pantalla.

Las URLs `/ordenes/[id]`, `/vehiculos`, `/vehiculos/[id]`, `/inventario` y presupuesto entre Admin/Mecánico son ambiguas entre grupos. `RoleGuard` reinterpreta la URL al grupo del usuario si existe; no se detectó que monte la vista administrativa para Cliente en las pruebas locales. **No cambia la propiedad del recurso:** un ID ajeno debe seguir recibiendo 403/404 del backend.

La aserción eliminada en `evidence-role-visibility` protegía que una entrada ajena no montara lista ni generara solicitudes. Con la nueva política una URL compartida sí puede abrir el detalle propio del rol; conservar literalmente «cero solicitudes» ya no es correcto. Se perdió, sin embargo, la comprobación equivalente de **alcance y ausencia de herramientas administrativas**. Se necesita esperar la carga con la ruta real, devolver un 403/404 para un ID ajeno y comprobar ausencia de evidencias/acciones, además del grupo. La prueba independiente de ruta hace parte de esta sustitución; el aislamiento real sigue bloqueado.

Las dos pantallas nuevas están conectadas: `/(admin)/repuestos/[id]` monta `PartDetailScreen`; `/(mecanico)/ordenes/[id]/presupuesto` monta `OrderBudgetView` con `editActions=undefined` porque el flag es false. No se encontró doble panel en una misma ruta de orden: cada variante de detalle monta una instancia; las variantes son distintas rutas.

`BackButton` usa historial si existe; sin él calcula padre/inicio. Las pantallas legacy con `showBack=false` conservan su propio botón. No se probó el botón físico de Android; no se debe afirmar equivalencia con el fallback de la interfaz, porque no se añadió un handler nativo de hardware. Una ruta inexistente usa el comportamiento 404 de Router; no se ejecutó una matriz exhaustiva de 404/parametrizaciones en navegador real.

## Pruebas independientes de ruta ejecutadas

| Prueba | Resultado local y alcance |
|---|---|
| Ruta Admin de orden, DTO HTTP real | Monta acción de asignación después de mapear orden |
| Deep link Mecánico a presupuesto vacío | Grupo correcto, solo lectura, ninguna escritura |
| Ruta Admin repuestos y filtros | La búsqueda y `bajo_umbral` llegan al cliente HTTP |
| Detalle Admin repuesto | Monta formulario de movimientos tras responder repuesto y stock |
| Cliente en URL Admin compartida, GET denegado | Se queda en grupo Cliente y no muestra evidencias/acciones de ciclo |

Las cinco pasan en HEAD. La primera falla en una copia donde se retira el panel de la ruta; 97 pruebas existentes de cinco suites pasan con esa misma mutación. Los fixtures de pruebas y reproducción están en [05-calidad-pruebas.md](05-calidad-pruebas.md).

Pruebas necesarias adicionales: ID ausente/no numérico/array, refresh después de mutación, navegación entre órdenes con requests pendientes, cambio de rol y logout en pantalla, 401 tardío, decisión ya aplicada desde otro dispositivo, F5 e historial real por grupo y botón físico Android. No se presentan como ejecutadas.

## Bloqueos de integración

Se requieren cuentas Admin, dos Mecánicos y dos Clientes, dataset QA identificable, confirmación de que el entorno no contiene datos productivos para las futuras escrituras, reglas de D-2/D-4 y esquema de notificaciones. MS2 debe documentar orden estable/consistencia de páginas para completitud bajo concurrencia. MS4 debe demostrar autorización de órdenes/evidencias y recuperación de cargas ambiguas.

El plan anterior contiene una expectativa demasiado amplia: «repetir envío no duplica» no equivale a éxito idempotente; un reenvío de versión enviada puede devolver 409. El criterio debe comprobar hecho persistido, aplicación y ausencia de efectos duplicados, no solo el estado HTTP. La instrucción de ese plan de probar edición por Mecánico sigue condicionada por D-1: hoy está apagada y no se habilitó.
