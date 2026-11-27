# Preparación para QA y publicación

Fecha de evaluación: 2026-11-27. Candidata examinada: `Victor@d986634`. Rama Expo evaluada aparte, sin integración. Este veredicto no cambia datos ni publica nada.

## Preparación para QA: GO CON CONDICIONES

Hay base suficiente para continuar una **validación dirigida a descubrir y caracterizar fallos en QA aislado**: exportaciones y controles originales reproducidos, nuevas rutas conectadas en muestras locales y contraejemplos disponibles. No se da por correcta la operación de negocio ni se considera que las condiciones de acceso ya estén satisfechas. La integración autenticada no pudo iniciarse durante esta fase.

Condiciones para iniciar futuras pruebas autenticadas:

1. Confirmar entorno QA, datos de prueba y responsables; disponer de Admin, dos Mecánicos y dos Clientes. No reutilizar información de terceros. Las escrituras que esta fase prohibió no quedan autorizadas por este informe.
2. Obtener una ventana con MS1–MS4 disponibles y conservar health/request IDs. El único sondeo actual fue degradado; no acredita una caída permanente.
3. Definir con MS2/MS3 qué efectos de stock se esperan y cómo se aislarán/reconciliarán. Se puede investigar D-4 en QA controlado, pero no aceptar un ciclo completo ni operar stock de negocio mientras siga desconocido.
4. Corregir CODEX-02/03/04/08/09/10/11 o limitar explícitamente el plan QA para que no se tome como éxito un resultado ambiguo. Si el objetivo es aceptación del producto, esas correcciones deben preceder la aceptación; si es investigación del defecto, conservar datos y claves y verificar estado tras cada intento.
5. Mantener D-1 false, documentar D-2 y ejecutar pruebas de propiedad/asignación con cuentas distintas. Ocultar acciones no reemplaza 403/404 servidor.
6. Elegir un SHA congelado de prueba. Si se prepara una candidata Expo actualizada, repetir controles sobre ese SHA y no mezclar evidencia de 7c002ae con la de Victor.

La falta actual de cuentas impide comenzar integración autenticada. “GO CON CONDICIONES” habilita preparar ese trabajo y reproducir localmente, no declarar superado QA ni iniciar escrituras remotas automáticamente.

## Preparación para producción: NO GO

Bloqueos concretos:

| Bloqueo | Evidencia de cierre requerida |
|---|---|
|D-4/CODEX-01|Dueño/automatismo de consumo y liberación acreditado y pruebas P/R/A/movimientos con fallo parcial, reserva concurrente y cierre|
|CODEX-02/11|Idempotencia de intención más idempotencia del servidor; respuesta perdida, reinicio y dos dispositivos sin efectos adicionales|
|CODEX-03/04|Sesión resiliente, perfil recuperable y 401 antiguo incapaz de borrar sesión nueva|
|CODEX-08/09/10|Certeza y recuperación de hechos/aplicaciones comprobadas después de 503, timeout, F5 y cambio de usuario|
|CODEX-05/06/07/12/13|Listados sin éxito parcial inválido ni truncamiento oculto; límites y garantías de concurrencia explícitos|
|Autorización real|Dos Clientes/dos Mecánicos, órdenes/vehículos/evidencias ajenos y operaciones Admin denegados por backend;401/403 correctos|
|Contratos pendientes|Esquema de notificaciones, semántica de D-2, estados/transiciones reales y resultados de operaciones autenticadas|
|Validación web/Android|Recorrido funcional completo en navegador y build/dispositivo Android, deep links/recarga/botón físico de retorno/cámara/galería/sesión|
|Dependencias y runtime|Candidata actualizada revalidada, advisories resueltos o riesgo formalmente aceptado según alcance, runtime/nativo compatibles|
|Despliegue|Artefacto y configuración Kubero revisados, rutas estáticas/dinámicas/refresh y origen API de producción verificados, observabilidad y rollback probados|

No hay evidencia en esta fase de artefacto APK/AAB, build EAS, APK instalado, configuración de hosting Kubero ni despliegue de la página auditada. El proyecto conserva un valor predeterminado de API de producción distinto del gateway UCT; verificar configuración efectiva de publicación sin editar `.env` ni asumir que integration sea producción. No se hizo ningún cambio de configuración para resolverlo.

La exportación Android valida bundling JS/assets, no código nativo ni permisos de dispositivo. Las tres repeticiones del formulario anónimo son una sola funcionalidad compartida, no tres sesiones autenticadas por rol. Los mocks y una respuesta 401 no reemplazan los cierres exigidos en la tabla.

## Reevaluación

El veredicto podrá revisarse con un SHA identificado y evidencias por bloqueo. Una actualización de dependencias por sí sola no resuelve stock, recuperación, seguridad ni cobertura. Mientras D-4 o una incertidumbre relevante sobre integridad de inventario siga abierta, producción permanece NO GO.
