# Fase 3.7 — Cierre del frontend y candidatas QA

Alcance: cerrar pendientes autónomos del móvil, sin repetir la auditoría integral. Entrada comprobada: `Victor@f6c60366e4bddce9337a40c2191932594d9b6396`, árbol limpio. Se validaron el manifiesto de evidencia 3.6 y los 1027 hashes del backend congelado. Los cuatro controles iniciales reprodujeron 119 suites/1763 pruebas, regresión 82/1295, tipos sin errores y ESLint 46 advertencias.

| Hito | Resultado / commit |
|---|---|
| A: bandeja Cliente | `38992d5`: pantalla, ruta, acceso desde inicio, conteos, lectura individual/global, filtros y recursos asociados |
| B: IDs antiguos | `d0aee7c`: rechazo de IDs ambiguos/inseguros en rutas y mappers reales; alias de campos conservados solo con ID decimal exacto |
| C: candidata Expo | `f9d282f171a57452c8237ea9e1f80f4ef3519933`, rama `estabilizacion/expo-58.1-fase-3-7`, base `d0aee7c` |
| Candidata anterior | `chore/expo-58.1@7c002ae` preservada, sin integración ni modificación |
| D: dependencias | Ambas ramas: 22 entradas moderadas, dos advisories raíz, 55 paths afectados; no se aplicaron overrides mayores |
| E/F: Android y QA | Guía Arch reproducible, métodos diferenciados, matriz por rol y bloqueos explícitos |

La reproducción web inicial obtuvo 23 PASS y un FAIL real en el acceso a notificaciones. Después de la integración, **Victor y Expo obtienen 24/24 PASS** con Firefox real y HTTP de fixtures en loopback. Se observaron los PATCH 204 individual/global. No se usaron identidades, tokens ni datos reales.

| Control sobre cada candidata | Victor `d0aee7c` | Expo `f9d282f` |
|---|---|---|
| Jest completo | 122 suites / 1801 pruebas; salida 0 | 122 / 1801; salida 0 |
| Regresión | 85 suites / 1333 pruebas; salida 0 | 85 / 1333; salida 0 |
| TypeScript | 0 errores; salida 0 | 0 errores; salida 0 |
| ESLint | 0 errores / 46 advertencias; salida 0 | 0 errores / 46 advertencias; salida 0 |
| Expo Doctor | 19/20; salida 1, siete desalineaciones | 20/20; salida 0 |
| Export web / Android | Salidas 0 / 0 | Salidas 0 / 0 |
| Firefox con fixtures | 24 PASS, sin errores de consola ni destinos externos | Igual |
| npm audit completo | 22 moderadas; salida 1 | 22 moderadas; salida 1 |

Los resultados y comandos están en [evidencias](evidencias/README.md). En Expo, las primeras ejecuciones de Jest y Android fallaron por cuota de `/tmp`; no se presentan como verdes. Se conservan esos logs y las repeticiones satisfactorias, usando cachés/temporales del workspace. Se eliminó solo la caché npm creada por esta fase, sin borrar dependencias, artefactos ni evidencia. `npm ci` finalizó con salida 0 y lock congelado. La política npm bloqueó dos scripts de instalación; sus binarios de tooling cargaron correctamente después.

No se ejecutó Android en dispositivo: faltan ADB, compilador Java y SDK Android; la consulta USB autorizada no mostró un Android. Las exportaciones son bundles, no APK/AAB ni prueba nativa. Tampoco se ejecutó integración autenticada contra servicios desplegados.

| Evaluación | Veredicto |
|---|---|
| Candidata frontend móvil | Preparada localmente para comenzar QA |
| QA dirigido | GO con condiciones de entorno/dataset y límites de fixtures |
| Actualización Expo | Recomendación favorable condicionada al primer humo Android y revisión de integración; rama lista para esa evaluación |
| Aceptación de integración | NO GO |
| Producción | NO GO |

D-1 permanece deshabilitada. D-4 y B-01 a B-11 siguen abiertos y pertenecen a sus equipos. No se implementó consumo/liberación automática, migraciones, seeds, cuentas de producción, escrituras desplegadas ni cambios de backend/gateway/Kubero. No se modificó `.env`, no se hizo push y Expo no se integró en Victor. Los commits documentales posteriores contienen estos entregables y no alteran el código validado.
