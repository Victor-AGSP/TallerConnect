**11-plan-correcciones-frontend.md**

Plan propuesto, sin implementación.

| Área | Archivos afectados en M | Cambio autorizado para fase futura | Pruebas y aceptación |
|---|---|---|---|
| Idempotencia de inventario | `components/inventory/PartManagement.tsx`, `services/inventory.service.ts`; almacenamiento de intentos por definir | Persistir identidad pendiente por usuario/intención y reconciliar antes de reemplazarla | Respuesta perdida, remontaje, reinicio y reselección no repiten efecto |
| Readiness del perfil | `stores/authStore.ts`, `app/(auth)/login.tsx`, consumidores MS2 | Separar sesión y preparación de perfil; single-flight y recuperación por generación | Perfil lento/503 no deja estado irrecuperable; nueva sesión aislada |
| 401 obsoleto | `services/api/interceptors.ts`, `stores/authStore.ts` | Comparar generación de solicitud con sesión vigente | 401 antiguo conserva sesión nueva; 401 vigente sí la invalida |
| Paginación inválida | `services/api/pagination.ts` | Validar todas las páginas y propagar incompletitud | Objeto/null en página intermedia nunca produce éxito completo |
| Frontera y totales | Mismo archivo; consumidores de órdenes/vehículos | Reconocer `X-Total-Count`; corregir límite y comentario contractual | 4.999/5.000/5.001 coherentes; total no se presenta como snapshot |
| Concurrencia de listados | Paginador y vistas consumidoras | Deduplicar por ID; avance por filas recibidas; cancelación y estado de actualización | Sin duplicados visibles; sin prometer recuperación de omitidos |
| Reserva y resultados | `services/order-lifecycle.service.ts`, `components/orders/OrderLifecyclePanel.tsx` | Validar éxito; distinguir pendiente/ambiguo/rechazado | 503 gateway no afirma reserva; respuesta inválida no afirma aplicación |
| Envío | `components/budgets/budget-edit-actions.ts` | Exigir evidencia de envío persistido | 503 previo conserva error; pendiente válido conserva IDs/ruta |
| Recuperación de envío | `BudgetManagementPanel.tsx`, `OrderBudgetView.tsx`, `services/budgets.service.ts` | Reconstruir desde hecho y aplicación del servidor | Refresh, navegación y nueva sesión recuperan pendiente |
| Creación de versión | Archivos anteriores | Consultar resultado después de timeout/409; evitar repetición ciega | Borrador existente recuperado; avance concurrente no se confunde con nueva intención |
| Cancelaciones | `services/order-lifecycle.service.ts`, `components/orders/OrderAdminTools.tsx` | Consumir páginas/totales existentes | Solicitud 101 accesible; errores posteriores visibles |
| Mecánicos | `services/order-lifecycle.service.ts` | Evitar tope silencioso de usuarios | Mecánico posterior a 2.000 accesible o límite explícito |
| Notificaciones | `services/notifications.service.ts`, DTO, esquema y mapper correspondientes | Aceptar 204, adaptar query, mapear `tipo`/contexto y usar conteos | DTO real, 204 vacío, más de 100 avisos, no leídos y errores ajenos |
| Retry | `services/api/retry.ts` | Respetar `Retry-After`, cancelación y presupuesto global | Segundos/fecha/inválido; máximo acordado; escrituras sin retry automático |
| IDs | `services/inventory.service.ts`, `services/order-lifecycle.service.ts` y parsers relacionados | Rechazar conversión sin precisión | Límites seguros, valores inválidos y ningún ID transformado silenciosamente |
| Contratos y formularios | Gestión de repuestos/proveedores/presupuestos | Aplicar máximos publicados y validar respuestas completas | Cantidades, umbrales, observación y DTO inválidos |
| Navegación | Pruebas de rutas, guards y retorno | Probar pantallas reales después de cargar; recurso ajeno denegado | Mutación que desconecta panel falla; sin herramientas administrativas indebidas |
| Android | Pruebas de dispositivo | Deep links, retorno físico, sesión y cámara/galería | Evidencia en build identificado y dispositivo real |
| Dependencias/seguridad | `package.json`, lock, configuración Expo y CI, en fase autorizada | Preparar candidata compatible y revalidar | Instalación, tipos, lint, pruebas, exportaciones y evaluación actual de advisories |

**Correcciones autónomas**

Generación de sesión, readiness, rechazo de páginas inválidas, frontera, totales existentes, truncamientos, 204 de notificaciones, adaptación de query, retry y precisión de IDs.

**Dependencias backend**

- Integridad completa de cierre y remanentes.
- Garantía fuerte de identidad de creación de versión.
- Reserva diferida y confirmación fiable.
- Consistencia entre páginas si se exige snapshot.
- Recuperación distribuida independiente de la permanencia de la app abierta.

**Decisiones pendientes**

- D-1: conservar `false`.
- D-2: elegir versión base y acción de modificación.
- D-3: mantener precio manual salvo decisión de producto.
- D-4: no añadir consumo/liberación al móvil sin contrato aprobado.
- D-5/D-8: alcance de nuevas atenciones, capacidad y registro.
- Lectura global de presupuestos por mecánicos.
- Política de déficit físico frente a reservas.

No deben sustituirse fallos de integración por mocks más permisivos. Las nuevas pruebas deben fallar con el comportamiento defectuoso y pasar con la corrección futura.
