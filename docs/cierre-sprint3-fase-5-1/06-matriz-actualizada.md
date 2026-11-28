# Matriz actualizada provisional — Sprint 3

Fuente: auditoría independiente sobre e 8 c 089 d,88/112. Esta fase cambia exclusivamente 151,196,129,131 de PARCIAL a COMPLETADA en la rama de trabajo. No se reauditan los 108 restantes, no se cambia ningún estado Jira ni se atribuyen cierres adicionales por efectos indirectos.

**92/112 técnicamente completadas (82,14 %)**; quedan 5 PARCIAL,14 IMPLEMENTADA_SIN_VERIFICACION,1 NO_IMPLEMENTADA. La aceptación/merge humano sigue pendiente; main publicado conserva la línea base 88/112 hasta incorporar la rama.

|Semana|Total|Completadas|Parciales|Implementadas sin verificar|No implementadas|Bloqueadas|No verificables|
|---|---:|---:|---:|---:|---:|---:|---:|
|1|28|23|2|3|0|0|0|
|2|28|23|2|3|0|0|0|
|3|28|24|0|4|0|0|0|
|4|28|22|1|4|1|0|0|
|Total|112|92|5|14|1|0|0|

|Integrante|Total|Completadas|Parciales|Implementadas sin verificar|No implementadas|Bloqueadas|No verificables|
|---|---:|---:|---:|---:|---:|---:|---:|
|Victor|28|19|3|6|0|0|0|
|Javier|28|22|2|4|0|0|0|
|Juan|28|23|0|4|1|0|0|
|Leonardo|28|28|0|0|0|0|0|
|Total|112|92|5|14|1|0|0|

## Reconciliación Jira sin modificar estados

|Estado Jira|Completadas técnicamente|No completadas técnicamente|Total|
|---|---:|---:|---:|
|Finalizada|29|7|36|
|En curso|13|1|14|
|Por hacer|50|12|62|
|Total|92|20|112|

## Cuatro tareas intervenidas

|ID|Jira actual|Resultado Fase 5.1|Acción propuesta|Commit|
|---|---|---|---|---|
|SCRUM-151|Finalizada|COMPLETADA|MANTENER_FINALIZADA|5110f70689179cde2241ab4610b24abf26935fd1|
|SCRUM-196|Por hacer|COMPLETADA|CERRAR|ec3832b504f71d8dd99d2e37cc76bcb5d9ed5613|
|SCRUM-131|Por hacer|COMPLETADA|CERRAR|04921b1f66dc0dd657306a7589a4c924ff4897e8|
|SCRUM-129|Por hacer|COMPLETADA|CERRAR|e2e19e47710bcf89cfec9137d61a45ab7f2a265e|

## Veinte tareas que conservan su evaluación anterior

No se ejecutan ni se reestiman aquí; se transcribe el pendiente mínimo de la auditoría. Fuera del alcance autorizado de esta fase.

|ID|Estado técnico conservado|Pendiente mínimo|
|---|---|---|
|SCRUM-158|IMPLEMENTADA_SIN_VERIFICACION|Acreditar tres logins, rol devuelto y rutas de consulta con fecha, SHA y estados saneados; o aportar registros existentes equivalentes.|
|SCRUM-156|PARCIAL|Consolidar registros reales pertinentes por tres roles y distinguir los casos aún no ejecutados; no reimplementar autenticación.|
|SCRUM-203|PARCIAL|Aceptar expresamente excepción de tooling o acreditar artefacto sin ese literal. No retirar Expo ni cambiar negocio para esconder el hallazgo.|
|SCRUM-144|IMPLEMENTADA_SIN_VERIFICACION|Acreditar sesión real, persistencia y expiración con cuenta autorizada y TTL confirmado; separar token inválido de token vencido.|
|SCRUM-187|IMPLEMENTADA_SIN_VERIFICACION|Mostrar vehículo con nulos en Android y guardar captura saneada con dispositivo/versión/SHA.|
|SCRUM-221|IMPLEMENTADA_SIN_VERIFICACION|Aportar/ejecutar GET autorizado de presupuesto ya aprobado y comprobar pantalla; no aprobar ni cambiar datos.|
|SCRUM-161|PARCIAL|Acreditar coordinación efectiva: participantes/destinatarios, decisiones y responsables aceptados. No repetir correcciones.|
|SCRUM-206|IMPLEMENTADA_SIN_VERIFICACION|Aportar consulta autorizada GET evidencias con hora, rol, estado y forma anonimizada de respuesta.|
|SCRUM-148|IMPLEMENTADA_SIN_VERIFICACION|Ejecutar Cliente dueño/ajeno, Mecánico asignado/no asignado y Administrador; lista y acceso protegido con cuentas autorizadas, sin escrituras.|
|SCRUM-147|PARCIAL|Acreditar entrega del diagnóstico a MS 4/infraestructura y referencia de seguimiento o recepción.|
|SCRUM-226|IMPLEMENTADA_SIN_VERIFICACION|Capturar error de consulta MS 4 y recuperación en Android con red local controlada o fallo observado; registrar dispositivo/SHA sin provocar caída backend.|
|SCRUM-164|IMPLEMENTADA_SIN_VERIFICACION|Repetir listado y visualización de fotografía existente autorizada en Gateway vigente; registrar resultado sin subir archivos.|
|SCRUM-195|IMPLEMENTADA_SIN_VERIFICACION|Revisar Android compacto con insets reales, contenido inferior y teclado; guardar dimensiones/imagen sin recortes funcionales.|
|SCRUM-194|IMPLEMENTADA_SIN_VERIFICACION|Abrir motivo en Android, escribir/cerrar teclado y comprobar confirmar/cancelar; sin enviar decisión remota.|
|SCRUM-228|IMPLEMENTADA_SIN_VERIFICACION|Recorrer portal→vehículos→vehículo→orden→presupuesto→retorno como Cliente en Android y guardar resultados/capturas.|
|SCRUM-167|PARCIAL|Cerrar con equipo o aportar acta existente con participantes, acuerdos y aceptación de pendientes; actualizar referencias actuales.|
|SCRUM-165|IMPLEMENTADA_SIN_VERIFICACION|Ejecutar casos funcionales Android por roles sobre SHA auditado con dispositivo/versión/resultados, reutilizando plan existente.|
|SCRUM-215|IMPLEMENTADA_SIN_VERIFICACION|Acreditar instalación/apertura Android con artefacto, versión, SHA, dispositivo y resultado; compartir sesión con 141 si usa APK candidato.|
|SCRUM-143|NO_IMPLEMENTADA|Generar APK candidato propio con SHA/hash/tipo de build y procedimiento reproducible; no publicarlo.|
|SCRUM-141|IMPLEMENTADA_SIN_VERIFICACION|Tras 143, instalar APK y ejecutar apertura/navegación/smoke mínimo con hash/dispositivo/resultados.|

## Plan posterior propuesto, sin ejecutar

1. Revisión humana de los cuatro commits; incorporación/publicación únicamente en una fase autorizada posterior.
2. Unificar sesión de QA autorizado para 158/156/144/221 y consulta MS 4 para 206/148/164, guardando registros saneados y separando datos reales de fixtures.
3. Preparar APK 143 en fase posterior y agrupar pruebas Android 187/226/195/194/228/165/215/141 con dispositivo, versión, SHA/hash y resultados.
4. Acreditar coordinación 161, escalamiento 147 y cierre colectivo 167 sin reimplementar lo ya corregido.
5. Resolver aceptación explícita de la excepción de tooling 203; mantener D-4/B-01…B-11 con sus equipos externos.

CSV 112 filas:[matriz actualizada](evidencias/matriz-112-actualizada.csv). JSON estructurado:[resultados](evidencias/matriz-112-actualizada.json). Control:112 IDs únicos,108 filas sin ninguna modificación y estados Jira intactos. No se asigna porcentaje arbitrario a parciales.
