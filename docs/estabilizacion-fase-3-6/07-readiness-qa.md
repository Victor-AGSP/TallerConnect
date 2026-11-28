# Readiness de la candidata

Código candidato: **Victor@36701dc**. El commit de documentación que contiene este informe agrega evidencia y herramientas, sin modificar más código de la aplicación. El SHA de código y sus seis commits se registran en `evidencias/repositorio-final.json`; el HEAD de entrega se obtiene con `git rev-parse HEAD` y su commit documental con `git log -1 -- docs/estabilizacion-fase-3-6/` (un archivo no puede contener el hash de su propio commit).

| Control final | Resultado | Salida | Evidencia |
|---|---|---:|---|
| Jest completo | 119 suites, 1763 pruebas satisfactorias | 0 | `final-jest.log/json` |
| Regresión | 82 suites, 1295 pruebas satisfactorias | 0 | `final-regresion.log/json` |
| TypeScript | Sin errores | 0 | `final-tipos.log/json` |
| ESLint | 0 errores, 46 advertencias | 0 | `final-lint.log/json` |
| Expo Doctor | 19/20, siete paquetes desalineados | **1** | `final-doctor.log/json` |
| Export web | Satisfactoria | 0 | `final-web.log/json` |
| Export Android | Satisfactoria; no es compilación APK/AAB | 0 | `final-android.log/json` |
| Firefox local | 23 PASS, 1 BLOCKED; cero errores/solicitudes externas | 0 del harness | `web/result.json` |
| Android dispositivo | No ejecutado | — | Pendiente |
| Integración autenticada desplegada | No ejecutada | — | Pendiente |
| Backend SHA-256 al cierre | 1027 registros, sin cambios ni bits de escritura | 0 | `backend-final.json` |

Las exportaciones usan variables de proceso locales explícitas y `EXPO_NO_DOTENV=1`. Tienen HTTP real del frontend contra fixtures loopback y los flags mock/demo desactivados. Son artefactos de verificación, no builds de distribución ni configuración propuesta para un dispositivo físico o producción. No se cargan credenciales reales en los artefactos.

Jest y sus adaptadores de transporte simulan los contratos; no prueban persistencia remota. El navegador sí ejecutó JavaScript y navegación reales, pero contra servidor simulado. La exportación Android solo verifica el bundle. Se mantienen estas categorías separadas en cualquier comunicación de aceptación.

## Tres decisiones independientes

| Dimensión | Decisión | Condiciones |
|---|---|---|
| QA dirigido | **GO CON CONDICIONES** | Usar entorno aislado, identificar SHA, conocer IDs legacy y bandeja Cliente pendiente; tratar estados inciertos como tales; no certificar inventario con fixtures |
| Aceptación de integración | **NO GO** | Faltan cuentas/dataset QA, aislamiento real por identidad, permisos, CORS/cabeceras, persistencia y recuperación contra servicios reales |
| Producción | **NO GO** | D-4/B-01..B-11, dependencias, Android, disponibilidad y aceptación de integración siguen abiertos |

## Trabajo de QA y responsables

1. **MS1/QA:** cuentas sintéticas de dos Clientes, dos Mecánicos y un Administrador; perfil correcto, cambio de sesión, 401 vigente/antiguo y 403; aislamiento de destinatario y marcado/conteos de notificaciones. Resolver alcance de la bandeja Cliente antes de exigir su recorrido visual.
2. **MS2/MS3/QA:** 503 antes/después de persistir, respuesta perdida, 409 incompatible y borrador concurrente; recuperar pendiente tras recarga y nueva sesión autorizada. Comparar hechos y aplicación; ningún aviso visual sustituye al estado autoritativo.
3. **MS2/MS3/negocio:** D-4 y tickets B-01..B-09; P/R/A, consumo, remanentes, déficit, modificaciones y cierre/cancelación concurrente. El móvil no añadirá automatismos de inventario.
4. **MS4/QA:** aislamiento y captura/URLs firmadas, compensación incierta B-10 y desempate B-11. Probar con el mismo binario y cuentas de QA.
5. **Móvil/QA:** dispositivo Android, SecureStore tras reinicio, cancelación, memoria y listados grandes; cámara/galería, enlaces y retorno físico. Proponer corrección autorizada de IDs legacy y propagación de señales en loaders antiguos.
6. **Infraestructura/liderazgo:** ventana estable, digests/migraciones/configuración efectiva, criterios de aceptación y gestión de vulnerabilidades. Reevaluar Expo según el procedimiento separado antes de integrar.

## Evidencia reproducible y cierre de integridad

Los comandos y códigos de salida están en los JSON individuales. Las salidas rojas y las mutaciones son fallos **esperados** que reproducen defectos o limitaciones; no se contabilizan como pruebas satisfactorias del producto. Los intentos de harness erróneos se identifican expresamente en revisión y validación web.

`scripts/phase36-check.py backend-final` vuelve a comprobar cada digest del manifiesto backend, el conjunto de archivos y los bits de escritura de archivos/directorios. El manifiesto excluye únicamente su propio archivo. `AUDIT_SOURCE.txt` identifica el commit de extracción `9e4df5428d171be4b5c1ed507f2620ae7438e461`; la copia no contiene `.git`, por lo que su procedencia se acredita mediante esa declaración y el manifiesto conservado, no mediante un HEAD backend inventado.

Se verifican historial y diff final, ausencia de cambios en dependencias/configuración y preservación de los cuatro directorios de auditorías previas. Los scripts, informes, logs y capturas nuevos son los únicos artefactos añadidos junto con las correcciones y pruebas. El manifiesto de evidencia permite comprobar su integridad. No se hace push ni se modifica una referencia remota.
