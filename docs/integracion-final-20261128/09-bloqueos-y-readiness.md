# 09 — Bloqueos, riesgos y readiness

## Bloqueos vigentes (sin cambios por la integración)

| Bloqueo | Estado | Responsable |
|---|---|---|
| Tickets B-01 a B-11 (`docs/auditoria-backend-readonly/10-tickets-segundo-anio.md`) | **Abiertos**: sin evidencia de resolución de los responsables. No se implementó ninguno en el frontend | Equipos de microservicios |
| Integridad de inventario (B-01..B-09: conciliación, reserva, consumo, liberación, concurrencia) | Abierto | MS3 |
| Integración autenticada | Sin cuentas QA ni ejecución contra la Gateway real; Firefox usa fixtures locales | Liderazgo + backend |
| Android físico | No verificado: solo exportaciones de bundle; faltan dispositivo, ADB, Java y SDK | Equipo móvil |
| Vulnerabilidades residuales | 22 moderadas (glob, minimatch), 0 altas/críticas; sin corrección compatible con SDK 58 | Seguimiento upstream |
| Consistencia distribuida | Operaciones entre MS2/MS3/MS4 sin garantías transaccionales acreditadas | Backend |

No se movió lógica de negocio del backend al frontend para ocultar estos problemas.

## Riesgos nuevos o precisados en la integración

| Riesgo | Detalle | Mitigación / criterio |
|---|---|---|
| `getAdminSummary()` y `getNotices()` (Javier) | Sin consumidor en la UI; `getAdminSummary` lee solo la primera página de `/ordenes`, `/vehiculos` y `/presupuestos` | No conectarlos a la UI sin paginar con `getAllMs2Pages`/`readArrayPage` |
| `/presupuesto` Cliente sin `id` (Juan) | Consulta el presupuesto de cada orden hasta encontrar uno (N solicitudes secuenciales) | Aceptable con pocas órdenes; revisar si MS3 ofrece una consulta por cliente |
| Proxy `frontend-movil.inf.uct.cl` | Autorizado en `AUTHORIZED_PROXY_ORIGINS`; depende del nginx de Kubero | Validar en un despliegue autorizado (05) |
| Arranque con `restoreSession` | Una caída de `/auth/me` al abrir la app cierra la sesión guardada | Comportamiento de Javier (seguridad > comodidad); vigilar en QA con red lenta |
| `web.output: single` | Cambia la exportación web (un único `index.html`) | Firefox 24 + 11 PASS; el servidor de fixtures y nginx usan fallback a `index.html` |
| `RoleStack.tsx` sin uso | Código muerto conservado por procedencia | Puede retirarse en una revisión con Develop |
| Carrera BiDi intermitente | Solo en el harness, no en la app | Repetir la ejecución; queda registrada aparte en el harness nuevo |

## Criterios para QA dirigido

GO condicionado a:

1. Revisión de esta rama (10) por al menos un integrante de cada equipo cuyo código se adaptó
   (Juan: C-05/C-08/C-09; Leonardo: C-10; Javier: C-01/C-12/C-17/C-18).
2. Cuentas QA por rol y datos de prueba en la Gateway (`docs/auditoria-backend-readonly/06-plan-cuentas-qa.md`).
3. Ejecutar el plan de `docs/cierre-fase-3-7/07-plan-validacion-final-qa.md` sobre el SHA de esta rama,
   añadiendo: panel Cliente/Mecánico real, presupuesto Cliente sin `id`, sesión expirada y web en Kubero vía proxy.
4. Registrar SHA, hash del export/APK, dispositivo y red en cada sesión.

## Veredictos

| Ámbito | Veredicto | Fundamento |
|---|---|---|
| Integración de ramas | **COMPLETA** | 02 |
| Preservación de contribuciones | **COMPLETA** | 03, 04, 08 |
| Estabilidad local | **GO** | 07 |
| Compatibilidad Expo | **GO** | 06 |
| Android físico | **NO VERIFICADO** | sin dispositivo ni toolchain |
| QA dirigido | **GO condicionado** | criterios anteriores |
| Integración autenticada | **NO ACEPTADA** | sin evidencia contra la Gateway real |
| Producción | **NO GO** | B-01..B-11 abiertos; inventario y consistencia sin acreditar |
