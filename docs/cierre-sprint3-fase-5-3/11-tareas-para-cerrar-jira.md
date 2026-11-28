# 11 — Tareas que pueden cerrarse en Jira

Propuesta para el responsable; Jira no se modificó. Estado técnico en `10-matriz-112-actualizada.csv`.

| Ticket | Título | Evidencia principal | Comentario sugerido para Jira |
|---|---|---|---|
| SCRUM-158 | Revisar rutas reales y autenticación con cuentas de prueba | `03`–`05`, QA 58/58 | Login y `/auth/me` de los tres roles; GET por rol a MS1–MS4 con contratos y permisos 403/404 verificados el 28-11-2026 |
| SCRUM-144 | Auditar sesión real y caducidad de autenticación | `06` | TTL 3600 s; token inválido, manipulado y ausente → 401; caducidad natural observada (200 → 401 tras `exp`) en MS1 y MS2; frontend cubierto por pruebas simuladas |
| SCRUM-221 | Comprobar presupuesto aprobado en consulta real | `03`, PRE-CLI-02 | Presupuesto 1, orden 1: versión 1 aprobada, $52.000 = 25.000 + 1,5 × 18.000, aprobado 15-11-2026; coincide con la pantalla |
| SCRUM-206 | Revisar respuesta GET evidencias con cuenta autorizada | `07` | 200 con estructura MS4 válida para los tres roles en la orden 1 |
| SCRUM-148 | Verificar GET evidencias y permisos de consulta con cuentas de prueba | `07` | Cliente: 2 visibles y 404 en la interna; Mecánico y Administrador: 3; sin token 401 |
| SCRUM-156 | Consolidar evidencias de pruebas reales por los tres roles | `08` | Matriz por rol con categorías separadas |

Total: 6 tareas. No se proponen cierres para SCRUM-164 (falta captura inspeccionable de la visualización), las tareas Android (165, 187, 194, 195, 226, 228), las de coordinación o escalamiento (147, 161, 167), SCRUM-203 (requiere decisión) ni las del APK (141, 143, 215).

La mejora de navegación no es un ticket: puede citarse como comentario en SCRUM-228 («navegación Atrás unificada en 8a97a9a; pendiente repetir en Android»).
