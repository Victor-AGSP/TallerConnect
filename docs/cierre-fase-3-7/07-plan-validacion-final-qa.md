# Bloque F — Plan final de QA por rol

## Candidatas y reglas de evidencia

Código Victor: `d0aee7c`. Candidata Expo: `f9d282f`, rama independiente. La documentación posterior no altera el código probado. Antes de cada sesión anotar SHA, hash del APK/export, dispositivo/API, método de ejecución, variables de proceso sanitizadas, URL autorizada, usuario sintético y dataset.

Clasificaciones:

- **AUTO_LOCAL:** Jest con contratos/acciones simuladas; no acredita servicios reales.
- **WEB_FIXTURES:** Firefox real contra el servidor loopback; 24 PASS por candidata.
- **ANDROID_NOT_RUN:** procedimiento preparado, sin dispositivo ejecutado.
- **QA_REAL_PENDING:** requiere cuentas, dataset y autorización de entorno/operaciones.
- **BLOCKED_BACKEND:** depende de D-4/B-01..B-11; no se convierte en PASS del móvil.

No se usan cuentas o datos de producción. El servidor local no hace upstream, migraciones ni seeds. Para QA real, el equipo responsable debe preparar identidades/recursos y aprobar las operaciones; esta fase no ejecutó escrituras desplegadas. No asumir que un control de rol en UI demuestra aislamiento del JWT.

## Matriz de recorrido y aceptación

| Área / roles | Preparado o verificado localmente | Validación real pendiente / criterio |
|---|---|---|
| Login y sesión — todos | Formularios/errores, sesión sintética, cambio de identidad y recarga web; guards | Cuenta/rol correcto, expiración y 403, no cerrar B por 401 de A; Android cerrar/reabrir conserva solo la sesión propia |
| Navegación — todos | Rutas, enlaces directos, recurso asociado y retorno; 24 casos Firefox | Android scheme, arranque en frío, retorno físico y recursos ajenos; no herramientas de otro rol |
| Perfil Cliente | Readiness, errores/reintentos y rechazo de usuario_id ajeno; preparación HTTP local | MS1/MS2 confirman perfil propio y único; 404/503 no habilitan prematuramente vehículos/órdenes |
| Órdenes — Administrador | Listado/detalle, selector conectado, paginación y IDs exactos | Alcance de taller, creación/asignación y conflictos sobre dataset aislado; autorización de POST/PUT en QA necesaria |
| Órdenes — Mecánico | Lista asignada, detalle, acciones visibles por estado; presupuesto en lectura | Dos Mecánicos: el no asignado no actualiza; transición/historial y concurrencia autorizados por MS2 |
| Órdenes — Cliente | Vehículo→orden, detalle/404, herramientas restringidas | Dos Clientes: propios visibles, ajenos 404/403; cancelación según hecho/estado, sin inferir efectos de inventario |
| Presupuestos — Admin | Gestión, validación/edición con mocks, incertidumbre, recuperación de envío, versiones y 503 | Hecho MS3 y aplicación MS2 trazables tras respuesta perdida, nueva sesión y 409; D-2 y reservas siguen externos |
| Presupuestos — Mecánico | D-1 false; sin crear/editar/enviar en UI | Lectura en alcance autorizado; no habilitar capacidades por conveniencia de prueba |
| Presupuestos — Cliente | Lectura, decisión y aplicaciones pendientes mediante mocks | Aprobación/rechazo propios con dataset autorizado; efectos de materiales/orden se verifican con MS2/MS3, no con un mensaje móvil |
| Vehículos — Cliente | Listado/detalle/formularios/IDs y errores locales | Alta/edición y unicidad, propietario real; enlaces legacy rechazados sin reinterpretación |
| Repuestos y proveedores — Admin | Pantallas/formularios/búsqueda/validadores; paginación, máximos y mappers | CRUD real y conflictos con referencias; datos inválidos no aparecen como recurso válido |
| Inventario — Admin | Consulta y diario de intención con mocks: respuesta perdida, mismo key, corrupción y cuota | Stock antes/después y recibo idempotente en MS3; no ejecutar consumo/liberación automática |
| Inventario — Mecánico | Consulta autorizada en UI; sin gestión administrativa | Roles y alcance en MS3; no inferir una reserva aplicada desde un 503 genérico |
| Evidencias — personal/Cliente | Rutas, permisos de presentación, rechazo y estados; picker con mocks | Dispositivo: permisos/captura/galería; MS4: carga, URL, aislamiento, respuesta perdida y compensación |
| Notificaciones — Cliente | Ruta, conteos, filtros, 101 avisos, 204 y recursos; Firefox caso 24 | MS1 entrega solo propios; marcado individual/global convergente, conteos y CORS; dos destinatarios distintos |
| Retry y red — todos | Segundos/fecha GMT probada, espera cancelable/plazo, GET acotados; escrituras sin retry; 503 en Firefox | Dispositivo/red real, sesión reemplazada, reconexión y timeout; ningún resultado ambiguo se convierte en éxito |

Los fixtures HTTP de Firefox cubren lectura de los recursos elegidos, login/perfil y marcado de notificaciones. **No implementan un backend completo de CRUD, stock, decisiones o almacenamiento de evidencias.** No enviar formularios a esos fixtures y presentar su respuesta como persistencia funcional; esas pruebas locales usan Jest. La configuración HTTP de la bandeja se activa en el proceso de QA, no en producción.

## Ejecución dirigida

1. Repetir los comandos de [guía Android](06-guia-android-arch.md) sobre la candidata elegida; registrar herramienta instalada, build/hash y resultados, sin marcar anticipadamente Android como verde.
2. Ejecutar primero login, navegación y lectura por rol contra fixtures; después cámara/galería/vista previa y reinicio de la misma instalación. Mantener Metro y reverse activos.
3. Coordinar cuentas/dataset reales con MS1/MS2/MS3/MS4 e infraestructura. Separar verificaciones de solo lectura de operaciones de escritura que necesiten autorización posterior.
4. En QA real autorizado, probar primero propiedad/asignación y errores; después los flujos de escritura habilitados. Recoger IDs de hechos, historial y estado antes/después, no solo capturas de avisos.
5. Registrar bloqueos del servidor con sus tickets y responsables. No añadir automatismos de inventario al móvil para hacer pasar un recorrido.

## Bloqueos que no se dan por satisfactorios

| Bloqueo | Prueba pendiente / responsable |
|---|---|
| D-4 / B-01 | Cierre, consumo y remanentes coherentes — MS2/MS3/negocio |
| B-02 | Piezas retiradas liberadas correctamente — MS3 |
| B-03 | Reserva diferida y confirmación consistente — MS3/MS2 |
| B-04 | Referencias de movimientos a órdenes existentes — MS3 |
| B-05/B-06 | Identidad del lote/liberación y resultados vacíos durables — MS3 |
| B-07 | Déficit físico frente a compromisos — MS3/negocio |
| B-08 | Alcance/estado al aprobar modificación — MS3/MS2/negocio |
| B-09 | Dependencia remota inválida falla cerrada — MS3/MS2 |
| B-10 | Compensación de evidencia con commit incierto — MS4 |
| B-11 | Paginación de evidencias con orden total — MS4 |

Se conservan la [matriz de responsabilidades](../auditoria-backend-readonly/09-matriz-responsabilidades.md) y los [tickets detallados](../auditoria-backend-readonly/10-tickets-segundo-anio.md). Las suites móviles y mocks no cierran esos tickets.

Plantilla de acta:

| Caso | SHA/build/dispositivo | Usuario/dataset sintético | Entorno | Esperado | Observado/evidencia | Estado | Bloqueo/responsable |
|---|---|---|---|---|---|---|---|
| A completar durante QA | — | — | — | — | — | NOT_RUN | — |
