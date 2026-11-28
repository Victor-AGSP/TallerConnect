# Bloque E — Android real desde Arch Linux

## Estado comprobado y método

Esta guía prepara la ejecución; **no se ejecutó ninguna prueba de dispositivo ni se generó un APK en esta fase**. [android-entorno.json](evidencias/android-entorno.json) registra Node 26.13.1 y npm 12.2.3. Hay runtime Java, pero faltan adb, javac, sdkmanager, emulator y SDK Android. La consulta USB autorizada no mostró un teléfono Android. No se instaló tooling del sistema ni se usó sudo.

| Método | Uso recomendado y límites |
|---|---|
| Expo Go compatible con SDK 58 | Humo preliminar, condicionado a que el Go instalado soporte ese SDK y sus versiones nativas. No valida los plugins/configuración del binario propio |
| Development build con expo-dev-client | Permite launcher/herramientas propias; expo-dev-client no está instalado. No se añadió como dependencia para esta fase |
| **APK debug propio con Metro** | Recomendado para verificar configuración, scheme, permisos y módulos de esta candidata; no requiere añadir expo-dev-client. Necesita toolchain Android y un dispositivo |

Se contrastó el manifiesto publicado SDK 58 y la documentación nativa. [Expo UI](https://docs.expo.dev/versions/v58.0.0/sdk/ui/) y [Camera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/) están incluidos en Expo Go; Camera requiere dispositivo. SecureStore, ImagePicker, imágenes/fuentes y la pila RN deben corresponder al mismo SDK. [GlassEffect](https://docs.expo.dev/versions/v58.0.0/sdk/glass-effect/) usa fallback en plataformas no soportadas; no es un efecto nativo Android. Esto sustenta compatibilidad estática, no prueba hardware ni la versión de Go que tenga el usuario.

La [documentación de development builds](https://docs.expo.dev/develop/development-builds/introduction/) distingue una build con expo-dev-client. El APK debug descrito aquí incorpora los módulos instalados, usa Metro y no se presenta como una build con ese launcher ni como APK autónomo de distribución.

## 1. Comprobar y provisionar el entorno

```bash
node --version
npm --version
pacman -Q android-tools jdk17-openjdk
command -v adb
java -version
test -x /usr/lib/jvm/java-17-openjdk/bin/javac
test -x "$HOME/Android/Sdk/cmdline-tools/latest/bin/sdkmanager"
```

Si falta un requisito, detener la compilación y provisionarlo mediante el administrador del equipo: [android-tools de Arch](https://archlinux.org/packages/extra/x86_64/android-tools/), JDK 17 completo y command-line tools oficiales de Android. No ejecutar adb como root ni cambiar permisos del backend. La [guía oficial Expo de entorno Android](https://docs.expo.dev/workflow/android-studio-emulator/) usa JDK 17. No sustituirlo automáticamente por el JRE 27 observado, que además carece de compilador en este entorno.

Tras disponer de esas herramientas, en una terminal dedicada:

```bash
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
javac -version
sdkmanager --version
sdkmanager --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-37" "build-tools;37.0.0" "ndk;27.1.12297006"
sdkmanager --sdk_root="$ANDROID_HOME" --licenses
```

Revisar las licencias interactivamente. Los valores salen del `react-native/gradle/libs.versions.toml` instalado: compileSdk 37, targetSdk 36, buildTools 37.0.0, NDK 27.1.12297006, minSdk 24. Se deben volver a contrastar con los archivos generados por prebuild si se usa otra candidata. Estas descargas/instalaciones de SDK son pasos futuros, no acciones ya ejecutadas.

## 2. Conectar el teléfono

Activar opciones de desarrollador y depuración USB, conectar un cable de datos y aceptar en el teléfono la clave del host. Utilizar las reglas udev de Android del sistema si hacen falta; no corregirlo con sudo/adb ni chmod generalizado.

```bash
adb version
adb start-server
adb devices -l
```

Copiar el identificador de la fila `device`, nunca una fila `unauthorized`/`offline`:

```bash
export TC_ANDROID_SERIAL='IDENTIFICADOR_MOSTRADO_POR_ADB'
adb -s "$TC_ANDROID_SERIAL" get-state
adb -s "$TC_ANDROID_SERIAL" shell getprop ro.build.version.sdk
adb -s "$TC_ANDROID_SERIAL" reverse tcp:8081 tcp:8081
adb -s "$TC_ANDROID_SERIAL" reverse tcp:8099 tcp:8099
adb -s "$TC_ANDROID_SERIAL" reverse --list
```

El reverse permite que `127.0.0.1:8099` del teléfono llegue al servidor de fixtures del host sin exponerlo a la LAN. El teléfono debe tener API >=24 para esta RN; cámara/galería requieren hardware y permisos válidos.

## 3. Preparar copia de build, sin tocar Victor ni .env

Desde el repositorio principal, usar la candidata independiente antes de una eventual integración:

```bash
export TC_ANDROID_SHA=f9d282f171a57452c8237ea9e1f80f4ef3519933
export TC_ANDROID_BUILD_DIR="$PWD/.expo/android-qa-build"
df -h "$PWD" /tmp
git worktree add --detach "$TC_ANDROID_BUILD_DIR" "$TC_ANDROID_SHA"
cd "$TC_ANDROID_BUILD_DIR"
mkdir -p .expo/qa-tmp
export TMPDIR="$TC_ANDROID_BUILD_DIR/.expo/qa-tmp"
npm ci
```

La copia está en el disco del workspace, bajo `.expo` ignorado por Git. No compilar Android en el tmpfs de `/tmp`: esta fase ya encontró su cuota y una compilación nativa necesita bastante más espacio. Comprobar también espacio para SDK/NDK y caché Gradle. Conservar `TC_ANDROID_BUILD_DIR`/`TMPDIR` en las terminales de build; no se ejecutó ni creó esta copia durante la fase.

Asignar una identidad de APK de QA solo en esta copia desechable; el proyecto base aún no define android.package:

```bash
cat > app.config.js <<'JS'
const { expo } = require('./app.json');
module.exports = {
  ...expo,
  android: { ...expo.android, package: 'cl.uct.tallerconnect.qa' },
};
JS
```

Definir variables **de proceso**, no archivos de entorno. Repetirlas en la terminal de Metro y de compilación:

```bash
export EXPO_NO_DOTENV=1
export EXPO_PUBLIC_APP_ENV=development
export EXPO_PUBLIC_API_URL=http://127.0.0.1:8099/api
export EXPO_PUBLIC_USE_MOCK_AUTH=false
export EXPO_PUBLIC_USE_MOCK_SERVICES=false
export EXPO_PUBLIC_DEMO_WORKFLOW=false
export EXPO_PUBLIC_ENABLE_NOTIFICATIONS_API=true
export EXPO_PUBLIC_HTTP_TRACE=false
```

En otra terminal, desde la misma copia, iniciar solo los fixtures locales:

```bash
mkdir -p /tmp/tallerconnect-android-fixture-web
python3 scripts/qa-phase37-server.py --root /tmp/tallerconnect-android-fixture-web
```

La API de fixtures funciona independientemente del HTML exportado. Credenciales locales: `administrador@example.invalid`, `mecanico@example.invalid`, `cliente@example.invalid`, contraseña de fixture `QA-only-123`. No son cuentas reales. Este servidor no tiene upstream.

## 4. Compilar/instalar APK debug y arrancar

En la copia de build con las variables anteriores y el SDK provisionado:

```bash
node node_modules/expo/bin/cli prebuild --platform android --no-install
mkdir -p android/app/src/debug
python3 - <<'PY'
from pathlib import Path
import xml.etree.ElementTree as ET
namespace = 'http://schemas.android.com/apk/res/android'
ET.register_namespace('android', namespace)
path = Path('android/app/src/debug/AndroidManifest.xml')
root = ET.parse(path).getroot() if path.exists() else ET.Element('manifest')
application = root.find('application')
if application is None:
    application = ET.SubElement(root, 'application')
application.set('{'+namespace+'}usesCleartextTraffic', 'true')
ET.ElementTree(root).write(path, encoding='utf-8', xml_declaration=True)
PY
node node_modules/expo/bin/cli run:android --device "$TC_ANDROID_SERIAL" --variant debug --no-bundler
sha256sum android/app/build/outputs/apk/debug/app-debug.apk
```

El permiso HTTP anterior es **solo del source set debug en la copia QA**, para loopback. El comando conserva los elementos existentes del manifest debug. No modificar el manifest release, la configuración de producción ni integrar esos archivos generados.

En otra terminal de esa copia, con las mismas variables:

```bash
node node_modules/expo/bin/cli start --localhost --port 8081 --clear
```

El APK debug requiere Metro activo. Si la instalación no se hizo mediante run:android, se puede instalar el mismo archivo con:

```bash
adb -s "$TC_ANDROID_SERIAL" install -r android/app/build/outputs/apk/debug/app-debug.apk
adb -s "$TC_ANDROID_SERIAL" shell am start -n cl.uct.tallerconnect.qa/.MainActivity
```

No utilizar `--dev-client` sin instalar y revalidar expo-dev-client. Para un primer humo opcional con Go SDK 58 ya instalado, usar `expo start --go --localhost --port 8081` y abrir `exp://127.0.0.1:8081`; no confundirlo con el APK configurado arriba ni con validación de sus plugins.

## 5. Logs, red, enlaces, retorno y persistencia

Capturar logs antes de reproducir y guardar SHA/build/modelo/API del teléfono en el acta:

```bash
adb -s "$TC_ANDROID_SERIAL" logcat -v time ReactNativeJS:V ReactNative:V Expo:V AndroidRuntime:E '*:S' > /tmp/tallerconnect-android-qa.log
```

No limpiar los logs globales del dispositivo. Revisar mensajes de permisos, cleartext, conexión rechazada, Metro, excepciones y respuestas HTTP. Los logs de Metro complementan logcat. Usar solo identidades sintéticas y revisar cualquier captura antes de compartirla.

En otra terminal:

```bash
curl --fail http://127.0.0.1:8099/api/health
adb -s "$TC_ANDROID_SERIAL" shell am start -a android.intent.action.VIEW -d 'tallerconnect://notificaciones' cl.uct.tallerconnect.qa
adb -s "$TC_ANDROID_SERIAL" shell input keyevent 4
adb -s "$TC_ANDROID_SERIAL" shell am force-stop cl.uct.tallerconnect.qa
adb -s "$TC_ANDROID_SERIAL" shell am start -n cl.uct.tallerconnect.qa/.MainActivity
```

Comprobar deep link con/sin sesión, retorno físico y rehidratación. No borrar datos de la app entre cierre/reapertura cuando se está verificando persistencia; no se promete conservar SecureStore entre paquetes, desinstalaciones o Expo Go y APK propio.

Para un fallo de red local, quitar y restaurar únicamente el reverse de la API:

```bash
adb -s "$TC_ANDROID_SERIAL" reverse --remove tcp:8099
adb -s "$TC_ANDROID_SERIAL" reverse tcp:8099 tcp:8099
```

Para 503 simulado y recuperación, con el fixture encendido:

```bash
curl --fail -X POST http://127.0.0.1:8099/__qa/control --data '{"error_path":"/api/presupuestos"}'
curl --fail -X POST http://127.0.0.1:8099/__qa/control --data '{"error_path":null}'
```

Abrir el presupuesto entre ambas llamadas. Comprobar error explícito, reintento y ausencia de éxito falso. Esas escrituras son solo sobre memoria del fixture local.

## 6. Cámara, galería y QA autenticado

Con Mecánico y una orden asignada, verificar permiso concedido/denegado, reapertura, captura/selección, cancelación y vista previa. Probar orientación y retorno. Los fixtures no implementan almacenamiento MS4: no registrar una subida como exitosa ni usar producción para completarla. La aceptación de archivo/URL/aislamiento requiere MS4 y cuentas QA autorizadas.

Para QA real, el responsable debe proporcionar la URL HTTPS y cuentas/dataset aislados. Cambiar únicamente `EXPO_PUBLIC_API_URL` en el proceso de esa sesión y reiniciar Metro/build JS; mantener mock/demo false. No sustituirla por un dominio de producción conocido. La autorización de esta fase no permite ejecutar escrituras contra APIs desplegadas; el plan posterior debe autorizar explícitamente los flujos autenticados correspondientes.

Registrar cada caso como PASS/FAIL/BLOCKED/NOT_RUN con evidencia. En esta entrega todos los casos de Android continúan **NOT_RUN**: los comandos anteriores son el procedimiento preparado para comenzar, no una ejecución acreditada.
