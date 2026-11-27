# Propuesta de actualización de dependencias de Expo

**Estado:** PROPUESTA. No se aplicó; requiere autorización.

## Evidencia

Comandos de solo lectura ejecutados el 2026-11-26:
- `npx expo install --check`
- `npx expo-doctor`: «7 packages out of date», con 1 check fallido.

El 2026-11-24 Expo Doctor daba 20/20 tras `3704c78`. Las versiones esperadas cambiaron porque Expo publicó versiones nuevas del SDK 58 después de esa fecha. El proyecto no cambió.

| Paquete | Instalado | Esperado SDK 58 | Tipo | Uso en el proyecto | Motivo del aviso | Riesgo de mantener | Riesgo de actualizar | Dependientes |
|---|---|---|---|---|---|---|---|---|
| `expo` | 58.0.26 | ~58.1.0 | **Minor** | Núcleo: CLI, módulos, export | Hay una versión menor nueva del SDK 58 | Medio: Expo Go y EAS esperan la versión menor del SDK vigente | Medio: puede alinear subdependencias (`@expo/*`), por lo que hay que regenerar el lock | Todos los `expo-*` |
| `expo-router` | 58.0.32 | ~58.0.33 | Patch | 38 archivos de `src`; navegación y tipos de rutas | Parche publicado | Bajo | Bajo-medio: AUD-01 y AUD-02 dependen de cómo resuelve los grupos. Las pruebas `navigation-deep-links` y `route-registry` lo detectarían | `@expo/ui` y `expo-glass-effect` (deduplicados) |
| `expo-image` | 58.0.18 | ~58.0.19 | Patch | 1 archivo | Parche | Bajo | Bajo | — |
| `@expo/ui` | 58.0.29 | ~58.0.30 | Patch | Sin import directo (lo usa expo-router) | Parche | Bajo | Bajo | expo-router |
| `expo-glass-effect` | 58.0.5 | ~58.0.6 | Patch | Sin import directo (lo usa expo-router) | Parche | Bajo | Bajo | expo-router |
| `expo-splash-screen` | 58.0.14 | ~58.0.15 | Patch | Plugin en `app.json` | Parche | Bajo | Bajo: revisar la pantalla de inicio en Android | — |
| `jest-expo` | 58.0.15 | ~58.0.16 | Patch (dev) | Preset de Jest | Parche | Bajo | Bajo-medio: puede cambiar mocks o transformaciones. La suite de 1610 pruebas lo detectaría | Toda la suite |

No se verificó el detalle de los cambios de cada versión. Los enlaces a los changelogs que entrega Expo Doctor están en su salida (`packages/<paquete>/CHANGELOG.md`, rama `sdk-58`). Hay que revisarlos antes de aprobar.

## Procedimiento propuesto (un solo commit, en una rama aparte)

1. `git switch -c chore/expo-58.1` desde `Victor`.
2. `npx expo install --fix`: ajusta solo los 7 paquetes a las versiones esperadas.
3. `npm ci` limpio. Ejecutar `npm test`, `npm run test:regression`, `npm run typecheck`, `npm run lint`, `npx expo-doctor` (se espera 20/20) y las exportaciones web y Android.
4. Probar a mano en web: deep links y recarga de `/ordenes/:id` con cada rol (AUD-01) y el botón «Atrás» (AUD-02).
5. Si algo falla, se descarta la rama. `Victor` no se toca.

## Recomendación

Actualizar los 7 paquetes juntos en el commit independiente descrito arriba, una vez aprobado. No mezclarlos con cambios funcionales. El único paquete con cambio *minor* es `expo`, y es el que justifica revisar su changelog.
