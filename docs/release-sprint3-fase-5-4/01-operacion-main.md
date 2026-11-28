# Operación posterior a la revisión

Estos comandos quedan preparados; **no se ejecutaron push, PR, merge, publicación, pull de imágenes ni despliegue** durante la fase. No ejecutar el bloque de publicación hasta resolver las condiciones del resumen. Ningún comando necesita credenciales QA nuevas.

## Probar con Expo Go, solo fixtures locales

El export de fixtures ya está generado fuera del repositorio. Terminal 1:

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export TC_RELEASE_OUT=/home/victor/Documents/Proyectos/TallerConnect-release-sprint3-validacion
export TMPDIR="$TC_RELEASE_OUT/tmp"
export npm_config_cache="$TC_RELEASE_OUT/cache/npm"
export XDG_CACHE_HOME="$TC_RELEASE_OUT/cache"
python3 scripts/qa-phase37-server.py --root "$TC_RELEASE_OUT/export-web-fixture"
```

Terminal 2, con ADB **ya disponible**, sin instalar herramientas:

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export TC_RELEASE_OUT=/home/victor/Documents/Proyectos/TallerConnect-release-sprint3-validacion
export TMPDIR="$TC_RELEASE_OUT/tmp"
export npm_config_cache="$TC_RELEASE_OUT/cache/npm"
export XDG_CACHE_HOME="$TC_RELEASE_OUT/cache"
adb devices -l
adb reverse tcp:8099 tcp:8099
EXPO_NO_DOTENV=1 EXPO_PUBLIC_APP_ENV=development \
EXPO_PUBLIC_API_URL=http://127.0.0.1:8099/api \
EXPO_PUBLIC_USE_MOCK_AUTH=false EXPO_PUBLIC_USE_MOCK_SERVICES=false \
EXPO_PUBLIC_DEMO_WORKFLOW=false \
node node_modules/expo/bin/cli start --clear --lan
```

Escanear el QR con Expo Go compatible con el proyecto. Identidades exclusivamente sintéticas: `cliente@example.invalid`, `mecanico@example.invalid`, `administrador@example.invalid`; contraseña de fixture `QA-only-123`. No son cuentas institucionales. Si no hay ADB disponible, coordinar la sesión con un equipo que ya lo tenga; esta fase no instala herramientas.

Recorrer Cliente → vehículos → vehículo 12 → orden 31 → presupuesto → tres retornos. Repetir con gesto físico y arranque desde enlace sin historial; registrar la diferencia entre fallback UI y salida nativa. Mecánico → inventario → ambas pestañas → proveedor, en ancho compacto y con insets reales. Registrar SHA (`git rev-parse HEAD`), modelo, Android, versión Expo Go y capturas saneadas. Nada de esto se declara ejecutado físicamente.

Para abrir posteriormente el candidato con la configuración institucional de compilación:

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export TC_RELEASE_OUT=/home/victor/Documents/Proyectos/TallerConnect-release-sprint3-validacion
export TMPDIR="$TC_RELEASE_OUT/tmp"
export npm_config_cache="$TC_RELEASE_OUT/cache/npm"
export XDG_CACHE_HOME="$TC_RELEASE_OUT/cache"
EXPO_NO_DOTENV=1 EXPO_PUBLIC_APP_ENV=integration \
EXPO_PUBLIC_API_URL=https://frontend-movil.inf.uct.cl/api \
EXPO_PUBLIC_USE_MOCK_AUTH=false EXPO_PUBLIC_USE_MOCK_SERVICES=false \
EXPO_PUBLIC_DEMO_WORKFLOW=false \
node node_modules/expo/bin/cli start --clear --lan
```

La sesión institucional solo procede bajo su autorización correspondiente: el login de Cliente puede disparar automáticamente `POST /clientes/perfil`, aunque la persona no pulse una acción de escritura. No se usó este modo para QA en esta fase. Para conservar la restricción de cero escrituras institucionales, usar el primer modo local.

## Reproducir validaciones locales

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
python3 scripts/validate-release-local.py \
  --out /home/victor/Documents/Proyectos/TallerConnect-release-sprint3-validacion \
  --doctor-cli /home/victor/.npm/_npx/c15e4b19a90d9797/node_modules/expo-doctor/bin/expo-doctor.js
python3 scripts/run-navigation-local.py \
  --out /home/victor/Documents/Proyectos/TallerConnect-release-sprint3-validacion
```

La CLI Doctor indicada ya estaba instalada: no usar este procedimiento para actualizar dependencias. `--only` permite repetir controles afectados sin repetir toda la suite. El runner Firefox se niega a ocupar puertos 8099/9238 ya usados y termina solo sus procesos. La generación web institucional y la de fixtures están separadas.

## Contenedor local cuando Docker sea accesible

No fue ejecutable aquí por permisos del socket. En un motor local accesible y con imágenes/capas/dependencias **ya disponibles localmente**:

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export CANDIDATE_SHA="$(git rev-parse integracion/release-sprint3-final)"
docker build --pull=false --network=none \
  --build-arg EXPO_PUBLIC_APP_ENV=integration \
  --build-arg EXPO_PUBLIC_API_URL=https://frontend-movil.inf.uct.cl/api \
  --build-arg EXPO_PUBLIC_USE_MOCK_AUTH=false \
  --build-arg EXPO_PUBLIC_USE_MOCK_SERVICES=false \
  --build-arg EXPO_PUBLIC_DEMO_WORKFLOW=false \
  --label "org.opencontainers.image.revision=$CANDIDATE_SHA" \
  --tag "tallerconnect-release-local:$CANDIDATE_SHA" .
docker run -d --name tallerconnect-release-local \
  --publish 127.0.0.1:18080:8080 "tallerconnect-release-local:$CANDIDATE_SHA"
docker exec tallerconnect-release-local nginx -t
curl --fail http://127.0.0.1:18080/healthz
curl --fail http://127.0.0.1:18080/cliente
docker inspect tallerconnect-release-local --format '{{json .State.Health}}'
docker stop tallerconnect-release-local
```

La compilación se detendrá si falta una imagen/capa o npm necesita descargar paquetes: no quitar silenciosamente `--network=none`, no instalar Docker ni publicar nada para superar esa condición. El smoke anterior no consulta `/api/` y no escribe en el Gateway; el proxy se inspeccionó estáticamente y debe verificarse en la prueba autorizada del contenedor. El contenedor detenido se conserva; no se usa limpieza destructiva. Si ya existe ese nombre, seleccionar otro antes de ejecutar.

## Publicar posteriormente mediante PR a main

Primero congelar nuevas publicaciones de `deploy/kubero-frontend` con una regla efectiva del repositorio y comprobar que no quedan runs antiguos en vuelo. Este paso administrativo no se hizo aquí; el YAML histórico de esa rama no cambia por integrar un archivo distinto en main.

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export REPO=Victor-AGSP/TallerConnect
export CANDIDATE_SHA="$(git rev-parse integracion/release-sprint3-final)"
git diff --exit-code
git diff --cached --exit-code
git fetch origin main
test "$(git rev-parse origin/main)" = 5a64b61b8bcfd69bf0cdd6a1fe96b13dcb7cd8ab
git merge-base --is-ancestor origin/main "$CANDIDATE_SHA"
git push origin "${CANDIDATE_SHA}:refs/heads/integracion/release-sprint3-final"
gh pr create --repo "$REPO" --base main --head integracion/release-sprint3-final \
  --draft --title 'release: cierre Sprint 3 y publicación exclusivamente desde main' \
  --body-file docs/release-sprint3-fase-5-4/PR.txt
export PR_NUMBER="$(gh pr view integracion/release-sprint3-final --repo "$REPO" --json number --jq .number)"
gh pr checks "$PR_NUMBER" --repo "$REPO" --watch
```

Si main ya no está en la base esperada, detenerse y revisar la integración; no forzar refs. El CI de la rama candidata verifica el código, pero **no publica GHCR**. Después del smoke Android, prueba del contenedor, revisión y autorización final:

```bash
gh pr ready "$PR_NUMBER" --repo "$REPO"
gh pr checks "$PR_NUMBER" --repo "$REPO" --watch
gh pr merge "$PR_NUMBER" --repo "$REPO" --merge --match-head-commit "$CANDIDATE_SHA"
```

El merge conserva trazabilidad de los commits y crea un SHA nuevo de main. **La imagen llevará ese SHA de main validado por su CI**, no el SHA de la rama candidata ni el valor ambiental ambiguo `github.sha` del evento workflow_run. No usar force push, bypass de protecciones ni eliminar ramas.

## Verificar CI y publicación GHCR

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export REPO=Victor-AGSP/TallerConnect
export IMAGE=ghcr.io/victor-agsp/tallerconnect-frontend
git fetch origin main
export MAIN_SHA="$(git rev-parse origin/main)"
gh run list --repo "$REPO" --workflow ci.yml --branch main --event push \
  --commit "$MAIN_SHA" --json databaseId,headSha,status,conclusion
export CI_RUN_ID="$(gh run list --repo "$REPO" --workflow ci.yml --branch main --event push \
  --commit "$MAIN_SHA" --limit 1 --json databaseId --jq '.[0].databaseId // empty')"
test -n "$CI_RUN_ID"
gh run watch "$CI_RUN_ID" --repo "$REPO" --exit-status
gh run list --repo "$REPO" --workflow kubero-frontend.yml --branch main \
  --commit "$MAIN_SHA" --json databaseId,headSha,status,conclusion,event
export PUBLISH_RUN_ID="$(gh run list --repo "$REPO" --workflow kubero-frontend.yml --branch main \
  --commit "$MAIN_SHA" --limit 1 --json databaseId --jq '.[0].databaseId // empty')"
test -n "$PUBLISH_RUN_ID"
gh run watch "$PUBLISH_RUN_ID" --repo "$REPO" --exit-status
gh run view "$PUBLISH_RUN_ID" --repo "$REPO" --log
docker buildx imagetools inspect "$IMAGE:$MAIN_SHA"
docker buildx imagetools inspect "$IMAGE:latest"
export SHA_DIGEST="$(docker buildx imagetools inspect "$IMAGE:$MAIN_SHA" --format '{{json .Manifest}}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["digest"])')"
export LATEST_DIGEST="$(docker buildx imagetools inspect "$IMAGE:latest" --format '{{json .Manifest}}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["digest"])')"
test "$SHA_DIGEST" = "$LATEST_DIGEST"
docker pull "$IMAGE:$MAIN_SHA"
test "$(docker image inspect "$IMAGE:$MAIN_SHA" --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}')" = "$MAIN_SHA"
```

Si el run aún no existe, esperar a que GitHub lo cree y repetir su búsqueda; no reemplazar el identificador vacío por otro run. Verificar que main no avanzó mientras se inspeccionaba. Las inspecciones GHCR son lecturas posteriores a la publicación autorizada. Un paquete privado necesita una sesión de lectura ya autorizada; no imprimir tokens.

Reejecución manual opcional, solo si main y su CI ya están aprobados:

```bash
gh workflow run kubero-frontend.yml --repo Victor-AGSP/TallerConnect --ref main -f "sha=$MAIN_SHA"
```

El guard vuelve a consultar main y el intento CI más reciente; un SHA anterior o sin CI push válido se rechaza. No sirve para saltarse CI ni para retaggear un rollback antiguo como latest.

## Rollback conservando la política main

Registrar el SHA, run CI, run publicación y digest de cada versión de main aceptada. La imagen histórica de `deploy/kubero-frontend` no pasa a ser una imagen publicada desde main por renombrarla. En la primera publicación bajo esta política puede no existir todavía una versión anterior aceptada desde main: no inventar un digest de rollback.

Una vez que haya una publicación anterior de main aprobada, localizarla y preparar una PR que restaure su aplicación y pruebas **manteniendo los workflows actuales y Docker/Nginx de publicación**. No revertir indiscriminadamente el merge entero, porque retiraría también la garantía de procedencia.

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-release-sprint3
export REPO=Victor-AGSP/TallerConnect
git fetch origin main
export CURRENT_MAIN_SHA="$(git rev-parse origin/main)"
export KNOWN_GOOD_MAIN_SHA="$(gh run list --repo "$REPO" --workflow kubero-frontend.yml \
  --branch main --status success --limit 100 --json headSha \
  --jq "[.[] | select(.headSha != \"$CURRENT_MAIN_SHA\")][0].headSha // empty")"
test -n "$KNOWN_GOOD_MAIN_SHA"
git merge-base --is-ancestor "$KNOWN_GOOD_MAIN_SHA" origin/main
docker buildx imagetools inspect "ghcr.io/victor-agsp/tallerconnect-frontend:$KNOWN_GOOD_MAIN_SHA"
git worktree add -b rollback/release-sprint3-main \
  /home/victor/Documents/Proyectos/TallerConnect-rollback-release-sprint3 origin/main
cd /home/victor/Documents/Proyectos/TallerConnect-rollback-release-sprint3
git restore --source="$KNOWN_GOOD_MAIN_SHA" -- src assets app.json package.json package-lock.json \
  tsconfig.json __tests__ test-utils jest.regression.config.cjs
git diff --check
```

Inspeccionar el diff, reutilizar las dependencias que correspondan al lockfile sin actualizarlas, y ejecutar CI local. Solo después, con autorización:

```bash
git add src assets app.json package.json package-lock.json tsconfig.json __tests__ test-utils jest.regression.config.cjs
git commit -m "fix(release): restaurar aplicación de main $KNOWN_GOOD_MAIN_SHA"
git push origin rollback/release-sprint3-main
gh pr create --repo Victor-AGSP/TallerConnect --base main --head rollback/release-sprint3-main \
  --title 'rollback: restaurar versión aprobada de main conservando publicación segura' \
  --body "Restaura la aplicación y pruebas de $KNOWN_GOOD_MAIN_SHA. Conserva los workflows y la política de publicación desde main. Requiere revisión y CI."
```

La nueva PR produce otro SHA de main, que debe superar CI y el mismo publicador. No se modifica backend/datos, ni se fuerza latest a un SHA obsoleto. Un rollback operativo en Kubero mediante un digest previo de main corresponde al responsable autorizado y no se ejecuta en esta fase.
