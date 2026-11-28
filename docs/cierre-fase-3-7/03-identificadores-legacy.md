# Bloque B — Identificadores antiguos y recuperación

## Formatos y origen

El problema de fase 3.6 no era una migración de IDs del backend. Los contratos MS1/MS2/MS3 usan enteros positivos; el móvil solo puede representarlos con precisión hasta `Number.MAX_SAFE_INTEGER`. Los modelos de presentación usan su string decimal exacto. Los prefijos `usr-001`, `veh-001`, `ot-00124` pertenecen a fixtures/adaptadores demo y etiquetas históricas; no hay una tabla documentada que los vincule a un ID real.

Además, algunas fronteras reales anteriores aceptaban Number('1e3') como 1000, enteros inseguros en mappers o cualquier string en rutas. El agregador administrativo asociaba IDs quitando caracteres. Eso podía transformar una referencia o vincular dos recursos sin identidad acreditada.

No se observaron datos ni incidentes de usuarios reales. El impacto es condicionado a respuestas antiguas, bookmarks, rutas persistidas o sesiones demo reutilizadas con servicios reales. No se consultaron cuentas desplegadas para buscar esos casos.

## Política aplicada

Commit `d0aee7c`. Se reutiliza `parseContractId`/`requireContractId`, sin extracción de dígitos ni redondeo:

| Entrada | Tratamiento |
|---|---|
| entero positivo seguro o string decimal canónico como `'124'` | Aceptado sin cambiar su identidad |
| `Number.MAX_SAFE_INTEGER` | Aceptado exactamente |
| mayor que MAX_SAFE, cero o negativo | Rechazado para IDs |
| `'ot-00124'`, `'veh-001'`, `'1e3'`, `'01'`, `'+1'`, espacios | Error explícito; no se envía una petición reinterpretada |
| alias de campos históricos de vehículo con ID decimal canónico | Se conserva compatibilidad de lectura |
| dos alias con IDs distintos en la misma respuesta | Respuesta incompatible; no se elige uno silenciosamente |

Se reforzaron las fronteras reales de órdenes, vehículos, presupuestos, repuestos y proveedores, sus mappers y el esquema de identidad MS1. Los identificadores de datos de MS3 se separan de contadores/offsets que admiten cero. Los modelos y adaptadores demo conservan sus IDs ficticios dentro de su modo explícito. La etiqueta visual `OT-...` no se usa para resolver identidad ni construir una ruta real.

Los errores de ruta indican abrir el recurso desde el listado actualizado. Se eliminaron las asociaciones heurísticas del agregador administrativo: si dos referencias no son exactamente iguales, no se unen por sus dígitos. Esto no crea una correspondencia alternativa.

## Persistencia y enlaces antiguos

No existe un inventario local autoritativo que permita migrar un ID prefijado a un entero real. No se modificaron datos del backend ni registros persistidos. La sesión local guarda el modelo de usuario y token; el diario de inventario conserva clave, usuario/repuesto e intención. Los listados y DTO mapeados no constituyen una base local para remapeo de IDs.

Procedimiento de recuperación:

1. Conservar la referencia antigua como evidencia; no quitarle prefijos ni probar IDs inferidos.
2. Volver al inicio/listado y abrir el recurso que el servidor presenta a la identidad autenticada. Reemplazar el bookmark por esa URL decimal.
3. Si la sesión proviene del modo demo o de un snapshot incompatible, cerrar sesión e iniciar con la cuenta QA autorizada. El login real valida la identidad MS1; no editar manualmente USER_DATA ni tokens para hacerlos coincidir.
4. Si existe un movimiento incierto en el diario, conservarlo y conciliarlo antes de sustituir claves, limpiar almacenamiento o repetir la intención. No hay migración automática entre namespaces ni garantía entre dispositivos.
5. Si el servidor entrega IDs incompatibles, conservar la respuesta sanitizada y solicitar una correspondencia o corrección contractual al equipo responsable. No modificar la base desde el móvil.

## Evidencia discriminante

`B-rojo-confirmado` obtiene 22 fallos y 3 casos de conservación antes de corregir; dos contraejemplos adicionales de límites/alias también fallan antes de su solución. `B-verde-final` pasa 27/27. Se prueban rutas sin HTTP ante IDs inválidos, creación de orden sin Number permisivo, mappers, precisión segura, compatibilidad decimal y asociación exacta.

La prueba histórica que esperaba enviar `/proveedores/3%2F..%2Frepuestos` se ajustó al contrato entero: ahora exige error y cero peticiones. Su respuesta mock encolada era innecesaria y contaminaba el siguiente 404; se retiró la respuesta, no el caso de 404. No se relajó el contrato para conservar esa expectativa antigua.

Cierre B y final Victor: 122 suites/1801 pruebas, regresión 85/1333, tipos 0, ESLint 46 advertencias, salidas 0. CODEX-17 se considera corregido localmente para estas fronteras y contraejemplos. No se declara soporte de IDs reales superiores al límite seguro ni una migración global de datos históricos.
