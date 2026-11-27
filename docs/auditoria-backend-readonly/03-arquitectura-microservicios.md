**03-arquitectura-microservicios.md**

| Componente | Autoridad de datos | Dependencias principales |
|---|---|---|
| MS1 | Usuarios, roles, autenticación, bandeja y canales de notificación | Base propia; MS2 para resolver destinatarios de ciertos avisos |
| MS2 | Clientes locales, vehículos, ingresos, órdenes, asignaciones, estados, historial y capacidad | MS1 para validar mecánicos; MS3 para hechos de presupuesto y reserva |
| MS3 | Presupuestos/versiones/decisiones, catálogo, proveedores, stock y movimientos | MS2 para acceso, asignación, propiedad y aplicación de efectos |
| MS4 | Metadatos y archivos de evidencias | MS2 para acceso/estado; MS3 para asociación con presupuesto; S3/MinIO |
| Gateway | Enrutamiento, transporte, correlación y errores | MS1–MS4 |

El [catálogo del gateway](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/backend/gateway/rutas.py:56>) dirige:

- `auth`, `notificaciones` a MS1.
- `vehiculos`, `ordenes`, `clientes` a MS2.
- `presupuestos`, `repuestos`, `proveedores`, `inventario` a MS3.
- `evidencias` a MS4.

El proxy reenvía el JWT original. La autorización de negocio reside en los servicios; no se encontró un guard de rol en el gateway para crear o editar presupuestos.

**Contratos**

La copia backend `backend/docs/openapi/sgtm-gateway-3.1.0.json` es semánticamente idéntica a `M/docs/auditoria-independiente-codex/evidencias/openapi-current.json`: 75 paths y 94 operaciones.

Los servicios individuales declaran versión de aplicación `0.1.0`; el contrato público del gateway declara `3.1.0`. Son identificadores diferentes y no acreditan por sí mismos compatibilidad funcional.

**Consistencia distribuida**

MS2 guarda estado, historial y eventos de notificación en una transacción local. Su publicador envía esos eventos a MS1. MS3 también dispone de outbox de avisos hacia MS1.

**Estas outboxes de notificación no implementan la conciliación de inventario al cerrar órdenes.**

MS3 persiste envío, decisión o reserva antes de coordinar con MS2. MS2 consulta de vuelta el hecho y guarda su aplicación con referencias únicas en el historial.

| Operación | Garantía observada en código | Límite |
|---|---|---|
| Movimiento individual | Clave única persistida; comparación de datos; bloqueo de repuesto | Una clave nueva representa otra operación |
| Ingreso/ajuste | Stock y movimiento en transacción MS3 | El ajuste permite dejar stock inferior a reservas |
| Reserva al aprobar | Decisión y compromisos en transacción; bloqueo de repuestos | No hay atomicidad global con MS2 |
| Reserva `/reserva` | Ajuste al objetivo pendiente | No cubre repuestos retirados del objetivo |
| Reserva `/disponibilidad` | Clave por orden/versión; coordinación y compensación | Semántica distinta y defectos descritos en 04 |
| Consumo por lote | Transacción y claves por repuesto | No identifica de forma íntegra el conjunto original |
| Liberación | Movimientos persistidos y búsqueda por prefijo | No separa correctamente identidad/tipo; un resultado vacío no deja recibo |
| Crear versión | Lock del presupuesto; número único; un borrador abierto | Sin identidad persistida de la intención |
| Enviar/decidir | Hecho único; repetición normalmente produce 409 | Recuperación mediante operaciones de aplicación |
| Aplicar hechos en MS2 | Lock y restricciones únicas en historial | Puede quedar pendiente tras commit de MS3 |
| Finalizar | Estado e historial atómicos en MS2 | Repetir PATCH puede producir 409; sin cierre de inventario |
| Entregar/devolver | Conserva el registro original ante repetición | Garantía local, sin conciliación MS3 |
| Cancelar | Solicitud y confirmación recuperables localmente | Lecturas entre servicios dejan ventanas de carrera |
| Perfil Cliente | Unicidad por `usuario_id`; recuperación del ganador concurrente | Dos llamadas concurrentes pueden informar creación sobre el mismo perfil |
| Evidencia | Compensación entre objeto y base | Sin idempotencia de carga y con incertidumbre ante fallo del commit |

Los locks y restricciones están presentes en el código y las migraciones. No se verificó que todas las migraciones estén aplicadas en las bases desplegadas.

**Paginación real**

| Listado | Parámetros | Respuesta y total | Orden implementado |
|---|---|---|---|
| Órdenes MS2 | `limite` 1–100, defecto 50; `desde` | Array; `X-Total-Count` | `orden_id` ascendente |
| Vehículos MS2 | Iguales | Array; `X-Total-Count` | `vehiculo_id` ascendente |
| Vehículos asignados | Iguales | Array distinto; `X-Total-Count` | `vehiculo_id` ascendente |
| Historial de órdenes por vehículo | `limit`, `offset` | Página y total según su contrato | Fecha e ID descendentes |
| Cancelaciones pendientes | `limite` 1–100; `desde` | Array; `X-Total-Count` | Fecha de solicitud e ID |
| Usuarios MS1 | `limite` 1–100; `desde` | Array; `X-Total-Count` | ID ascendente |
| Notificaciones | `limite` 1–100; `offset`; `solo_no_leidas` | Array; dos cabeceras de conteo | Fecha e ID descendentes |
| Repuestos MS3 | `limite` 1–200; `desde`; filtros publicados | Objeto con total | Nombre/stock, con desempate por ID |
| Proveedores MS3 | `limite` 1–200; `desde`; filtros publicados | Objeto con total | Nombre e ID |
| Presupuestos MS3 | `limite` 1–200; `desde`; `orden_id` | Objeto con total | Según repositorio |
| Movimientos MS3 | `limite` 1–200; `desde`; repuesto/orden/tipo/proveedor | Objeto con total | Fecha e ID descendentes |
| Evidencias MS4 | `orden_id`; `limite` 1–100; `desde` | Array; `X-Total-Count` | Solo `creada_en`; falta desempate |
| Alertas MS3 | Sin paginación en este endpoint | Objeto con lista y total | Según cálculo de alertas |
| Historial de umbral | `limite`, sin offset | Lista limitada | No permite recorrer arbitrariamente todo el historial |

Evidencias principales: MS2 `services/ordenes.py:627`, `services/vehiculos.py:80`; MS3 `persistencia/repositorios.py:226`; MS4 `services/evidencias.py:321`.

El [gateway expone los totales por CORS](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/backend/gateway/main.py:55>). Por tanto, la afirmación de ausencia de total en `M/src/services/api/pagination.ts:6` es incorrecta.

No se implementan cursores ni un snapshot que abarque todas las páginas. Los conteos y páginas pueden cambiar entre lecturas. Ordenar por ID reduce ciertos desplazamientos —por ejemplo, las altas normales quedan al final—, pero reasignaciones, bajas y cambios de visibilidad siguen alterando los conjuntos.

El frontend puede resolver formato inválido, truncamiento, frontera de 5.000 y duplicados visibles. La completitud frente a modificaciones concurrentes necesita una garantía contractual adicional.
