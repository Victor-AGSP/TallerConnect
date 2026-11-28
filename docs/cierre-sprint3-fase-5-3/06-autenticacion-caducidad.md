# 06 — Autenticación, sesión y caducidad (SCRUM-144)

Contrato MS1 (backend 9e4df54, `services/ms1_auth/config.py`): `JWT_EXPIRE_MINUTES = 60` por defecto; bloqueo tras 5 fallos consecutivos durante 15 minutos (`LOGIN_MAX_INTENTOS`, `LOGIN_BLOQUEO_MINUTOS`). Por eso el runner hace un único login por rol y no reintenta.

## Resultados HTTP reales

| ID | Caso | Tipo | HTTP | Resultado |
|---|---|---|---|---|
| AUTH-*-01/02 | Login normal y `/auth/me` de los tres roles | Autenticación efectiva | 200 | PASS: `roles[0]` = `cliente` / `mecanico` / `administrador`, coherente con `auth.mapper.ts` (usa el primer rol y lo valida contra `ROLES`) |
| SES-06-* | Claims del JWT: `exp`, `roles`, `sub` (sin `iat`) | Formato | — | PASS: TTL ≈ 3600 s (calculado como `exp` − hora local del login, porque MS1 no emite `iat`) |
| SES-01 | Token sintácticamente inválido en `/auth/me` | Rechazo de token inválido | 401 | PASS |
| SES-02 | Token real con la firma alterada en `/ordenes` | Rechazo de token manipulado | 401 | PASS |
| SES-03 | Token real con `exp` reescrito al pasado (firma ya no válida) | Caducidad **simulada** | 401 | PASS. No demuestra caducidad real: el rechazo puede deberse a la firma |
| SES-04 | Sin cabecera `Authorization` | Sin credenciales | 401 | PASS |
| SES-05 | `/auth/me` con cada token | Aislamiento entre usuarios | 200 | PASS: tres identidades distintas |
| SES-07a | Token real del Cliente, emitido 19:18:51 UTC | Antes de `exp` | 200 | PASS |
| SES-07b | **El mismo token**, 20:19:52 UTC (`exp` + 60 s), `/auth/me` (MS1) | **Caducidad natural real** | 401 | PASS |
| SES-07c | El mismo token, `/ordenes` (MS2) | Caducidad natural real | 401 | PASS |

Evidencias: `evidencias/qa-autenticado/qa-autenticado-resultados.csv` y `evidencias/qa-autenticado/qa-caducidad-natural.csv`. El token se mantuvo solo en la memoria del proceso; no se modificaron tokens, cuentas, relojes ni configuración del servidor.

## Comportamiento del frontend (pruebas simuladas, Jest)

| Aspecto | Prueba | Resultado |
|---|---|---|
| Tratamiento de HTTP 401 | `src/__tests__/interceptors.test.ts`: «coordina el cierre de sesión ante un HTTP 401 en ruta protegida»; 403 no cierra sesión; 401 de `/auth/login` no cierra sesión | PASS |
| Expiración en el frontend | `__tests__/auth-session.test.tsx`: «al expirar la sesión invalida la generación de las solicitudes en vuelo» y «al expirar la sesión elimina credenciales y guía al usuario a reautenticarse» | PASS |
| Generación de sesión y respuestas tardías | `__tests__/auth-phase35.test.ts`: «un 401 tardío de A no borra la sesión B»; «un perfil anterior no prepara al usuario nuevo» | PASS |
| Limpieza de estado local | `auth-session`, `auth-logout`, `auth-storage`: borrado de SecureStore, logout que invalida un login pendiente | PASS |
| Sin regreso al login ni a otra cuenta | `back-navigation-unified`: tras iniciar sesión `canGoBack()` es falso; fallback de otro rol ignorado | PASS |

## Distinción solicitada

- **Rechazo de token inválido**: demostrado (SES-01, SES-02, SES-04).
- **Caducidad natural de un token real**: demostrada (SES-07a/b/c), en MS1 y MS2.
- **Caducidad simulada**: SES-03 y las pruebas Jest; se presentan como simuladas.
- **Expiración de sesión en el frontend tras un 401 real en el dispositivo**: no observada en Android; acreditada solo con pruebas simuladas. Si se quiere evidencia física: iniciar sesión en Expo Go, dejar la app abierta más de 60 minutos y pulsar «Ver mis vehículos» en Mi taller (dispara un GET con el token caducado); debe volver al login (sin conservar datos de la sesión anterior).

Veredicto: SCRUM-144 cumple su título (sesión real y caducidad auditadas) y puede cerrarse técnicamente, con la limitación indicada.
