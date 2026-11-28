# Validación web local real

Se ejecutó Firefox **160.0.1** real, en modo headless, mediante WebDriver BiDi. La aplicación fue una exportación Expo del código candidato, con autenticación y servicios HTTP reales del frontend apuntando a **`http://127.0.0.1:8099/api`**. Ese destino es un servidor de fixtures sin upstream, con usuarios `@example.invalid` y tokens sintéticos. No se utilizaron cuentas reales, APIs desplegadas ni adaptadores mock de la aplicación.

La evidencia es [web/result.json](evidencias/web/result.json): **23 comprobaciones PASS y 1 BLOCKED**, cero solicitudes externas y cero errores de consola en la ejecución final. Esto es **navegador real con backend simulado**, no integración autenticada real. Las escrituras de login/perfil afectan únicamente al servidor de fixtures.

| Rol | Recorridos ejecutados |
|---|---|
| Administrador | Login; listado/detalle de orden; abrir selector de mecánico y ver su carga desde HTTP; gestión del presupuesto; repuestos; inventario; proveedores; retorno; recarga y enlace directo; 503 simulado y recuperación |
| Mecánico | Login; órdenes; detalle asignado con acción de lista para entrega y sin asignación administrativa; presupuesto sin gestión/envío; retorno; recarga/enlace directo; 503 simulado y recuperación |
| Cliente | Login y preparación MS2 comprobada en el servidor local; vehículos; orden; presupuesto; retorno; recarga/enlace directo; 503 simulado y recuperación |
| Cliente, notificaciones | BLOCKED: no hay ruta/bandeja en modo real. Servicios cubiertos por Jest, sin presentarlos como recorrido de navegador |

Los recorridos de gestión verifican carga y exposición de controles; no se ejecutaron altas de repuestos/proveedores, movimientos de stock, decisiones de presupuesto ni transiciones distribuidas en el navegador. Esos escenarios se simulan en Jest. El botón del Mecánico se verificó visible y autorizado; no se confirmó una entrega durante el humo.

Capturas de ejemplo: [presupuesto Admin](evidencias/web/admin-presupuesto.png), [Mecánico en lectura](evidencias/web/mecanico-presupuesto-lectura.png), [orden Cliente](evidencias/web/cliente-orden.png). Todas las capturas del resultado final están bajo `evidencias/web/`.

## Reproducción exacta, sin instalar dependencias

Desde la raíz del frontend, exportar con variables de proceso; no editar `.env`:

```bash
env CI=1 EXPO_NO_DOTENV=1 EXPO_PUBLIC_APP_ENV=development EXPO_PUBLIC_API_URL=http://127.0.0.1:8099/api EXPO_PUBLIC_USE_MOCK_AUTH=false EXPO_PUBLIC_USE_MOCK_SERVICES=false EXPO_PUBLIC_DEMO_WORKFLOW=false EXPO_PUBLIC_ENABLE_NOTIFICATIONS_API=true node node_modules/expo/bin/cli export --platform web --output-dir /tmp/phase36-web-local
python3 scripts/qa-phase36-server.py
```

En otra terminal, con un perfil temporal nuevo y puerto 9238 disponible:

```bash
mkdir -p /tmp/phase36-firefox
firefox --headless --no-remote --profile /tmp/phase36-firefox --remote-debugging-port 9238
```

En otra terminal:

```bash
node scripts/qa-phase36-browser.mjs
```

El servidor solo escucha loopback; no accede a servicios reales. El harness intercepta solicitudes del navegador y bloquea destinos externos. Cada rol tiene un contexto de almacenamiento independiente. Los sockets y Firefox necesitaron autorización del entorno porque el sandbox impide abrir puertos locales; no se agregaron dependencias.

Para repetir manualmente los mismos flujos, abrir `http://127.0.0.1:8099/login`, usar `administrador@example.invalid`, `mecanico@example.invalid` o `cliente@example.invalid`, con contraseña **de fixture** `QA-only-123`. Son identidades que solo existen en el script local. El servidor rechaza otros usuarios. El script automatizado controla los 503 mediante `/__qa/control`, exclusivamente local.

## Incidencias del harness

El primer intento completó Admin pero reutilizó almacenamiento al abrir el siguiente rol: se corrigió creando un userContext por identidad. El segundo sirvió `index.html` para rutas dinámicas y produjo errores de hidratación React 418. Se corrigió el servidor para resolver `index.html` de cada ruta y las plantillas `[id].html` exportadas. La repetición eliminó esos errores sin cambiar la aplicación. Los intentos se conservan como `intento1-harness.json`, `intento2-servidor.json` e `intento3.json`; no se usan como evidencia final de regresiones del producto.

La última repetición utiliza la exportación final del código `36701dc`. No se cambió `app.json`, la configuración web de producción ni el routing del despliegue. La correcta resolución de rutas por un host de producción sigue siendo una comprobación de infraestructura.

## Validaciones que continúan pendientes

No se ejecutó Android en dispositivo/emulador, cámara/galería real, retorno físico, permisos nativos ni uso de SecureStore en hardware. La exportación Android solo acredita bundling. Tampoco se validó autorización con JWT real, aislamiento de dos Clientes/Mecánicos, CORS desplegado, persistencia en servicios ni invariantes de stock. Estos puntos requieren el entorno QA y los responsables indicados en readiness.
