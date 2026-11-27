# Bloques y evidencia discriminante

## B — Inventario

CODEX-02: intento durable por usuario/repuesto, guardado antes del POST. Datos canónicos, clave, estado pending/uncertain/confirmed. SecureStore Android y localStorage web mediante storage existente. Sin credenciales. Reintento exacto conserva clave incluso con diario nuevo; contenido distinto queda bloqueado y 409 no equivale a éxito. El formulario recupera datos y conserva el intento incierto. No se garantiza idempotencia entre dispositivos ni se borra incertidumbre por cambiar de pantalla.

B-rojo.log: salida 1 antes del cambio, pruebas UI de desmontaje y pérdida de identidad. B-verde.log: regresión focal de inventario y nuevas pruebas; B-tipos.log salida 0. La prueba adicional de reinicio crea una instancia nueva del diario sobre almacenamiento persistido, verifica aislamiento de usuario y rechazo de otro contenido. Los fixtures antiguos de formulario se preparan como usuario administrador y con almacenamiento persistente, sin cambiar mocks del backend.

Limitación: si el servidor rechaza una clave o no puede aclararse el resultado, se conserva el intento para revisión; el usuario puede reintentar exactamente la operación original, sin reemplazarla automáticamente. No hay consulta por clave acreditada para resolver todos los conflictos.

## C — Resultados distribuidos

CODEX-08/09: reserva valida DTO completo, identidad de orden y aplicacion_confirmada=true; errores tipados pending/rejected/uncertain/incompatible. Solo el 503 con hecho/IDs/ruta de reintento válidos acredita persistencia. El panel respeta applied=false. Envío exige envio_confirmado=true y aplicacion_confirmada=false para mostrar pendiente.

CODEX-10: al montar presupuesto enviado consulta GET envio-inicial y estado MS2; reconstruye pendiente aun si el panel fue remontado. Retry utiliza la aplicación idempotente y valida estado_aplicado/historial. No se reenvía versión enviada.

CODEX-11 parcial: consulta antes de crear, recupera borrador existente, comprueba versión esperada y consulta otra vez tras timeout/409. Un borrador compatible no prueba la autoría ni identidad global del intento. Se presenta como borrador disponible para revisar. D-2 no cambia.

C-rojo.log: salida 1, cuatro contraejemplos antes del cambio. C-verde.log: salida 0, cinco suites/63 casos; C-tipos.log salida 0. Los fixtures de 503 se corrigen al DTO acreditado; un detail suelto ahora es incertidumbre, no persistencia. Los bloqueos de reserva diferida y conciliación del backend siguen abiertos.
