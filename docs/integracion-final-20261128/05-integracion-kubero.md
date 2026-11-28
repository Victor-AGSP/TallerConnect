# 05 — Integración de la configuración Kubero

Origen: `origin/deploy/kubero-frontend` `73948df` (`e07be21` despliegue Expo web,
`5032a7f` proxy inverso, `2ca93d3` merge de origin/Victor ya contenido, `73948df` dominio
frontend-movil). Ancestro común con la integración: `24bfbbe`. Diferencia efectiva: 5
archivos. Se usó un **merge real** (`049e47d`, sin conflictos) para conservar la procedencia;
no arrastra cambios históricos fuera de esos archivos.

## Estado por componente

| Componente | Estado | Configuración preservada |
|---|---|---|
| `Dockerfile` | Pendiente → **incorporado** | `node:24-bookworm-slim`, `npm ci --no-audit --no-fund`, `expo export --platform web`, `test -f dist/index.html`; imagen `nginx/nginx-unprivileged:stable-alpine` en 8080 |
| Variables `EXPO_PUBLIC` del build | Incorporadas | `APP_ENV=integration`, `API_URL=https://frontend-movil.inf.uct.cl/api`, `USE_MOCK_AUTH=false`, `USE_MOCK_SERVICES=false` |
| `nginx.conf` | Incorporado | `try_files $uri $uri/ /index.html` (SPA), `location = /healthz` → 200, `location = /api` → 308, `location /api/` → `proxy_pass https://api-tallerconnect.inf.uct.cl` con `proxy_ssl_verify on`, SNI y CA del sistema, `client_max_body_size 25m` |
| `.dockerignore` | Incorporado | Excluye `.git`, `node_modules`, `dist`, `.env`, `.env.*`, logs |
| `.github/workflows/kubero-frontend.yml` | Incorporado | Publica en GHCR **solo** al hacer push a `deploy/kubero-frontend` o manualmente: inerte en esta rama. Usa `secrets.GITHUB_TOKEN`; no hay credenciales en el repositorio |
| `app.json` `web.output` | `static` → **`single`** | Necesario para nginx: con `static`, las rutas dinámicas (`/ordenes/31`) caían en el HTML pre-renderizado de `/` |
| Healthcheck | `/healthz` en nginx | La sonda la configura Kubero (no se modificó) |

## Coherencia con la configuración reciente

- La validación de Gateway de Javier (C-01) exigía el origen oficial en integración: el build
  Kubero habría lanzado excepción al cargar `env.ts`. Se añadió
  `AUTHORIZED_PROXY_ORIGINS` (mismo origen de la web publicada; sigue exigiendo HTTPS y ruta `/api`).
- No se sustituyó la configuración de entornos reciente por la histórica: `env.ts` y
  `.env.example` quedan como en 04 (C-01); la rama de despliegue no tocaba esos archivos.
- Gateway vigente confirmado en `env.ts` (Victor D-11, Juan 76eb491), en la documentación de
  fase 3.7 y en el `proxy_pass` de nginx: `https://api-tallerconnect.inf.uct.cl`.

## Verificación (sin construir imágenes ni desplegar)

| Comprobación | Resultado |
|---|---|
| `deploy-config.test.ts` (5 pruebas): ARG del Dockerfile aceptado por `resolveApiUrl`, mocks desactivados, `proxy_pass` = origen oficial con TLS verificado, SPA + `/healthz`, `web.output = single`, sin credenciales, `.env` excluido | PASS |
| `expo export --platform web` con los ARG del Dockerfile ([export-web-kubero](evidencias/final/export-web-kubero.json)) | Código 0; `index.html` presente; bundle contiene `frontend-movil.inf.uct.cl/api` y ninguna referencia `localhost:8000`/`10.0.2.2` |
| `docker build` | **No ejecutado**: requiere descargar imágenes base; no se desplegó ni se cambió Kubero |

## Pendiente (fuera del alcance del frontend)

- Validar en Kubero que la imagen construida desde esta rama sirve `/healthz` y el proxy `/api/`
  (requiere un despliegue autorizado por el responsable de infraestructura).
- Confirmar CORS/cabeceras reales del Gateway a través del proxy (integración autenticada).
