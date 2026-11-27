# Plan de correcciones y condiciones de validación

Este documento propone trabajo; ninguna corrección está aplicada. Las referencias CODEX remiten a [02-hallazgos.md](02-hallazgos.md). Cada cambio futuro debe realizarse en una rama separada con revisión del responsable del módulo y sin modificar contratos por suposición.

## P0 — Acordar integridad antes de exponer un ciclo de cierre completo

**Responsables:** MS2, MS3 y MS4 con arquitectura/QA/producto. **Bloqueo:** CODEX-01, D-2/D-4.

1. Responder las preguntas de 04 con código/contrato/trazas de QA. Identificar qué evento reserva, consume, libera y revierte, con autoridad y claves por orden/versión. Confirmar si ya existen automatismos.
2. Acordar invariantes de P/R/A, consumo parcial, remanentes, modificaciones y cancelaciones. Diferenciar devolver vehículo de reintegrar una pieza.
3. Registrar qué sucede si falla cada servicio antes/después del commit. Definir hecho autoritativo, mecanismo de consulta/retry y reconciliación tras cierre de app/vencimiento de JWT.
4. Sembrar dataset QA y ejecutar dos órdenes sobre la última unidad, finalización, entrega, cancelación y reintentos. Comprobar movimientos y estado, no solo mensajes.

**Criterio de salida:** propietario inequívoco por efecto, stock/movimientos consistentes y trazas reproducibles; cero doble consumo/reserva huérfana. Si ya actúa el backend, el frontend no debe repetirlo. Si no actúa, cambiar diseño/contrato antes de agregar una escritura. No se autoriza producción con una respuesta verbal sin evidencia del flujo.

## P1 — Corregir resultados ambiguos e identidad de operaciones

| Orden | Cambio propuesto | Responsable | Criterio verificable |
|---|---|---|---|
|1|CODEX-08/09: resultados tipados; validar DTO de éxito/hecho y diferenciar gateway, prevalidación y coordinación|Frontend con MS2/MS3|503 gateway nunca afirma persistencia;503 prevalidación nunca dice enviado;200 inválido se rechaza; panel respeta resultado|
|2|CODEX-02: conservar intención/clave pendiente de movimiento fuera de la instancia; aislar por usuario/payload y reconciliar antes de sustituirla|Frontend/MS3|Respuesta perdida+F5/desmontaje/reselección no aplica otra vez; cambio real de intención queda explícito y auditable|
|3|CODEX-03/04: separar sesión y estado de perfil; inicialización single-flight por generación de usuario, retry recuperable para MS2; no cerrar sesión B por 401 de A|Frontend/MS1/MS2|Funciones independientes disponibles; consumidores MS2 esperan readiness; login no permite repetición mientras cree estar finalizando; los contraejemplos cambian a expectativas correctas|
|4|CODEX-10: reconstruir envío pendiente desde hecho/aplicación del servidor al abrir/refrescar|Frontend/MS3/MS2|Retry disponible tras F5, refresh, otro dispositivo y sesión nueva cuando corresponda; no reenviar versión ya enviada|
|5|CODEX-11/AUD-19: idempotencia/precondición para creación de versión y reconciliación de demás escrituras|MS3+Frontend|Dos intents iguales desde dos instancias/dispositivos no crean hechos adicionales; un 409 permite saber si el intento previo tuvo éxito|

Persistir una clave solo por repuesto/tipo/cantidad puede confundir dos intenciones legítimas iguales: se necesita un identificador de intento explícito y estado pendiente/confirmado. Consultar un historial sin garantía de búsqueda por clave no resuelve por sí solo ese problema. Tampoco basta bloquear UI más tiempo para garantizar idempotencia entre dispositivos.

**Pruebas:** tiempo de espera después de commit, respuesta perdida, cierre/reinicio, doble clic, dos dispositivos, renovación/logout, errores 401/403/409/503 y fallos de refresh después de éxito. Mantener la protección de no reintentar automáticamente POST/PUT/PATCH/DELETE.

## P1/P2 — Listados correctos y rendimiento acotado

| Hallazgo | Cambio local posible | Dependencia contractual | Aceptación |
|---|---|---|---|
|CODEX-05|Rechazar cualquier página de formato inválido|Ninguna|Página intermedia inválida nunca aparece como lista completa|
|CODEX-07|Corregir frontera y mensaje del límite; documentar decisión de producto|No inventar total; acordar volumen|4999/5000/5001 tienen resultado coherente|
|CODEX-06|Deduplicación por ID, avance por filas recibidas, detección de respuestas repetidas|MS2 debe dar orden estable y semántica de consistencia si se exige completitud|No duplicados; omisiones bajo concurrencia tratadas según garantía explícita|
|CODEX-12/13|Recorrer cancelaciones/usuarios o paginar en UI con `limite/desde` existentes; nunca truncar sin aviso|Orden estable MS1/MS2|101 cancelaciones y mecánico posterior a 2000 usuarios accesibles|
|Rendimiento AUD-07|AbortSignal y plazo global para GET, parar barrido al desmontar, evitar doble carga Admin|No depende de filtros nuevos|Navegar fuera detiene consultas pendientes/siguientes y no actualiza vista obsoleta|
|Detalle de vehículo|Evaluar historial por vehículo ya publicado|Comprobar DTO, visibilidad y datos necesarios antes de sustituir|No cargar todas las órdenes del taller para mostrar un vehículo si el endpoint aporta el mismo alcance|

Medir con datos QA, latencia por página, número de requests, duración total y heap en web/Android. No convertir el tiempo de health en latencia estimada de consultas de negocio. Una búsqueda bajo demanda por estado/patente no puede garantizar resultados globales si MS2 no publica esos filtros o un total; ese contrato sería trabajo separado.

## P2 — Cobertura, contratos y seguridad operativa

1. Incorporar pruebas de ruta que esperen carga, acción y request, no solo componente ni pathname (CODEX-14). Usar mutación de desconexión para demostrar que fallan correctamente.
2. Sustituir la aserción retirada de `evidence-role-visibility` por comprobación de recurso ajeno denegado y ausencia de acciones/evidencias, conservando reinterpretación al grupo propio. Validar dos Clientes y dos Mecánicos en QA.
3. Alinear query de notificaciones y obtener esquema de 200; probar lectura/marcado con identidad real. Definir recuperabilidad del fallback y evitar métricas incompletas por páginas de MS3.
4. CODEX-15: respetar Retry-After y cancelación, con máximo dos reintentos. CODEX-17: rechazar IDs sin precisión segura o acordar transporte exacto.
5. Completar máximos contractuales de formularios y validación de respuestas; conservar metadatos de error necesarios para 409/503.
6. Agregar lint a CI y decidir controles Doctor/export web; mantener el estado original de pruebas protegido. Eliminar deuda muerta con revisión de autores, sin suprimir reglas para obtener verde.

## P2 — Candidata Expo y vulnerabilidades

**Responsable:** frontend/plataforma con seguridad. Usar solo cambios de dependencias/configplugin revisados en una futura rama candidata que también incluya las correcciones aprobadas. Preservar D-1 false y no tomar el número 1610 como validación del HEAD actual. No se realizó esa preparación/integración durante esta auditoría.

Repetir instalación limpia, suites/regresión, tipos/lint, Doctor online, npm audit y exportaciones. Resolver las dos causas de advisories por versiones compatibles/backports/upstream o documentar una aceptación formal del riesgo de build/CI con evaluación de alcanzabilidad. No ejecutar fix --force ni bajar SDK por sugerencia automática de npm.

Preparar build Android nueva compatible con los módulos y probar instalación, sesión, deep links, retorno físico, cámara/galería/subidas y cierre/reinicio. Si se usa EAS Update fuera del repositorio, verificar runtimeVersion/política OTA y compatibilidad binaria. Un bundle exportado no reemplaza esa evidencia.

## Validación final y entrega al siguiente desarrollador

Antes de cada corrección, convertir el contraejemplo correspondiente en una prueba de comportamiento esperado que falle en HEAD. Después, implementar y mostrar que esa misma prueba distingue el arreglo. No usar las pruebas actuales que afirman el defecto como si fueran aceptación.

El cierre requiere: diffs revisables, pruebas locales discriminantes, evidencia autenticada por operación y rol, inventario conciliado y un recorrido web/Android. Cada CODEX se cierra con evidencia propia; actualizar 01/03/10 al cambiar el veredicto. No basta volver a ejecutar 1611 casos sin incorporar escenarios que hoy no discriminan.
