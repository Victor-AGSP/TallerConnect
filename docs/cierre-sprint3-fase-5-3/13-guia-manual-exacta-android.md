# 13 — Guía manual exacta Android (una sola sesión, ~25 minutos)

Lo que sigue es lo único que requiere una persona frente al teléfono. Todo lo demás se ejecutó automáticamente (ver `09-validaciones-globales.md`). Esta guía **no** genera APK ni usa EAS (responsabilidad de Juan; SCRUM-141/143/215 excluidas).

## 0. Preparación (en el computador)

```bash
cd /home/victor/Documents/Proyectos/TallerConnect-fase-5-3
git log -1 --oneline        # debe mostrar el último commit de la rama fix/sprint3-qa-navegacion-fase-5-3
```

Sesión A — integración institucional (pasos 1 a 5):

```bash
EXPO_PUBLIC_APP_ENV=integration \
EXPO_PUBLIC_API_URL=https://api-tallerconnect.inf.uct.cl/api \
EXPO_PUBLIC_USE_MOCK_AUTH=false EXPO_PUBLIC_USE_MOCK_SERVICES=false \
npx expo start --clear
```

Escanear el QR con Expo Go en el teléfono Android. Antes de empezar, en el teléfono: Ajustes → Pantalla → Tamaño de fuente = predeterminado; anotar el modelo y la versión de Android para el informe. Si se quiere grabar la pantalla por cable:

```bash
adb devices -l                         # debe listar el teléfono como "device"
adb exec-out screencap -p > captura.png
```

Cada captura se nombra `AND-<paso>-<descripcion>.png`.

## 1. Navegación «‹ Atrás» como Cliente (SCRUM-228)

1. Iniciar sesión con `cliente@pruebas.cl`. Debe aparecer **Mi taller** sin botón «‹ Atrás». Captura `AND-1a-inicio-cliente`.
2. Pulsar **Ver mis vehículos** → «Mis vehículos». Arriba a la izquierda debe verse «‹ Atrás». Captura `AND-1b-mis-vehiculos`.
3. Pulsar el vehículo **ABCD12** (Toyota Yaris 2015) → detalle. Verificar «‹ Atrás» arriba **sin desplazar** y que al final de la página **no** hay «Volver a vehículos». Captura arriba y al final: `AND-1c`, `AND-1d`.
4. En el detalle, pulsar **Ver detalle de la orden** de la orden **1** → «Orden #1, En reparación». Desplazar hasta las evidencias: «‹ Atrás» debe seguir visible arriba y no debe existir «Volver» al final. Captura `AND-1e-orden-final`.
5. Pulsar **Ver presupuesto** → presupuesto aprobado de $52.000. Pulsar «‹ Atrás» tres veces: debe volver a Orden #1 → ABCD12 → Mis vehículos. Una cuarta vez → Mi taller.
6. Repetir 4–5 usando el **gesto/botón Atrás del sistema** en lugar del botón: los destinos deben ser idénticos. En Mi taller, el gesto Atrás debe salir de la app o dejarla en segundo plano, **nunca** volver al login.

Resultado esperado: PASS si cada pantalla secundaria muestra un único «‹ Atrás» arriba y ningún «Volver» al pie.

## 2. Datos nulos de vehículos (SCRUM-187)

No ejecutable hoy sin crear datos: el dataset real no tiene campos nulos (verificado por API: 0 nulos en los 7 vehículos del Cliente) y el servidor de fixtures `qa-phase37-server.py` solo sirve un vehículo completo. Crear vehículos reales está prohibido en esta fase. Opciones, a decidir por el responsable: (a) que el equipo backend incorpore al dataset QA un vehículo sin año ni kilometraje, o (b) autorizar una extensión local del fixture con ese vehículo. Con cualquiera de las dos: Cliente → Mis vehículos → abrir el vehículo con nulos y comprobar que no aparece `null`, `undefined` ni `NaN`. Captura `AND-2-nulos`.

## 3. Teclado en motivo de rechazo (SCRUM-194)

Requiere un presupuesto en estado **enviado**; en el dataset real el único presupuesto del Cliente está aprobado y no se debe crear ni modificar ninguno. Usar la sesión B (fixture: presupuesto 5 de la orden 31, enviado): Cliente → orden 31 → Ver presupuesto → **Rechazar presupuesto** → tocar el campo de motivo. Verificar que el teclado no tapa el campo ni el botón de confirmar, que se puede escribir y desplazar, y que «Volver» de la confirmación cancela sin enviar. **No pulsar «Confirmar rechazo».** Capturas `AND-3a-teclado`, `AND-3b-campo-visible`.

## 4. SafeArea en pantalla compacta (SCRUM-195)

En un teléfono de pantalla pequeña (≤ 5,5″ o ancho lógico ≤ 360 dp) o con «Tamaño de visualización» al máximo: abrir Mi taller, Orden #1 e Inventario (Mecánico). Verificar que «‹ Atrás» y los títulos no quedan bajo la barra de estado o el notch y que el último botón no queda bajo la barra de navegación. Prestar atención al **inventario del Mecánico** (pestañas en un `SafeAreaView` propio sobre otro `AppScreen`): anotar si hay un margen superior duplicado. Capturas `AND-4a..c`.

## 5. Evidencias como Cliente (SCRUM-164, visualización)

Sesión A, Cliente → Orden #1 → **Ver evidencias**: deben listarse 2 (presupuesto, reparación) y no la de diagnóstico. Abrir una fotografía: debe mostrarse la imagen de prueba. Capturas `AND-5a-lista`, `AND-5b-foto`. Con esto SCRUM-164 queda con evidencia inspeccionable.

## 6. Escenarios simulados (sesión B, SCRUM-226 y SCRUM-194)

```bash
# Terminal 1: fixtures solo-loopback (no contacta servicios institucionales)
python3 scripts/qa-phase37-server.py --root /tmp/tallerconnect-android-fixture-web
# Terminal 2: redirigir el puerto del teléfono al computador
adb reverse tcp:8099 tcp:8099
EXPO_PUBLIC_APP_ENV=development EXPO_PUBLIC_API_URL=http://127.0.0.1:8099/api \
EXPO_PUBLIC_USE_MOCK_AUTH=false EXPO_PUBLIC_USE_MOCK_SERVICES=false npx expo start --clear
```

(El servidor exige un directorio bajo `/tmp`; basta con que exista, la app se carga desde Metro.) Identidades sintéticas: `cliente@example.invalid` / `QA-only-123` (y `mecanico@…`, `administrador@…`).

- **SCRUM-226**: `curl -X POST http://127.0.0.1:8099/__qa/control -d '{"error_path":"/api/evidencias"}'`, luego Cliente → orden 31 → Ver evidencias: debe mostrarse el mensaje de error con «Reintentar» y la app no debe cerrarse. Captura `AND-6-error-ms4-SIMULADO.png` (el nombre debe decir SIMULADO).
- Restaurar: `curl -X POST http://127.0.0.1:8099/__qa/control -d '{"error_path":null}'`.

## 7. Regresión Android con SDK 58 (SCRUM-165)

Repetir con Mecánico y Administrador en la sesión A: inicio → cada tarjeta del panel → «‹ Atrás». Anotar cualquier pantalla en blanco, cierre o texto cortado. Mecánico: Mis órdenes asignadas → orden 1 → evidencias (3) → Inventario → filtro de aceite Toyota (stock 1). Administrador: Vehículos (8) → Órdenes → orden 1 → Repuestos → Proveedores. **No** pulsar acciones de escritura (registrar, asignar, cambiar estado, subir, aprobar, rechazar).

## Entrega

Dejar las capturas en `docs/cierre-sprint3-fase-5-3/evidencias/android/` y avisar: se calcularán sus hashes, se inspeccionarán y se actualizarán SCRUM-164, 165, 187, 194, 195, 226 y 228.
