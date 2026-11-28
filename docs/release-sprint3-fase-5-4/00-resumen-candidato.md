# Release Sprint 3 — fase 5.4

Veredicto: **GO condicionado** para integrar mediante PR a `main`. El código queda congelado en `integracion/release-sprint3-final`, worktree permanente `/home/victor/Documents/Proyectos/TallerConnect-release-sprint3`. El SHA final, después de este commit documental, se conserva fuera del repositorio en `/home/victor/Documents/Proyectos/TallerConnect-release-sprint3-validacion/CANDIDATO.json`.

No se hizo push, merge a main, publicación GHCR, despliegue Kubero, modificación Jira ni escritura institucional. No se instalaron dependencias, Docker o herramientas Android; no se generó APK ni se repitió QA autenticado o caducidad. Los procesos de Firefox y fixtures fueron propios, locales, y terminaron al concluir la prueba. Dependencias reutilizadas mediante un enlace simbólico no versionado.

## Cambios del candidato

- Leonardo: cherry-pick `-x` de `1d6749f35d7117553a0531a9909fc320f517392a`, preservando autoría. Añade fixture MS4 anonimizada, contrato y regresión de campos/UUID/anonimización. Commit local `87b070c`.
- Runner QA: aprobación, versión vigente, fecha y aritmética del presupuesto; campos, privacidad, cardinalidad y contador MS4; tres identidades y HTTP reales; TTL de una hora con tolerancia; firma, host autorizado y no-store; MIME y Content-Range del prefijo. Casos omitidos, duplicados, BLOCKED y NOT_RUN hacen fallar la ejecución. Redacción también en los hechos JSON. Los tres contraejemplos de la auditoría se prueban contra las funciones originales del runner, sin red.
- Firefox: espera la ruta y el encabezado real de cada portal, fonts y dos frames antes de capturar. El recorrido entra realmente al presupuesto. Errores de aplicación/BiDi y cobertura incompleta fallan. La cancelación de una solicitud durante navegación se registra separadamente como `request_aborts`, sin ocultarla.
- SafeArea: defecto reproducido usando el cálculo real de `SafeAreaView.web` con insets sintéticos: 24 px se aplicaban dos veces (48). Se suprime el top del AppScreen interior del inventario; la cabecera consume el inset y conserva protección lateral. Prueba después: 24 px, también cambiando pestaña. Es simulación reproducible, **no Android físico**.
- Publicación: solo `workflow_run` de CI push a main del repositorio propio o ejecución manual en main con SHA completo y CI push satisfactorio. Checkout exacto del SHA aprobado, concurrencia única, revalidación antes del build y de latest, promoción por digest y etiqueta OCI revision. No cambian versiones de las Actions existentes.
- Docker: los cinco parámetros de Expo se propagan por ARG/ENV; dotenv deshabilitado; healthcheck en 8080/healthz; contexto excluye dependencias locales, evidencias, tests, entregas antiguas y configuración sensible. Nginx y dominios se conservan.

## Validación ejecutada

| Control | Resultado |
|---|---|
| Jest completo | 147 suites, 2126 pruebas PASS; incluye 2 suites archivadas de 32 casos, igual criterio histórico |
| Regresión | 92 suites, 1470 pruebas PASS; incorpora los 54 casos de retorno y la prueba SafeArea |
| Navegación y sesión focalizadas | 6 suites, 105 pruebas PASS; se superponen con las anteriores |
| QA runner sin red | 20 pruebas PASS, incluidos los contraejemplos del runner real |
| Política de publicación sin red | 21 pruebas PASS: PR/fork/rama/SHA obsoleto/CI pendiente o fallido/reintento/manual |
| Workflows | 2 YAML parseados; expresiones de entrada y contratos de checkout, permisos, SHA, digest y variables comprobados |
| TypeScript | exit 0 |
| ESLint oficial (`npm run lint -- --no-cache`) | 0 errores, 47 advertencias preexistentes |
| ESLint sobre scripts nuevos/modificados y prueba SafeArea | 0 errores, 0 advertencias |
| Expo Doctor | 20/20 |
| Export Android y web institucional | exit 0; los cinco parámetros explícitos, sin mock ni demo |
| Firefox con fixtures locales, 390×844 | 20/20; portales correctos inspeccionados; 0 errores operativos, 0 solicitudes externas, 1 cancelación de solicitud registrada |
| Evidencias fase 5.3 | manifiesto original: exit 0 desde su directorio correcto, sin regenerarlo |
| Backend readonly | 1027/1027 hashes correctos |
| Docker runtime | **NO PROBADO**: CLI instalada, socket deniega acceso; sudo sin contraseña no disponible. No se instalaron herramientas ni se solicitaron credenciales |

La primera ronda añadió un escaneo no oficial `eslint .` sobre todo el repositorio: 7 errores y 80 advertencias en scripts históricos y una entrega archivada. Se conserva su JSON externo; no se cambiaron esos archivos ni se añadieron ignores para esconderlos. El comando oficial de Expo delimita src/app/components. Los archivos añadidos aquí tienen además revisión ESLint explícita.

La ronda completa comenzó en `6fb43a7`. Su primera versión del orquestador estampaba ese SHA inicial en todos los pasos; durante la ronda se ajustaron CI y exclusiones Docker (`e0d0253`). Por tanto ese campo no certifica el HEAD exacto de cada paso. No cambió ningún archivo de `src/`, assets, configuración Expo o dependencias, y los cinco parámetros del export fueron explícitos. Los resultados acreditan esas entradas de compilación; no una imagen Docker ni una ejecución remota del commit final. Se corrigió la captura de SHA por paso para ejecuciones posteriores y se repitieron los controles afectados sobre el código congelado. Los resultados no se suman como casos distintos si se superponen. Detalle y hashes en `evidencias/`; logs completos, cachés y exports fuera del worktree.

## Integración de compañeros

Fetch de lectura realizado sobre las seis referencias pedidas. `origin/main=5a64b61`, `origin/Leo=1d6749f`, `origin/Juan=128abcb`, `origin/Javier=834ed7b`, `origin/Develop=db83b0a`, `origin/deploy/kubero-frontend=73948df`.

Juan, Javier, Develop y deploy ya son ancestros de la fase 5.3: cero commits exclusivos pendientes. No se reincorporaron sus ramas ni sus snapshots, que revertirían trabajo integrado. Leonardo tenía exactamente un commit no incorporado, aplicable sin conflicto y complementario a las pruebas de fase 5.3. No se fusionó ninguna rama completa ni se atribuyó ese trabajo a otro autor. `evidencias/integracion-companeros.json` conserva SHA completos y relaciones.

## Condiciones de entrega

1. Android físico sigue pendiente: retorno con historial y desde deep link, cuenta A→logout→B, inventario compacto, teclado y controles inferiores. No se inventa evidencia ni se añade BackHandler para ocultar la diferencia entre salida nativa y fallback de UI sin historial. No se demostró un bloqueo nuevo de navegación que justificara cambiar ese comportamiento.
2. Antes de activar la publicación, impedir nuevos pushes a `deploy/kubero-frontend` mediante una regla efectiva del repositorio y retirar la ruta antigua de publicación del procedimiento del equipo. Cambiar el workflow en main **no modifica la copia histórica en esa rama**: un push allí aún podría usar el YAML viejo. Esta fase no modifica esa rama ni ajustes remotos; no se promete exclusividad global sin esa condición operativa. No dejar publicaciones antiguas en vuelo durante el cambio.
3. Falta construcción y arranque de la imagen en un Docker accesible usando recursos locales disponibles. La exportación web correcta y las pruebas estáticas no certifican Nginx arrancado, su healthcheck o la imagen final.
4. SCRUM-203 conserva el veredicto literal NO y la excepción funcional técnicamente defendible; no hay nueva aceptación administrativa. Las URLs internas de Expo/Axios no se ocultaron ni se modificó el escáner anterior.

La matriz permanece **98/112 y 14 pendientes**. Ninguna evidencia nueva acredita cerrar Android, coordinación, APK o aceptación literal. La release no anuncia una entrega Android plenamente certificada.

## Procedencia de la imagen

CI debe ser `push` a main, `success`, del propio repositorio y del workflow oficial `ci.yml`. Se consulta el intento más reciente, sin filtrar solo successes. main debe seguir apuntando al mismo SHA antes y después de la autorización. El build hace checkout de ese SHA, publica la etiqueta completa y `org.opencontainers.image.revision`, y solo promociona ese digest a latest después de verificar otra vez main y CI. Los publicadores de esta política están serializados; un evento antiguo que arranque tarde falla por SHA o intento obsoleto. La comprobación y GHCR no son una transacción atómica: si main avanza durante la llamada final al registro, latest puede permanecer temporalmente en la versión aprobada anterior hasta el siguiente CI, pero un publicador antiguo de esta política no pisa una publicación nueva ya completada.

Referencias consultadas: [eventos GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [API de workflow runs](https://docs.github.com/en/rest/actions/workflow-runs), [concurrencia](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [promoción de manifiestos Docker](https://docs.docker.com/reference/cli/docker/buildx/imagetools/create/). Las garantías se validan localmente con dobles de API; no se ejecutó este workflow en GitHub ni se publicó una imagen durante la fase.
