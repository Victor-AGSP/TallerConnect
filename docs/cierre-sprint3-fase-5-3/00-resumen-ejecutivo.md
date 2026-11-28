# 00 — Resumen ejecutivo, fase 5.3

Fecha: 28-11-2026. Rama `fix/sprint3-qa-navegacion-fase-5-3`, creada desde `origin/main` `5a64b61b8bcfd69bf0cdd6a1fe96b13dcb7cd8ab` (CI 46173950067 `success`), en el worktree `/home/victor/Documents/Proyectos/TallerConnect-fase-5-3`. `main` no avanzó durante la fase. Sin push ni merge.

## Resultado

| Área | Resultado |
|---|---|
| Navegación | Patrón único «‹ Atrás» arriba a la izquierda, fuera del contenido desplazable, en las 26 rutas secundarias; 6 rutas inconsistentes corregidas y el inventario del Mecánico reordenado. Suite nueva 54/54 (37 fallan sin la corrección); Firefox móvil 20/20 |
| QA autenticado real | 58/58 PASS con Cliente, Mecánico y Administrador; solo `POST /auth/login` y GET |
| Caducidad | Natural observada: el mismo token pasa de 200 a 401 tras `exp` (TTL 3600 s) |
| MS4 | Listado, permisos, enlace firmado y descarga 206 `image/png` correctos para los tres roles; el 503 histórico ya no se reproduce |
| Presupuesto aprobado | Orden 1: $52.000, cantidad 1,5, aprobado 15-11-2026; coincide con lo observado en Android |
| Validación | Jest 145/2119 (vigentes 143/2087, archivadas 2/32), regresión 89/1412, tsc 0, lint 0 errores/47 advertencias (igual que la base), Doctor 20/20, exports Android y web, todo con exit 0 |
| Cumplimiento | 98/112 = **87,50 %** (antes 92/112 = 82,14 %) |

## Commits

| SHA | Mensaje |
|---|---|
| 8a97a9a | fix(navigation): unificar boton Atras en pantallas secundarias |
| 7968ee8 | test(qa): automatizar consultas autenticadas y permisos por rol |
| (este) | docs: consolidar evidencias QA y actualizar cumplimiento sprint 3 |

## Qué se ejecutó dónde

- **Sobre `main` 5a64b61** (worktree desacoplado temporal): lint base y la suite nueva para demostrar el defecto (17/54).
- **Sobre la rama**: corrección, todas las validaciones, el navegador y el runner QA. El runner no usa el código de la app; sus consultas no dependen de la rama.
- **Observación Android del usuario** (15:28–15:31): sobre `main`, antes de la corrección. Manual informada; las 12 capturas no están en este equipo.

## Tareas

- Cerradas técnicamente (6): SCRUM-158, 144, 221, 206, 148, 156.
- Siguen pendientes (14): 164, 165, 187, 194, 195, 226, 228 (Android); 147, 161, 167 (coordinación/escalamiento); 203 (decisión del responsable); 141, 143, 215 (APK de Juan, excluidas).

## Integridad y seguridad

- Backend de solo lectura: 1027/1027 hashes y metadatos idénticos antes y después.
- Ramas `main`, `Victor`, `Develop`, `integracion/final-tallerconnect-20261128`, `fix/sprint3-cierre-pendientes-fase-5-1`, `chore/expo-58.1`, `estabilizacion/expo-58.1-fase-3-7`, `checkpoint/estable-2026-11-24` y las remotas `Juan` y `Javier` en el mismo SHA que al inicio. `origin/Leo` avanzó de `db83b0a` a `1d6749f` (avance rápido; commit de LeonardoPlaceres de las 17:15 -03:00, «Registrar estructura de lista de evidencias MS4»): es trabajo de su autor, no de esta fase. `origin/main` sigue en 5a64b61.
- Escrituras remotas: solo 7 `POST /auth/login` (2 ejecuciones × 3 roles + 1 de caducidad), autorizadas. Ningún POST/PUT/PATCH/DELETE más.
- Las contraseñas se introdujeron con `read -s` en una terminal del usuario, se guardaron en un archivo 0600 fuera del repositorio, ya eliminado, y no aparecen en código, logs, evidencias ni commits. No se registraron JWT, cabeceras `Authorization` ni URL firmadas completas.

## Índice

`01` inventario · `02` correcciones · `03`–`05` QA por rol · `06` sesión · `07` MS4 · `08` consolidación · `09` validaciones · `10` matriz · `11` cierres Jira · `12` pendientes · `13` guía Android · `evidencias/` (manifiesto en `evidencias/SHA256SUMS.txt`).
