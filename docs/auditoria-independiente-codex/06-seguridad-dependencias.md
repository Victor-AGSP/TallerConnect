# Seguridad, permisos, dependencias y deuda

## Autorización: interfaz frente a servidor

La guarda compara rol guardado con rol del layout. Esto evita montar pantallas del grupo equivocado en los casos probados; no acredita que el JWT autorice el ID ni que un usuario no pueda invocar un servicio directamente. Los servicios de escritura no constituyen una frontera de autorización: el servidor debe verificar rol, propiedad y asignación con la identidad autenticada.

| Operación | Cliente | Mecánico | Admin | Verificación disponible |
|---|---|---|---|---|
| Ver orden/vehículo | Propios | Asignados/alcance contractual | Taller | Guards/errores locales; propiedad remota BLOCKED |
| Crear/editar vehículo | Propietario | No ofrecido | No ofrecido por contrato vigente de registro Cliente | Formulario local; JWT/propiedad real BLOCKED |
| Crear/asignar orden | No | No | Sí | Cliente/panel local; autorización real BLOCKED |
| Editar presupuesto | No | **Deshabilitado en UI, D-1** | Sí | Flag false, factory y ruta real probados; invocación directa de MS3 no bloqueada por un flag de frontend |
| Enviar/aplicar envío | No | No ofrecido | Sí | Factory con canSend y ruta Admin; servidor BLOCKED |
| Aprobar/rechazar | Dueño | No | No | Formulario/ruta Cliente; propiedad remota BLOCKED |
| Reservar/iniciar 4→5 | No | No | Sí | Panel; defectos de certeza CODEX-08 |
| Marcar Lista 5→6 | No | Solo asignado | No | Comparación userId/asignación y botón deshabilitado; no prueba 403 real |
| Pedir cancelación | Dueño sin aprobación inicial | No | No | UI aproxima con estados 1–3; servidor debe comprobar hecho MS3 |
| Confirmar/entregar/devolver | No | No | Sí | Confirmaciones locales; efectos MS2/MS3 BLOCKED |
| Ingreso/ajuste/CRUD | No | Solo consulta | Sí | Grupos de ruta; no hay denegación criptográfica en el componente |
| Evidencias | Visibles a Cliente dentro de su orden | Captura en alcance asignado | Lectura de taller | Mocks verifican filtros/estado; autorización MS4 y URLs firmadas reales BLOCKED |

No se ejecutaron ataques externos ni lecturas de recursos ajenos. La prueba local que devuelve 403 comprueba reacción de interfaz, no que el backend siempre lo produzca. No se encontró prueba local de escalamiento de privilegios; la ausencia de validación remota se conserva como bloqueo.

## Decisiones D-1 a D-8

| Decisión | Estado contrastado y riesgo |
|---|---|
| D-1 | HEAD tiene `MECHANIC_EDITS_BUDGET:false`. La ruta Mecánico recibe undefined y es lectura. La rama Expo nace antes del apagado; cualquier candidata debe mantener false. No habilitar sin decisión explícita y prueba de Mecánico no asignado |
| D-2 | UI usa `/versiones`; contrato también publica `/modificacion` con copia desde aprobada y marca es_modificacion. Equivalencia no acreditada; riesgo sobre versión vigente/decisión/reservas |
| D-3 | Repuesto no publica precio de catálogo; precio manual es compatible. No justifica inventar una tabla de precios local |
| D-4 | Integridad de stock BLOCKED; no agregar consumo automático desde UI sin descartar automatismo servidor |
| D-5 | Capacidad/nuevas atenciones sin UI. Decisión de alcance; probar 409 de capacidad con mensaje útil cuando exista QA |
| D-6 | Mayúsculas de patente anteriores a auditoría. MS2 debe aclarar unicidad/case; no se demostró que cause duplicación real |
| D-7 | Dos etiquetas sin código MS2 permanecen; no se envían como estados válidos. Deuda de semántica/demo, no transición de producción demostrada |
| D-8 | Sin registro público; operación documentada pero sin UI. Definir alcance y provisión operativa de cuentas |

## Sesión, tokens, validación y datos sensibles

`storage.ts` usa SecureStore en nativo y localStorage en web. Se persisten sesión y token legacy, y authStore serializa cambios en almacenamiento. Se probó borrado/restore en suites existentes; no se efectuó análisis forense del sistema operativo. localStorage es accesible a scripts del mismo origen: riesgo condicionado a XSS/script comprometido, sin XSS demostrado aquí. Cambiarlo por cookies exigiría revisar contrato y no se propone como arreglo local inmediato sin backend.

El request interceptor adjunta el Bearer desde almacenamiento.401 protegido cierra sesión;403 no. CODEX-04 demuestra que no se distingue la generación de sesión del request y puede cerrarse una sesión posterior. Rehidratar sin backend usa datos persistidos: la UI puede conservar un rol obsoleto hasta que el servidor lo rechace. No demuestra autorización remota indebida.

La traza optativa elimina query/fragmento/cabeceras/cuerpos y no se encontró un log nuevo de token. Los logs de retry contienen método y path crudo; debe mantenerse la prohibición de incluir secretos en paths/queries, sin afirmar una fuga no observada. Se usaron exclusivamente tokens sintéticos en pruebas independientes.

Se validan varias entradas antes del HTTP, pero hay parsers Number sin safe-integer (CODEX-17), máximos contractuales omitidos en stock/umbral/observaciones y heurísticas de respuesta. Debe validarse por recurso/operación; ocultar un botón o convertir cualquier excepción a Error de texto no conserva la información necesaria para reconciliar 409/503.

## Vulnerabilidades: 22 entradas, dos advisories raíz

`npm audit --json` online se reejecutó al recuperarse la conectividad: ambas ramas devuelven 22 moderadas, cero altas/críticas. Se conservan los JSON actuales; las primeras consultas fallaron por DNS y no se contabilizan como auditorías exitosas. El artefacto histórico localizado usa un lock idéntico al actual, pero se sustituyó como evidencia principal por la ejecución independiente.

| Advisory raíz | Paquetes/condiciones | Corrección publicada y riesgo |
|---|---|---|
| [GHSA-3g3m-2fjr-6pw4 / CVE-2026-118773](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) | glob 9–14.0.1. Un recorrido abortado puede continuar haciendo I/O; afecta herramientas que confían en AbortSignal para limitar recorridos | glob 14.0.2. Supone cambio mayor para glob 10/13 del árbol; comprobar API/consumidores |
| [GHSA-g3hv-75wg-m249 / CVE-2026-118764](https://github.com/advisories/GHSA-g3hv-75wg-m249) | minimatch 7–<11.0.1. Patrones controlados y optimización≥2 pueden amplificar CPU/memoria | minimatch 11.0.1. Hay 11.0.9 en otra cadena no afectada; cambiar 9/10 a 11 puede romper consumidores |

Son vulnerabilidades de herramientas Node/transitivas, no evidencia de ejecución remota en Android/web. Para explotarlas tiene que existir control de patrones/árboles y un consumidor vulnerable. No se encontró un flujo desde formularios/servicios de la app hacia esas APIs; no se ejecutó explotación. La superficie relevante es build/test/fingerprint/CI con entradas no confiables. La composición exacta de una imagen Kubero y un APK de release no se evaluó.

No se deben llamar a todas «solo dev»: el lock marca varias rutas con dev=false en `dev`, Expo es dependencia de producción y ESLint también figura en dependencies. El campo del lock describe instalación, no qué código acaba en un bundle móvil/estático. Las versiones y todos los paths concretos están en [vulnerabilidades-22.csv](evidencias/vulnerabilidades-22.csv), y las cadenas completas en [dependency-tree.json](evidencias/dependency-tree.json).

| Entrada audit | Directa | Versiones instaladas afectadas | Cadena inmediata/vía | Entorno e impacto |
|---|---|---|---|---|
| @expo/fingerprint | No | 0.21.10 | minimatch | Core Expo → fingerprint; build/Node |
| @jest/core | No | 30.5.2 | @jest/reporters, @jest/transform, jest-config, jest-resolve-dependencies, jest-runner, jest-runtime, jest-snapshot | Jest/Babel/coverage/Node; revisar flags de instalación |
| @jest/expect | No | 30.5.2 | jest-snapshot | Jest/Babel/coverage/Node; revisar flags de instalación |
| @jest/globals | No | 30.5.2 | @jest/expect | Jest/Babel/coverage/Node; revisar flags de instalación |
| @jest/reporters | No | 30.5.2 | @jest/transform, glob | Jest/Babel/coverage/Node; revisar flags de instalación |
| @jest/transform | No | 30.5.2 | babel-plugin-istanbul | Jest/Babel/coverage/Node; revisar flags de instalación |
| babel-jest | No | 30.5.2 | @jest/transform, babel-plugin-istanbul | Jest/Babel/coverage/Node; revisar flags de instalación |
| babel-plugin-istanbul | No | 8.0.0 | test-exclude | Jest/Babel/coverage/Node; revisar flags de instalación |
| expo | Sí | 58.0.26 | @expo/fingerprint | Core Expo → fingerprint; build/Node |
| glob | No | 10.5.0, 13.0.6 | glob (advisory raíz), minimatch | Transitiva; filesystem/patrones Node; no flujo de app demostrado |
| jest | Sí | 30.5.2 | @jest/core, jest-cli | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-circus | No | 30.5.2 | @jest/expect, jest-runtime, jest-snapshot | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-cli | No | 30.5.2 | @jest/core, jest-config | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-config | No | 30.5.2 | babel-jest, glob, jest-circus, jest-runner | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-expo | Sí | 58.0.15 | jest-watch-typeahead | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-resolve-dependencies | No | 30.5.2 | jest-snapshot | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-runner | No | 30.5.2 | @jest/transform, jest-runtime | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-runtime | No | 30.5.2 | @jest/globals, @jest/transform, glob, jest-snapshot | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-snapshot | No | 30.5.2 | @jest/transform | Jest/Babel/coverage/Node; revisar flags de instalación |
| jest-watch-typeahead | No | 3.0.1 | jest | Jest/Babel/coverage/Node; revisar flags de instalación |
| minimatch | No | 10.2.6, 9.0.9 | minimatch (advisory raíz) | Transitiva; filesystem/patrones Node; no flujo de app demostrado |
| test-exclude | No | 7.0.2 | glob, minimatch | Jest/Babel/coverage/Node; revisar flags de instalación |

La sugerencia automática de npm incluye bajar Expo a 52.0.49 y Jest a 29.7.0; eso no es una corrección compatible con este proyecto. La afirmación anterior de que “solo se resuelve con audit fix --force” no está justificada: existen versiones corregidas de las dependencias raíz, pero falta una ruta compatible por consumidores/backports/actualización. No se ejecutó fix, override, downgrade ni actualización.

## Evaluación independiente de chore/expo-58.1

Rama `7c002ae`, base `08c2316`. Tiene dos commits propios y carece de los dos posteriores de Victor (apagado D-1 y documentación). No se integró ni se movió ningún ref. Se extrajo la rama a `/tmp`, se hizo `npm ci --offline` y se reejecutaron controles con su propio node_modules. Los scripts de @parcel/watcher y unrs-resolver fueron bloqueados por la política npm, consignado en log; las comprobaciones elegidas funcionaron.

Cambian siete rangos directos y 24 entradas de versión/path en lock: 23 cambios y una eliminación. React 19.3/RN 0.88.1 permanecen. Expo 58.0.26→58.1.0 sigue en SDK 58; esto no garantiza compatibilidad nativa por sí solo. Cambian `expo-modules-core` 58.1→58.2 y `@expo/fingerprint` 0.21.10→0.22.0, además de CLI/config/Metro/filesystem y otros parches. El detalle íntegro está en `expo-lock-changes.json`.

Se elimina masked-view 0.3.2: el [changelog oficial de Router58.0.33](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo-router/CHANGELOG.md) lo vuelve peer opcional para un detalle de etiqueta de retorno en iOS. También incluye correcciones de navegación, relanzamiento de Activity Android y accesibilidad. El [changelog de Expo58.1.0](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/CHANGELOG.md) recoge cambios de módulos nativos/fetch y dependencias; no es una actualización exclusivamente de tooling.

La instalación usa lock congelado; no se permitió resolver nuevas versiones. Checks: 104/1610,67/1142, tipos 0, lint 46, Doctor 20/20, ambas exportaciones 0 y audit 22. Son resultados independientes del estado anterior a D-1; se necesita preparar una futura candidata sobre Victor y revalidarla preservando lectura Mecánico, sin integrar durante esta fase.

No hay `eas.json`, `expo-updates` como dependencia directa, configuración `updates` ni `runtimeVersion` en el proyecto revisado. No puede afirmarse que EAS Update esté habilitado. Si se utiliza fuera del repo, los cambios de módulos nativos/plugin y fingerprint requieren comprobar política de runtime y una build compatible; una actualización OTA sola no valida nuevos binarios. No se compiló ni ejecutó Android.

## ESLint y deuda AUD-13 a AUD-21

Se volvió a obtener JSON detallado y blame de cada aviso. Los 46 son anteriores al rango: 26 `import/no-named-as-default-member`,15 `array-type`, tres unused, un require-import y una directiva eslint-disable sin uso. Ninguno corresponde a dependencias de hooks. Las fases no agregaron avisos, pero esa conclusión no demuestra ausencia de problemas de ciclo de vida: CODEX-03/04/10 no los detecta ESLint.

Los warnings de axios son de importación, y los de array-type de estilo. Los unused incluyen `normalizeContext`; el mapper MS4 acepta contexto textual conforme al esquema abierto del contrato, por lo que la función muerta no demuestra un defecto de normalización. El require diferido evita un ciclo; se debe corregir la directiva obsoleta sin convertirlo en una supresión amplia. Los otros unused son deuda de mantenimiento.

La CI revisada ejecuta instalación, Jest, tipos y bundle Android; no ejecuta lint, Doctor ni export web. Es una brecha de controles continuos, no un fallo demostrado de las verificaciones manuales. AUD-13 a 21 se resuelven en la matriz de 03; no se consideran cerrados por su antigüedad. No se desactivaron reglas ni se implementaron correcciones.
