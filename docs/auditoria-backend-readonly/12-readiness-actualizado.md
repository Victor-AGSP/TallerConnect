**12-readiness-actualizado.md**

| Dimensión | Veredicto | Alcance |
|---|---|---|
| Frontend para QA dirigido | **GO CON CONDICIONES** | Preparación y caracterización de defectos en entorno aislado |
| Integración real para aceptación | **NO GO** | Sin cuentas/dataset acreditados ni ejecución autenticada; contratos e inventario abiertos |
| Producción | **NO GO** | Bloqueos de integridad, recuperación y validación |
| Integridad de inventario | **NO ACREDITADA** | Brechas estáticas confirmadas en cierre, reservas e identidad de operaciones |
| Calidad de contratos | **PARCIAL** | Contrato público identificable; incompatibilidades móviles y divergencias de semántica |
| Coordinación entre equipos | **PREPARADA DOCUMENTALMENTE; EJECUCIÓN PENDIENTE** | Hay responsabilidades y tickets; no evidencia todavía de aceptación conjunta |

**Condiciones por responsable**

| Responsable | Condiciones concretas |
|---|---|
| MS1 | Proveer cuentas QA aisladas; validar roles y bandeja propia; confirmar 204 y conteos; acordar vigencia de permisos tras cambios de rol |
| MS2 | Acordar y ejecutar cierre coordinado de inventario; probar cancelación/aprobación concurrentes; aportar historial, entrega y devolución recuperables |
| MS3 | Resolver B-02 a B-09; acreditar consumo/reserva/liberación bajo concurrencia; documentar resultado incierto y consulta/reintento |
| MS4 | Investigar B-10, resolver B-11; validar aislamiento, cargas repetidas y fallos de base/S3 |
| Gateway | Mantener cabeceras y DTO de error; distinguir saturación de pendientes de negocio; ejecutar pruebas de contrato entre servicios |
| Infraestructura | Acreditar digest/entrada efectiva por aplicación, migraciones aplicadas, configuración QA y ventana estable; verificar controles previos a publicación |
| Frontend móvil | Corregir mensajes ambiguos, recuperación, sesión, paginación y notificaciones; mantener D-1 deshabilitada; demostrar rutas y dispositivo |
| Negocio/liderazgo | Aprobar reglas de piezas usadas/no usadas, déficit, cancelación y modificaciones; asignar responsables y revisar evidencia |

**Evidencia mínima para reconsiderar producción**

- SHA de frontend y digest de backend identificados.
- Cuentas y dataset QA reproducibles.
- Recorridos autenticados por rol y pruebas de recursos ajenos.
- P/R/A y movimientos antes/después de aprobación, consumo, modificación, cierre y cancelación.
- Fallos antes/después de commit y respuestas perdidas.
- Reintentos desde otra instancia o dispositivo.
- Recuperación después de recargar y vencer la sesión.
- Pruebas de última unidad concurrente.
- Contrato de notificaciones completo consumido correctamente.
- Validación web y Android sobre la misma candidata.
- Tickets cerrados con evidencia técnica revisada, no solo capturas de mensajes exitosos.

**Acta final de integridad**

La segunda verificación SHA-256 terminó con código 0 y 1.027 registros correctos. No hubo archivos agregados, eliminados ni modificados respecto de la línea base backend; tampoco cambios de permisos.

Los hashes de los 8 archivos de auditoría integral y los 91 de auditoría independiente permanecen idénticos. HEAD continúa en `d986634…`, sin diferencias staged ni unstaged en archivos registrados.

Los informes de esta fase no se guardaron debido al sandbox de solo lectura. No se solicitaron excepciones.

La misión de la siguiente etapa corresponde a los responsables: implementar sus soluciones, explicar sus decisiones y demostrar sus garantías. El equipo móvil conserva el liderazgo de integración y QA dentro de su alcance.
