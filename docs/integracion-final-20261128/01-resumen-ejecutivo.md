# Fase 4 — Integración final de ramas del frontend móvil (2026-11-28)

## Resultado

Rama candidata: **`integracion/final-tallerconnect-20261128`** (worktree
`../TallerConnect-integracion-final-20261128`). Base: Victor `ec3ad0b`.
Respaldo: `checkpoint/pre-integracion-final-20261128` → `ec3ad0b`.
No se hizo push ni se modificó ninguna rama original.

| Paso | Commit | Contenido |
|---|---|---|
| Merge Develop | `30f15bd` | origin/Develop `128abcb` (Juan, Leonardo, Javier; incluye Juan, Javier, main, integracion/unificacion, seguridad/dependencias) |
| Merge Leo | `7dd6117` | origin/Leo `b35ffa6` (publicado 11:27, después del mapa) |
| Merge Kubero | `049e47d` | origin/deploy/kubero-frontend `73948df` + prueba `deploy-config.test.ts` |
| Merge Expo | `87f64f8` | estabilizacion/expo-58.1-fase-3-7 `f9d282f` (SDK 58.1) |
| Correcciones | `b5f495d`, `eee57d6`, `1ca226d` | Verificador de bundle; harness Firefox de Develop |
| Documentación | este commit | `docs/integracion-final-20261128/` |

## Estado inicial → final

| Medida | Victor `ec3ad0b` | Integración (HEAD final) |
|---|---:|---:|
| Jest (suites / pruebas) | 122 / 1801 | **140 / 2007**, 0 fallos |
| Regresión | 85 / 1333 | **89 / 1412**, 0 fallos |
| TypeScript | 0 errores | 0 errores |
| ESLint | 0 errores / 46 avisos | 0 errores / 46 avisos (ver 07) |
| Expo Doctor | 19/20 | **20/20** |
| Export web / Android | PASS | PASS / PASS |
| Firefox fixtures (fase 3.7) | 24 PASS | **24 PASS** |
| Firefox contribuciones Develop | — | **11 PASS** (nuevo) |
| Verificación de bundle (Javier) | — | PASS |
| npm audit | 22 moderadas, 0 altas | 22 moderadas, 0 altas (sin cambio) |
| Backend 1027 SHA-256 | OK | OK, sin altas/bajas/permisos de escritura |

## Hallazgos que requirieron decisión técnica

1. **origin/Leo avanzó durante la fase** (`128abcb` → `b35ffa6`): se integró.
2. **Validación de Gateway (Javier) vs despliegue Kubero**: la validación estricta
   rechazaba `https://frontend-movil.inf.uct.cl/api` y habría roto la app web
   publicada al cargar. Se agregó una lista explícita de orígenes de proxy.
3. **`expireSession` (Javier) no invalidaba la generación de sesión** de Victor:
   corregido con prueba y mutación (04, C-18).
4. **RoleStack** (Develop) duplicaba el retorno y lo enviaba siempre al inicio;
   estaba superado por el BackButton de AUD-02 (Victor). Se conservó el archivo sin uso.
5. **Verificador de bundle** fallaba por un literal de Metro del runtime de Expo
   (falso positivo, también en 58.0.26); se descontó solo ese literal exacto.
6. **Contradicciones entre pruebas** (vehículos con IDs en texto, presupuesto sin
   `id`, URL de producción): resueltas según contrato y documentadas en 04.

## Veredictos

| Ámbito | Veredicto |
|---|---|
| Integración de ramas | **COMPLETA**: todas contenidas salvo `chore/expo-58.1` (sustituida, con evidencia) |
| Preservación de contribuciones | **COMPLETA**, con 12 adaptaciones de pruebas justificadas y ninguna prueba eliminada (04) |
| Estabilidad local | **GO** |
| Compatibilidad Expo | **GO** (SDK 58.1, doctor 20/20, sin cambio de SDK) |
| Android físico | **NO VERIFICADO**: solo exportaciones; faltan dispositivo, ADB y SDK |
| QA dirigido | **GO condicionado** (09) |
| Integración autenticada | **NO ACEPTADA**: sin cuentas QA ni pruebas contra Gateway real |
| Producción | **NO GO**: B-01..B-11 abiertos, inventario/consistencia sin evidencia |
