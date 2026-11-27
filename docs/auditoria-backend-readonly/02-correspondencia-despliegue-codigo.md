**02-correspondencia-despliegue-codigo.md**

**Cadena de construcción identificada**

El [workflow Docker Build](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/.github/workflows/docker-build.yml:65>) utiliza:

- Contexto backend: raíz del repositorio.
- Dockerfile backend: `./Dockerfile`.
- Imagen: `ghcr.io/<propietario-en-minúsculas>/tallerconnect-backend`.
- Etiquetas: `latest` y `sha-<primeros-siete-caracteres-del-commit>`.

El [Dockerfile raíz](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/Dockerfile:8>) copia exclusivamente los directorios backend declarados: `gateway`, `services`, `shared` y `scripts`, además de sus dependencias.

El [punto de arranque](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/backend/scripts/iniciar_servicio.py:12>) selecciona la aplicación mediante `SGTM_SERVICIO`.

Para la matriz siguiente:

- **I-B:** `ghcr.io/vncmk78/tallerconnect-backend:sha-9e4df54`.
- **I-W:** `ghcr.io/vncmk78/tallerconnect-frontend:sha-9e4df54`.
- **C:** `9e4df5428d171be4b5c1ed507f2620ae7438e461`.

Estos nombres se derivan del repositorio original y del workflow; no se inspeccionó el registro ni el digest de los pods.

| Aplicación prevista | Imagen prevista | Dockerfile/contexto | Fuente principal | Entrada seleccionada | Commit fuente | Evidencia |
|---|---|---|---|---|---|---|
| gateway | I-B | `Dockerfile`, raíz | `backend/gateway` | `gateway.main:app` | C | Workflow:65–78; Dockerfile:13; arranque:13 |
| ms1 | I-B | Igual | `backend/services/ms1_auth` | `services.ms1_auth.main:app` | C | Arranque:14; script Kubero:129 |
| ms2 | I-B | Igual | `backend/services/ms2_taller` | `services.ms2_taller.main:app` | C | Arranque:15; script Kubero:129 |
| ms3 | I-B | Igual | `backend/services/ms3_presupuestos` | `services.ms3_presupuestos.main:app` | C | Arranque:16; Dockerfile:14 |
| ms4 | I-B | Igual | `backend/services/ms4_evidencias` | `services.ms4_evidencias.main:app` | C | Arranque:17; Dockerfile:14 |
| web de otros equipos | I-W | `frontend/Dockerfile`, `./frontend` | `frontend` | Nginx, contenido de `dist` | C | Workflow:109–117; Dockerfile web:10–13 |
| MinIO | No acreditada para producción | Fuera de estos builds | Imagen externa | No verificado | No aplica | El script Kubero declara que no lo modifica |

El [script de actualización Kubero](</home/victor/Documents/Proyectos/TallerConnect-backend-readonly/.github/scripts/actualizar-kubero.sh:129>) asigna la misma imagen backend a las cinco aplicaciones y otra imagen a `web`. Modifica repositorio y etiqueta; **no establece allí `SGTM_SERVICIO`**. Su valor efectivo depende de la configuración preexistente de cada aplicación.

**Clasificación de directorios**

| Directorio | Clasificación sustentada |
|---|---|
| `backend/gateway` | Incluido en la imagen; entrada gateway prevista |
| `backend/services/ms1_auth` | Incluido; MS1 previsto |
| `backend/services/ms2_taller` | Incluido; MS2 previsto |
| `backend/services/ms3_presupuestos` | Incluido; MS3 previsto |
| `backend/services/ms4_evidencias` | Incluido; MS4 previsto |
| `backend/shared` | Dependencias comunes incluidas |
| `backend/scripts` | Incluido; contiene arranque y herramientas operativas |
| `backend/despliegue` | Configuración y procedimientos; no se copia como aplicación |
| `backend/tests`, pruebas internas | Material de validación; `.dockerignore` excluye `**/tests` |
| `backend/pruebas` | Preparación del entorno de integración |
| `backend/_legacy_monolito_20260907` | Legado; no copiado por el Dockerfile raíz |
| `presupuestos-service` | Implementación alternativa; sin construcción en el workflow inspeccionado |
| `frontend` | Frontend web separado del móvil |
| `mockup`, `Sprint 0 - Entregables` | Material de diseño y documentación |
| `.github` | Automatización de verificación, construcción y despliegue |

`presupuestos-service/Dockerfile` inicia `app.main:app` en el puerto 8003. Su existencia no prueba que esa aplicación se despliegue. No aparece como contexto de construcción en el pipeline examinado.

**Confianza**

- Correspondencia **workflow → Dockerfile → archivos copiados → entrada prevista:** alta.
- Correspondencia **etiqueta observada → commit pretendido:** media.
- Correspondencia **pod efectivo → entrada y configuración declaradas:** pendiente.
- Identidad exacta **imagen ejecutada → contenido del archivo auditado:** no acreditada.

La etiqueta `sha-9e4df54` es una convención mutable, no una prueba criptográfica del contenido. Para cerrar la trazabilidad, infraestructura debe aportar, sin secretos: ejecución de Actions, digest publicado, `imageID` efectivo, comando de arranque y selector de servicio de cada aplicación.

También debe verificar que todas las aplicaciones completaron la actualización: el script las modifica secuencialmente y un fallo intermedio puede dejar versiones mezcladas.
