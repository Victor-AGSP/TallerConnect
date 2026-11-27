**09-matriz-responsabilidades.md**

| Responsable | Trabajo propio | Evidencia exigida para cerrar |
|---|---|---|
| FRONTEND MÓVIL | CODEX-02/03/04/05/07/08/09/10/12/13/14/15/17; notificaciones | Pruebas discriminantes, rutas conectadas y resultados ambiguos recuperables |
| MS1 | Cuentas QA, roles, bandeja y canales; política de vigencia de permisos | Identidades aisladas, contrato 204 probado, conteos y aislamiento por destinatario |
| MS2 | Estado y cierre de órdenes; coordinación con inventario | Flujo de cierre acordado, historial único y evidencia de conciliación |
| MS3 | Reserva, consumo, liberación, idempotencia y versión aprobada | Tickets B-02 a B-09 resueltos; invariantes y concurrencia PostgreSQL |
| MS4 | Evidencias, compensación y paginación | Fallos de almacenamiento/base recuperables y orden total estable |
| GATEWAY | Transporte, errores, cabeceras y contrato público | 503 distinguibles, cabeceras conservadas y pruebas de contrato |
| CONTRATO DE INTEGRACIÓN | Hechos, pendientes, reintentos y semántica de páginas | DTO y garantías acordadas entre productores y consumidores |
| DECISIÓN DE NEGOCIO | D-1/D-2/D-3/D-4; lectura global de presupuestos; déficit de stock | Decisión escrita, responsables y criterios verificables |
| INFRAESTRUCTURA | QA, imágenes, configuración y despliegue | Digests, selectores efectivos, migraciones y disponibilidad verificadas |
| LIDERAZGO/QA | Coordinar y aceptar evidencia | Matriz de escenarios, responsables, revisión técnica y defensa |

La implementación del móvil no debe absorber las invariantes de inventario del servidor. Agregar un descuento al finalizar desde la app sin un contrato aprobado introduciría otra coordinación parcial y no resolvería otros clientes ni reintentos.

**Riesgos adicionales que requieren investigación**

- Carrera entre confirmación de cancelación y aprobación: ambos servicios consultan hechos remotos y después confirman localmente.
- Reasignación o cierre entre la verificación de acceso y la escritura de MS3/MS4.
- Compensación de reserva después de un resultado remoto ambiguo seguido de un rechazo en otro intento.
- Vigencia de JWT después de retirar roles.
- Lectura global de presupuestos por mecánicos frente a una eventual política de asignación.
- Workflow de publicación separado de `verificacion.yml`: no se encontró una dependencia entre ambos workflows. Las reglas externas de protección de rama no fueron verificadas.
- Actualización secuencial de aplicaciones: posibilidad de despliegue parcial.

Estos riesgos no se presentan como incidentes reproducidos en producción.
