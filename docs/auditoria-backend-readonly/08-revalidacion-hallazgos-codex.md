**08-revalidacion-hallazgos-codex.md**

“Confirmado” conserva el alcance de la evidencia original o estática. Ninguna fila acredita por sí sola una escritura desplegada.

| ID | Evidencia original y nueva evidencia | Causa, impacto y responsabilidad | Corrección y validación pendiente |
|---|---|---|---|
| CODEX-01 | Faltaban llamadas móviles de consumo/liberación. O2:767/:956 no invocan MS3; liberación solo oportunista en RP3:117 | Cierre incompleto; **MS2, MS3, contrato y negocio** | Definir consumo/remanentes y coordinación. Confianza alta estática; QA P/R/A y fallos pendiente |
| CODEX-02 | Clave descartada en `PartManagement.tsx:339`. I3:131 sí deduplica por clave | Nueva clave repite intención; **FRONTEND MÓVIL** | Persistir intento y reconciliar. MS3 no puede reconocer dos claves como una intención. Confianza alta; respuesta perdida real pendiente |
| CODEX-03 | `authStore.ts:185` publica sesión antes del perfil. MS2 `clientes.py:89` ofrece preparación recuperable | Readiness y recuperación ausentes; **FRONTEND MÓVIL**, dependencia MS2 | Estado de perfil por sesión, single-flight y recuperación. Alta; concurrencia QA pendiente |
| CODEX-04 | `interceptors.ts:304` acepta 401 antiguo como vigente | Cierre de sesión posterior; **FRONTEND MÓVIL** | Generación de sesión en solicitudes/interceptor. Alta; no requiere cambio backend |
| CODEX-05 | `pagination.ts:37` convierte página inválida en éxito parcial. MS2 responde arrays contractuales | Manejo de respuesta inválida; **FRONTEND MÓVIL** | Rechazar toda página inválida. Alta; backend normal no legitima el éxito parcial |
| CODEX-06 | Simulación de desplazamientos offset. O2:627 y vehículos:106 sí tienen orden por ID | Completitud concurrente limitada; **RESPONSABILIDAD COMPARTIDA/MS2/contrato** | Deduplicar localmente; acordar consistencia si se exige completitud. Alta sobre límite; caso de inserción al comienzo no representa altas normales de ID ascendente |
| CODEX-07 | Exactamente 5.000 produce error. MS2 publica total | Frontera local incorrecta; **FRONTEND MÓVIL** | Usar total como metadato y definir límite coherente; no tratarlo como snapshot. Alta; probar 4.999/5.000/5.001 |
| CODEX-08 | `order-lifecycle.service.ts:251` supone aplicación; :254 confunde 503. RI3:424 distingue pendiente; gateway puede fallar antes | Falsa certeza; **FRONTEND MÓVIL/contrato** | Validar DTO y estado de aplicación. Alta; `applied:false` no es éxito válido del DTO actual, pero la robustez sigue defectuosa |
| CODEX-09 | Heurística 503 en `budget-edit-actions.ts:23`. RP3:425 consulta MS2 antes de enviar; main MS3:112 devuelve 503 previo | “Enviado” sin hecho; **FRONTEND MÓVIL/contrato** | Exigir IDs/hecho o reconciliar. Alta; cubrir 503 previo y posterior |
| CODEX-10 | `sendPending` local desaparece al refrescar. RP3:435/:449 permiten consultar hecho y reintentar aplicación como Admin | Recuperación no reconstruida; **FRONTEND MÓVIL**, dependencia MS3/MS2 | Recuperar al abrir; no reenviar versión. Alta; pérdida de respuesta y sesión nueva pendientes |
| CODEX-11 | Mock persistía dos versiones tras dos POST. P3:185 rechaza otro borrador y usa lock | Dos intentos cliente confirmados; duplicación backend **no incondicional**; **COMPARTIDA** | Reconciliar 409/timeout; acordar identidad/precondición para garantía fuerte. Alta sobre guard; duplicación con avance intermedio requiere QA |
| CODEX-12 | Una consulta de 100 cancelaciones. O2:152 implementa páginas, orden y total | Truncamiento móvil; **FRONTEND MÓVIL** | Paginar o cargar incrementalmente. Alta; 101 solicitudes y cambios concurrentes |
| CODEX-13 | Tope móvil de 2.000 usuarios. MS1 ordena por ID y devuelve total | Selector incompleto; **FRONTEND MÓVIL** | Eliminar agotamiento falso; respetar páginas. Alta; 2.001 usuarios |
| CODEX-14 | Mutación desconectó ruta y suites seleccionadas pasaron | Cobertura de composición; **FRONTEND MÓVIL** | Pruebas de rutas con carga y acciones. Backend no modifica el diagnóstico. Evidencia histórica; no reejecutada |
| CODEX-15 | Retry ignora `Retry-After`. Gateway lo expone por CORS | Reintento prematuro; **FRONTEND MÓVIL** | Interpretar espera, cancelación y presupuesto. Alta; mantener escrituras sin retry automático |
| CODEX-16 | Auditoría anterior registró 22 entradas moderadas | Dependencias/herramientas; **FRONTEND MÓVIL/INFRAESTRUCTURA** | Revalidar advisories y candidata compatible en fase autorizada. No se consultó estado actual ni se ejecutó npm audit aquí |
| CODEX-17 | Number cambia ID mayor que precisión segura | Parser móvil; **FRONTEND MÓVIL/contrato** | Rechazar pérdida de precisión. Modelos examinados usan Integer, sin evidencia de IDs reales de ese tamaño. Alta sobre parser; impacto remoto condicionado |
| CODEX-18 | Health anterior degradado | Disponibilidad; **INFRAESTRUCTURA**, MS1/MS4/gateway según diagnóstico | Nueva ventana QA y trazas. Se conserva como observación histórica; no se afirma caída actual |

**D-2 actualizada**

Ambos endpoints de creación de versión marcan `es_modificacion=true` si existe una aprobación vigente (`P3:211`). `/modificacion` copia explícitamente la versión aprobada; `/versiones` puede copiar la última, con excepciones para una modificación rechazada.

Queda resuelta la duda sobre la marca de modificación. Continúa pendiente decidir qué versión base debe presentar la acción móvil y validar los efectos sobre reservas y estado.
