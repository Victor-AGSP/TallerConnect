# Índice de evidencia

Todos los comandos de validación guardan stdout/stderr en `.log` y su salida real, comando, fecha UTC y duración en `.json`. Un proceso lanzado no se contabiliza como comprobación completada hasta disponer de su salida. No hay credenciales reales en estos fixtures.

| Grupo | Archivos / alcance |
|---|---|
| Estado inicial | `repositorio-inicial.json`, `backend-inicial.json`, `inicial-{jest,regresion,tipos,lint}.*` |
| Recuperación del presupuesto | `presupuesto-rojo.*`, `presupuesto-verde.*`, `correccion1-final-*` |
| Paginación MS1/MS2 | `paginacion-rojo.*`, `paginacion-final-*` |
| Notificaciones | `notificaciones-rojo.*`, `notificaciones-final-*`, `notificaciones-formato-lint.*` |
| Retry | `retry-rojo.*`, `retry-verde-confirmado.*`, `retry-{jest,regresion,tipos,lint}.*` |
| MS3 incremental | `ms3-rojo.*`, `ms3-verde.*`, `ms3-{jest,regresion,tipos,lint}.*` |
| IDs y verificación adicional | `ids-recuperacion-rojo.*`, `ids-recuperacion-verde.*`, `ids-{jest,regresion,tipos,lint}.*` |
| Fixtures y rutas | `fixtures-*.log`, `rutas-control.log`, `mutacion-*.log`, `mutaciones-y-fixtures.json` |
| Deuda anterior de IDs | `ids-residuales-aislado.*`, `ids-residuales-origen.log`; dos rechazos esperados fallan en copia aislada, fuera de la suite candidata |
| Expo y npm | `expo-diferencias.json`, `dependencias-audit-red.log`, `dependencias-detalle.json`, `doctor-red.*` |
| Validación final | `validacion-final.json`, `final-*.log/json`, `backend-final.json`, `repositorio-final.json` |
| Navegador | `web/result.json`, capturas PNG y los intentos anteriores identificados |
| Artefactos exportados | `exportaciones-sha256.json`: hashes de los archivos de web/Android generados bajo `/tmp` |

Las ejecuciones rojas tienen salida 1 esperada y fallos de aserción identificables. `mutacion-mecanico-captura-harness.log` es un intento de mutación con error de sintaxis, sustituido por una mutación válida. `mutacion-recurso-ajeno.log` documenta una inyección amplia; la prueba discriminante de la aserción nueva es **`mutacion-recurso-ajeno-focal.log`**. `retry-verde.log` incluyó una ruta de prueba inexistente; su sustituto válido es `retry-verde-confirmado.log`. Los errores de ajuste inicial del harness no se presentan como defectos del producto ni se excluyen del expediente.

Las variantes intermedias de lint/pruebas que detectaron errores de implementación o mocks se conservan. Solo los cuatro controles completos posteriores a cada corrección y `final-*` respaldan los commits/cierre. Doctor salida 1 y npm audit salida 1 se interpretan según su contenido; no son verdes.

`SHA256SUMS.txt` se verifica desde la raíz del repositorio con:

```bash
sha256sum --quiet -c docs/estabilizacion-fase-3-6/evidencias/SHA256SUMS.txt
```

Incluye los siete informes, evidencias y cuatro scripts de reproducción; excluye el propio manifiesto. No incluye bundles voluminosos ni las copias temporales de mutaciones.
