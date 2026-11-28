# Readiness al cierre de fase 3.7

## Cinco evaluaciones independientes

| Evaluación | Veredicto | Justificación y condición |
|---|---|---|
| Candidata frontend móvil | **PREPARADA LOCALMENTE** | Bandeja y fronteras legacy cerradas; suites y exports satisfactorios, sin nuevas advertencias |
| Preparación para QA dirigido | **GO CON CONDICIONES** | Puede comenzar el humo Android con fixtures tras provisionar toolchain/dispositivo; QA autenticado necesita cuentas/dataset y autorización de operaciones |
| Actualización Expo | **FAVORABLE CONDICIONADA** | Rama independiente validada, Doctor 20/20; se recomienda primer humo Android y revisión antes de autorizar integración |
| Aceptación de integración | **NO GO** | Sin ejecución autenticada real y con contratos/invariantes externos abiertos |
| Producción | **NO GO** | D-4/B-01..B-11, Android, aceptación de integración y advisories pendientes |

No se ha integrado Expo. La recomendación de integración es una decisión posterior revisable, no una acción realizada. Una actualización compatible de paquetes no acredita por sí sola un binario ni cierre de seguridad.

## Estado de pendientes anteriores, sin nueva auditoría integral

| Pendiente 3.6 | Cierre 3.7 |
|---|---|
| Bandeja Cliente ausente | Integrada y probada; 24/24 Firefox en ambas candidatas |
| CODEX-17 / IDs legacy | Fronteras reales reforzadas; alias decimal exacto conservado; IDs ambiguos rechazados; sin migración de datos inventada |
| Candidata Expo nacida de Victor antiguo | Sustituida para evaluación por rama desde cierre A/B; candidata anterior preservada |
| CODEX-16 | Sigue abierto: dos advisories raíz y 22 entradas moderadas por rama |
| CODEX-02/06/11 | Conservan límites documentados: no idempotencia global, snapshot ni identidad universal de intención |
| CODEX-18, Android e integración | Pendientes de entorno/cuentas/dispositivo reales; no se recertificó disponibilidad desplegada |
| Propagación de AbortSignal en loaders antiguos | Propuesta anterior conservada, sin refactorización transversal fuera de A/B |
| Retención/conciliación del diario | Sin borrado automático de incertidumbres; política externa pendiente |

## Comandos y evidencia final

`scripts/phase37-check.py` registra comando, cwd, salida real, fecha y duración; se ejecuta desde Victor y admite `--cwd` para comprobar el otro worktree. El índice de evidencia identifica cada ejecución final y distingue errores de DNS/cuota de fallos funcionales. Las reproducciones rojas son evidencia del defecto anterior, no pruebas verdes.

| Control | Victor | Expo |
|---|---|---|
| Código | `d0aee7c` | `f9d282f` |
| Jest | 122 suites / 1801 casos, salida 0 | Igual, salida 0 |
| Regresión | 85 / 1333, salida 0 | Igual, salida 0 |
| TypeScript | 0 errores, salida 0 | Igual |
| ESLint | 0 errores / 46 advertencias, salida 0 | Igual |
| Doctor | 19/20, salida 1 | 20/20, salida 0 |
| Export web y Android | Salidas 0/0 | Salidas 0/0 |
| Firefox real / HTTP simulado | 24 PASS, salida 0 | 24 PASS, salida 0 |
| npm audit completo | 22 moderadas, salida 1 | 22 moderadas, salida 1 |
| Android físico / autenticación desplegada | NOT_RUN / NOT_RUN | NOT_RUN / NOT_RUN |

## Integridad y restricciones

`backend-inicial.json` y `backend-final.json` verifican los 1027 registros originales, archivos agregados/eliminados y bits de escritura de archivos/directorios. La fuente declarada de la extracción es `9e4df5428d171be4b5c1ed507f2620ae7438e461`; la copia no tiene `.git`, por lo que no se inventa un HEAD backend.

Se comprueba Git y se conserva el historial de los cinco directorios de documentación anteriores. Victor no modifica sus paquetes, app.json ni `.env`; las actualizaciones de paquetes/plugin solo existen en la rama Expo. No hubo push, merge en Victor, rebase, migraciones, seeds, nuevas cuentas reales, escrituras contra APIs desplegadas o cambios en el código de otros equipos.

Los commits de aplicación son `38992d5` y `d0aee7c`; el commit exclusivo Expo es `f9d282f`. Los commits posteriores de Victor contienen documentación/evidencia. Para resolver el HEAD documental final: `git rev-parse Victor` y `git log --oneline f6c6036..Victor`. La ausencia de cambios pendientes y las referencias se comprueban al entregar; un documento no puede contener el hash de su propio commit.

Las exportaciones están bajo `/tmp`, con API loopback y variables de proceso; son artefactos de comprobación, no distribución de producción. El manifiesto de evidencia registra hashes de informes/logs/capturas y los hashes de exports/lock permiten identificar lo probado. No se borraron los worktrees candidatos ni se eliminó documentación anterior.
