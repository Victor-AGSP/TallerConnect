# Bloques y evidencia discriminante

## B — Inventario

CODEX-02: intento durable por usuario/repuesto, guardado antes del POST. Datos canónicos, clave, estado pending/uncertain/confirmed. SecureStore Android y localStorage web mediante storage existente. Sin credenciales. Reintento exacto conserva clave incluso con diario nuevo; contenido distinto queda bloqueado y 409 no equivale a éxito. El formulario recupera datos y conserva el intento incierto. No se garantiza idempotencia entre dispositivos ni se borra incertidumbre por cambiar de pantalla.

B-rojo.log: salida 1 antes del cambio, pruebas UI de desmontaje y pérdida de identidad. B-verde.log: regresión focal de inventario y nuevas pruebas; B-tipos.log salida 0. La prueba adicional de reinicio crea una instancia nueva del diario sobre almacenamiento persistido, verifica aislamiento de usuario y rechazo de otro contenido. Los fixtures antiguos de formulario se preparan como usuario administrador y con almacenamiento persistente, sin cambiar mocks del backend.

Limitación: si el servidor rechaza una clave o no puede aclararse el resultado, se conserva el intento para revisión; el usuario puede reintentar exactamente la operación original, sin reemplazarla automáticamente. No hay consulta por clave acreditada para resolver todos los conflictos.
