# Bloque C — Candidata Expo 58.1 independiente

## Referencias y preservación

| Referencia | SHA / ubicación |
|---|---|
| Victor después de A y B | `d0aee7c11f69bc42569c5dc76688c5ef2fd9d8cd` |
| Candidata nueva | `estabilizacion/expo-58.1-fase-3-7@f9d282f171a57452c8237ea9e1f80f4ef3519933` |
| Worktree nuevo | `/tmp/tallerconnect-expo-fase-3-7` |
| Base de la candidata nueva | `d0aee7c`, exactamente el cierre funcional actualizado |
| Candidata anterior preservada | `chore/expo-58.1@7c002ae4b6acd575ff02dbf55cb91bd57375edc9` |
| Base anterior | `08c231689a571f1060145aad9ad109c42b6f82a3`, anterior a D-1 y fases 3.5/3.6 |

No se cambió la rama anterior ni su worktree. No se hizo merge/rebase ni integración en Victor. La candidata nueva incluye A/B y conserva D-1 false. Su único commit propio modifica `package.json`, `package-lock.json` y el registro del plugin `expo-image` en `app.json`.

## Selección de versiones

Se consultaron el [manifiesto oficial SDK 58](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/bundledNativeModules.json) y el paquete publicado `expo@58.1.0`. Antes de utilizar su `bundledNativeModules.json` se verificó la integridad SHA-512 del tarball contra los metadatos de npm. La evidencia exacta y las versiones están en [expo-plan-dependencias.json](evidencias/expo-plan-dependencias.json).

| Paquete | Victor instalado/rango de origen | Candidata |
|---|---|---|
| expo | 58.0.26 / ~58.0.26 | 58.1.0 / ~58.1.0 |
| @expo/ui | 58.0.29 / ~58.0.29 | 58.0.30 / ~58.0.30 |
| expo-constants | 58.0.14 / ~58.0.14 | 58.0.16 / ~58.0.16 |
| expo-font | 58.0.11 / ~58.0.11 | 58.0.12 / ~58.0.12 |
| expo-glass-effect | 58.0.5 / ~58.0.5 | 58.0.6 / ~58.0.6 |
| expo-image | 58.0.18 / ~58.0.18 | 58.0.19 / ~58.0.19 |
| expo-router | 58.0.32 / ~58.0.32 | 58.0.33 / ~58.0.33 |
| expo-splash-screen | 58.0.14 / ~58.0.14 | 58.0.15 / ~58.0.15 |
| react-native-screens | 4.30.0 / ~4.30.0 | 4.30.1 / ~4.30.1 |
| jest-expo | 58.0.15 / ~58.0.15 | 58.0.16 / ~58.0.16 |

React 19.3.0, React DOM 19.3.0 y React Native 0.88.1 permanecen. No se cambia de SDK. Se alinearon diez paquetes, no se copiaron sin revisión los siete rangos antiguos. El plugin de imagen lo reclama el chequeo de configuración nativa y ya estaba identificado en la candidata anterior.

El lock registra 34 entradas de versión/path distintas de Victor: [diff detallado](evidencias/expo-lock-diferencias.json). Incluye `expo-modules-core` 58.2.0 y fingerprint 0.22.0. La actualización no es exclusivamente de JavaScript: los [cambios oficiales de Expo 58.1.0](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/CHANGELOG.md) también afectan módulos nativos/fetch.

## Instalación y validación

Se generó el lock con `npm install --package-lock-only --ignore-scripts` y después se ejecutó **`npm ci` estándar**, ambos con salida 0 mediante acceso autorizado a npm y solo dentro del worktree. No se cambió el lock de Victor. Las versiones instaladas y el hash final del lock están en `repositorio-y-candidatas.json`.

La política npm existente bloqueó scripts de @parcel/watcher y unrs-resolver; no se desactivó ni se aprobó código adicional. Se comprobó que ambos módulos cargan con los binarios distribuidos: `expo-nativos-tooling.json`, salida 0. Esto acredita tooling en el host, no compilación de la aplicación Android.

| Validación | Resultado final |
|---|---|
| Jest / regresión | 122/1801 y 85/1333, salidas 0 |
| TypeScript / ESLint | 0 errores y 46 advertencias, salidas 0 |
| Doctor | 20/20, salida 0 |
| Export web / Android | Salidas 0 / 0 |
| Firefox con fixtures | 24/24 PASS, cero errores de consola/destinos externos |
| Auditoría completa | 22 moderadas, salida 1 por advisories válidos |

La primera exportación Android y el cierre de Jest fallaron por cuota al escribir en `/tmp`; los logs conservan `Disk quota exceeded`/errno -122. Se liberó solo la caché de descargas de esta fase y se repitieron los controles con temporales/cachés del workspace. Los archivos `expo-cierre-*` reemplazan como evidencia final a esas ejecuciones fallidas; no se ocultaron ni se contó un fallo de entorno como éxito.

## Nativo, EAS Update y recomendación

Doctor sin duplicados, los manifests y ambos exports son favorables. Falta compilar/ejecutar en Android: imágenes, splash, navegación, SecureStore, cámara/galería y retorno físico requieren el primer humo de dispositivo. El export Hermes no es un APK.

No hay configuración EAS Update/runtimeVersion, `eas.json` ni dependencia directa expo-updates en las candidatas. Si existe una configuración externa, se debe evaluar su runtime: una actualización solo puede ejecutarse con el código nativo compatible, según la [documentación oficial](https://docs.expo.dev/eas-update/runtime-versions/). No se publicó una OTA ni se propuso resolver cambios nativos mediante una OTA aislada.

**Recomendación favorable condicionada:** utilizar esta rama para el primer humo Android y autorizar posteriormente su integración si ese humo y la revisión del diff resultan satisfactorios. No integrar la candidata antigua ni reemplazar el árbol actualizado por ella. Los 22 avisos de herramientas siguen abiertos; Expo no se presenta como solución de seguridad ni como autorización de producción.

Para verificar las referencias sin integrar:

```bash
git show --stat f9d282f
git diff d0aee7c..f9d282f -- package.json package-lock.json app.json
git merge-base Victor estabilizacion/expo-58.1-fase-3-7
git rev-parse chore/expo-58.1
```
