# Vigencia de evidencias y pendientes

La evidencia anterior no se elimina, reetiqueta ni rehashea para esconder discrepancias.

| Evidencia anterior | Tratamiento |
|---|---|
| `fase-5-3/evidencias/qa-autenticado/qa-autenticado-resultados.csv/.json`, 58 PASS | Histórica del SHA 5a64b61 y del runner anterior. Los valores registrados fueron inspeccionados en auditoría; **no** equivale a 58 PASS del runner corregido. Presupuesto, MS4, identidad, TTL, cabeceras, archivo, cobertura y exit requieren reevaluación si se quiere acreditar una ejecución nueva. No se repitió el QA institucional |
| `qa-caducidad-natural.csv` | Evidencia histórica inspeccionada de token inmutable 200→401 tras exp en MS1/MS2. La corrección no cambia el backend ni el token histórico; no se repitió la hora de espera ni se presenta como prueba nueva del candidato |
| `fase-5-3/evidencias/navegador-firefox/*-inicio.png` | Tres imágenes vacías: no válidas como prueba de portales. Sustituidas para esta release por capturas nuevas con `/cliente`, `/mecanico`, `/administrador` y contenido inspeccionado |
| Caso Firefox `cliente-historial-vehiculo-orden-presupuesto` anterior | No había visitado presupuesto. Se reevaluó: nuevo recorrido contiene presupuesto y los tres retornos |
| Resultado Firefox anterior 20/20 | Conservado como histórico, sin usarlo como certificación actual. Nuevo resultado en `evidencias/firefox/` identifica fixtures, viewport, errores y cancelaciones |
| Prueba anterior de posición/inventario con insets cero | No acredita ausencia del doble inset. Nueva sonda de cálculo real con inset sintético 24: antes 48, después 24. Captura Android aún pendiente |
| Export Android/web anteriores | No son el artefacto candidato actual. Hay exports nuevos externos, con manifiestos hash y parámetros de compilación identificados |
| Capturas Android informadas, no disponibles | Continúan sin inspeccionar; ninguna se transforma en PASS ni se atribuye al candidato |

## Hallazgos resueltos

I-01: falsos positivos de presupuesto/MS4/SES-05, checks débiles de cabeceras/TTL y estado de salida/cobertura. Pruebas locales negativas y positivas, incluidas funciones del runner real. La validación es para el dataset QA descrito de la orden 1; un cambio legítimo del dataset se señala como fallo, no se acepta silenciosamente.

I-02: captura antes de finalizar la redirección y nombre de recorrido no realizado. Ahora se comprueban ruta, encabezado, frames y entrada al presupuesto. Se conservan cancelaciones de solicitudes producidas al navegar; los demás errores fallan el proceso.

I-04, parte SafeArea: doble padding reproducido y corregido. No se equipara una prueba del paquete con una comprobación del notch físico. Los ScrollView anidados preexistentes no se refactorizan sin un defecto bloqueante reproducido.

M-01: la suite de 54 y SafeArea entran en `test:regression`. M-02: esta documentación separa el SHA del HTTP histórico del candidato. M-03: el Alert de MechanicUpdatePanel cancela una confirmación de registro; no garantiza protección global de cambios sin guardar. M-04: RoleStack muerto se conserva; limpieza no necesaria para congelar la release.

## Pendientes que no se cierran

SCRUM-141, 143 y 215: APK/instalación de Juan. SCRUM-164: imagen efectivamente visualizada en Android. SCRUM-165: regresión Android completa. SCRUM-187: vehículos con nulos en Android (solo está autorizada una futura ampliación local). SCRUM-194: teclado. SCRUM-195: pantalla compacta real. SCRUM-226: error MS4 simulado y recuperación en Android. SCRUM-228: recorrido Android. SCRUM-147: escalamiento documentado. SCRUM-161 y 167: coordinación/acta. SCRUM-203: aceptación expresa de excepción funcional; el literal local interno continúa.

Para SCRUM-187 los campos nulos del contrato son `anio` y `kilometraje`, presentes como campos. El servidor local no se amplió con datos nulos durante esta fase. No se modificó el dataset institucional. Presencia de payloads unitarios `sinAnio`/`sinKilometraje` no permite cerrar el ticket físico.

No se cambian estados ni títulos de la matriz de 112. `evidencias/integridad.json` acredita la igualdad con fase 5.3 y cuenta 98 COMPLETADA/14 pendientes.
