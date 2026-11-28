# 12 — Pendientes reales

## Requieren una persona con el teléfono (guía `13-guia-manual-exacta-android.md`)

| Ticket | Falta exactamente | Paso de la guía |
|---|---|---|
| SCRUM-228 | Repetir el recorrido Cliente con la navegación corregida | 1 |
| SCRUM-195 | Revisión en pantalla compacta (incluido el inventario del Mecánico) | 4 |
| SCRUM-194 | Teclado nativo en el motivo de rechazo con presupuesto enviado de fixture, sin confirmar | 3 y 6 |
| SCRUM-164 | Captura inspeccionable de la lista de evidencias y de la fotografía abierta | 5 |
| SCRUM-226 | Captura del error MS4 **simulado** en Android | 6 |
| SCRUM-165 | Regresión Android SDK 58 con los tres roles | 7 |

## Requieren una decisión o un dato que no tiene el equipo móvil

| Ticket | Pendiente | Responsable |
|---|---|---|
| SCRUM-187 | El dataset real no tiene vehículos con nulos y crear uno está prohibido: hace falta un vehículo QA con nulos (backend) o autorizar extender el fixture local | Responsable del proyecto / backend |
| SCRUM-203 | Aceptar o no la interpretación (ver abajo) | Responsable del proyecto |
| SCRUM-147 | Constancia del escalamiento del 503 de storage (destinatario, fecha, respuesta). El servicio ya funciona | Quien escaló |
| SCRUM-161 | Evidencia de coordinación de correcciones prioritarias con el equipo | Equipo |
| SCRUM-167 | Acta de defectos y checklist final acordados con el equipo | Equipo |

No se inventaron acuerdos, escalamientos ni aceptaciones para estos tickets.

## SCRUM-203 — explicación para el responsable

Escaneo **sin filtros** del export Android de integración (`evidencias/scrum-203-escaneo-sin-filtros.json`, 29 archivos, incluido el bytecode Hermes):

- Un único literal local: `http://localhost:8081/`, constante `FALLBACK_URL` de `node_modules/expo/build/utils/getDevServer.native.js` (Expo 58.1.0). Lo usan `buildUrlForBundle.native.js` y `dom/base.js` solo en la rama `process.env.NODE_ENV !== 'production'`; en el build exportado esas ramas no se ejecutan, pero el módulo y su constante quedan en el bytecode.
- La URL activa de la API es `EXPO_PUBLIC_API_URL` → `ENV.API_URL` → `baseURL` de `apiClient` (`src/config/env.ts`, `src/services/api/client.ts`); el Gateway oficial aparece en el bundle exportado y `env-config.test.ts` cubre su resolución. Las consultas reales de esta fase las hizo el runner, no la app, por lo que no demuestran por sí solas el destino del cliente HTTP en el dispositivo; la observación Android del usuario (datos reales cargados) es coherente con el Gateway institucional.
- El export web contiene además dos fallbacks internos no relacionados con la API: `axios` (`'http://localhost'` cuando no existe `window`) y `expo-linking` (`hostname:'localhost'` al parsear rutas).
- `scripts/verify-integration-build.mjs` ya descuenta `http://localhost:8081` como excepción; esa lista blanca es previa a esta fase y no se modificó.

Interpretación propuesta: el requisito se cumple si se entiende como «ninguna URL local configurada o usada por la app»; **no** se cumple literalmente («ninguna URL local aparece»). Generar un artefacto literalmente conforme exigiría parchear `node_modules`, actualizar Expo o reescribir el bundle, todo fuera del alcance autorizado. El ticket permanece PARCIAL hasta que el responsable decida.

## Mejoras detectadas y no aplicadas

- `src/components/layout/RoleStack.tsx` no tiene consumidores y define un segundo sistema de retorno («‹ Volver» en `headerLeft`). Se propone eliminarlo con autorización.
- El inventario del Mecánico anida un `SafeAreaView` superior (pestañas) y el `SafeAreaView` del `AppScreen` interno: en un teléfono con notch puede duplicarse el margen superior. Se verificará en SCRUM-195 antes de tocarlo.
- `OrderDetailScreen` y `VehicleDetailScreen` anidan un `ScrollView` vertical dentro del de `AppScreen` (preexistente).
- Dentro del inventario, con una ficha de proveedor abierta, «‹ Atrás» sale de la pantalla en lugar de volver a la lista de proveedores (para eso está «Volver a proveedores» o la pestaña). Comportamiento previo conservado.

## APK (Juan)

SCRUM-143, SCRUM-141 y SCRUM-215 no se tocaron. Si el APK se construye desde un commit anterior a `8a97a9a`, no incluirá la navegación unificada y deberá regenerarse cuando esta rama se integre en `main` para representar la versión candidata.
