# Validación final — Fase 5.1

Ejecutada el 28-11-2026 en el worktree `/tmp/tallerconnect-fase-5-1-20261128`, rama `fix/sprint3-cierre-pendientes-fase-5-1`, código HEAD `04921b1f66dc0dd657306a7589a4c924ff4897e8`. El commit documental posterior solo registra resultados. Node 26.13.1/npm 12.2.3; Expo 58.1; Linux. Sin sesiones autenticadas, Android físico, APK ni escrituras remotas.

## Entorno y dependencias

Se reutilizó node_modules del worktree de integración mediante enlace temporal. No se ejecutó una instalación nueva `npm ci`: la auditoría precedente acreditó límites de red/cuota, y esta fase no necesita cambiar dependencias. No se afirma haber acreditado una instalación limpia. package.json,package-lock.json,app.json, Jest y .env no cambiaron. `CI=1`, `EXPO_NO_DOTENV=1`, `EXPO_NO_TELEMETRY=1`; el runner elimina EXPO_PUBLIC heredadas y fija base institucional/modo real para exportar. El enlace temporal se retira antes de dejar Git limpio; los dependencias originales no se eliminan.

## Resultados

| Comprobación | Resultado efectivo |
|---|---|
| Jest completo bruto |144 suites/2065 PASS,0 FAIL, exit 0|
| Carpetas vigentes |142 suites/2033 PASS|
| Carpetas archivadas |2 suites/32 PASS: retry 14, env 18; ejecutan imports actuales vía aliases|
| Duplicados demostrados |25 cuerpos de test con tokens idénticos:14 retry+11 env;2065−25=2040. No son 25 evidencias independientes. No se modifica descubrimiento Jest ni archivos archivados.|
| Regresión |89 suites/1412 PASS,0 FAIL, exit 0; las tres suites nuevas se ejecutan por completo y focal, no se cambia configuración para añadirlas artificialmente a regresión.|
| Focal final cuatro tickets |9 suites/101 PASS,0 FAIL, exit 0|
| Revisión adicional de salida sin JSON |4 suites/21 PASS, exit 0, ver final-advertencias; no aumenta conteo de pruebas únicas.|
| TypeScript |exit 0, sin errores|
| ESLint |exit 0,0 errores/46 advertencias previas|
| Expo Doctor |Primer intento sandbox exit 1 al parsear salida npx expo config; reintento fuera del sandbox con herramienta ya instalada:20/20, exit 0. Ambos registros conservados.|
| Exportación web |PASS, exit 0,61 archivos; artefacto en/tmp/tc 51-export-web|
| Exportación Android |PASS, exit 0,29 archivos; artefacto en/tmp/tc 51-export-android. Es un bundle, no un APK.|
| Escaneo adicional Android |Gateway oficial presente; solo 1 literal Metro http://localhost:8081 permitido por script existente, sin otras URLs locales|
| Escaneo adicional web estricto |FAIL por 2 literales localhost de tooling(Axios/origen y parsing Expo Linking), ya descritos por auditoría 5.0. Gateway oficial presente. No se cambia código ni se declara resuelto SCRUM-203, excluido de esta fase. No es un fallo de exportación.|
| Integridad backend |1027/1027 hashes,0 adicionales,0 faltantes,0 modificados,0 archivos con bits de escritura|
| Integridad Git |fsck exit 0; refs originales/worktrees principal e integración intactos; origin/main continúa e 8 c 089 d; solo nueva rama avanza|

Los conteos son ejecuciones del runner, no una medida de cobertura funcional ni de aceptación real del Sprint. El análisis AST cuenta cuerpos de it/test; los casos parametrizados pueden producir más ejecuciones, por eso el cuerpo raíz env tiene 16 declaraciones pero 19 ejecuciones. No se descuentan las siete variantes archivadas como si fueran duplicados probados.

## Advertencias y límites

Las salidas completas/focales con JSON del runner no emitieron mensajes act() ni Expo Router; una ejecución adicional `--verbose --silent=false` sin JSON tampoco los emitió. No se eliminaron avisos globalmente. Los spies de consola se limitan a los casos de seguridad que inspeccionan argumentos y se restauran al terminar. Se mantienen registrados como antecedente los avisos de overlapping act, entorno act y rutas extraneous de la auditoría anterior; su ausencia en estas corridas no acredita corregir el harness. Las 46 advertencias ESLint se conservan literalmente en final-lint.txt y en cada validación por ticket. No se corrigen problemas ajenos al alcance.

Los HTTP fallidos/reintentos de pruebas son escenarios locales deliberados. No se ocultó una caída real ni se confundió fixture con consulta autenticada. El escaneo web fallido queda en final-bundles.* y bundles-verificados.json;localhost-web-contextos.json identifica los dos contextos. No se añaden excepciones nuevas a scripts/configuración de producto. Las mitigaciones móviles no resuelven D-4 ni B-01…B-11.

## Comandos exactos y códigos de salida

Cada registro JSON contiene comando, fecha UTC, segundos, HEAD, rama y variables públicas permitidas. El TXT conserva stdout/stderr; los espacios finales de salida de herramientas no se editan. `git diff --check` de código/documentación excluye únicamente esos logs literales. El runner conserva el exit_code del subproceso; su propio proceso de registro termina 0 incluso cuando el chequeo falla: leer siempre exit_code del JSON.

### final-jest

Fecha UTC:2026-11-28 T 17:39:28.140947+00:00; exit_code:0; duración:32.58 s.

```text
node node_modules/jest/bin/jest.js --runInBand --watchman=false --json --outputFile=docs/cierre-sprint3-fase-5-1/evidencias/final-jest-resultados.json --cacheDirectory=/tmp/tc51-jest-cache
```

Registro: [JSON](evidencias/final-jest.json), [salida](evidencias/final-jest.txt).

### final-regresion

Fecha UTC:2026-11-28 T 17:40:12.793139+00:00; exit_code:0; duración:39.84 s.

```text
node node_modules/jest/bin/jest.js --runInBand --config jest.regression.config.cjs --watchman=false --json --outputFile=docs/cierre-sprint3-fase-5-1/evidencias/final-regresion-resultados.json --cacheDirectory=/tmp/tc51-jest-cache
```

Registro: [JSON](evidencias/final-regresion.json), [salida](evidencias/final-regresion.txt).

### final-focal

Fecha UTC:2026-11-28 T 17:40:42.981318+00:00; exit_code:0; duración:17.09 s.

```text
node node_modules/jest/bin/jest.js --runInBand --watchman=false --verbose --silent=false --runTestsByPath src/__tests__/diagnostic-logging.test.tsx __tests__/empty-state-catalog.test.tsx __tests__/shared-inventory-contract.test.ts __tests__/notifications-phase35.test.ts __tests__/notifications-safety-phase36.test.ts __tests__/client-notifications-entry-phase37.test.tsx __tests__/client-notifications-route-phase37.test.tsx src/__tests__/notifications.service.test.ts __tests__/mapper-regression.test.ts --json --outputFile=docs/cierre-sprint3-fase-5-1/evidencias/final-focal-resultados.json --cacheDirectory=/tmp/tc51-jest-cache
```

Registro: [JSON](evidencias/final-focal.json), [salida](evidencias/final-focal.txt).

### final-advertencias

Fecha UTC:2026-11-28 T 17:41:36.152937+00:00; exit_code:0; duración:2.81 s.

```text
node node_modules/jest/bin/jest.js --runInBand --watchman=false --verbose --silent=false --runTestsByPath __tests__/sprint3-semana1-juan.test.tsx __tests__/sprint3-semana3-juan.test.tsx __tests__/client-notifications-route-phase37.test.tsx __tests__/retry-budget-phase36.test.ts --cacheDirectory=/tmp/tc51-jest-cache
```

Registro: [JSON](evidencias/final-advertencias.json), [salida](evidencias/final-advertencias.txt).

### final-types

Fecha UTC:2026-11-28 T 17:39:28.139519+00:00; exit_code:0; duración:3.89 s.

```text
npm run typecheck
```

Registro: [JSON](evidencias/final-types.json), [salida](evidencias/final-types.txt).

### final-lint

Fecha UTC:2026-11-28 T 17:39:28.140968+00:00; exit_code:0; duración:7.96 s.

```text
npm run lint -- --no-cache
```

Registro: [JSON](evidencias/final-lint.json), [salida](evidencias/final-lint.txt).

### final-doctor

Fecha UTC:2026-11-28 T 17:39:39.874912+00:00; exit_code:1; duración:0.17 s.

```text
node /home/victor/.npm/_npx/c15e4b19a90d9797/node_modules/expo-doctor/build/index.js
```

Registro: [JSON](evidencias/final-doctor.json), [salida](evidencias/final-doctor.txt).

### final-doctor-reintento

Fecha UTC:2026-11-28 T 17:40:02.829404+00:00; exit_code:0; duración:1.48 s.

```text
node /home/victor/.npm/_npx/c15e4b19a90d9797/node_modules/expo-doctor/build/index.js
```

Registro: [JSON](evidencias/final-doctor-reintento.json), [salida](evidencias/final-doctor-reintento.txt).

### export-web

Fecha UTC:2026-11-28 T 17:39:39.880450+00:00; exit_code:0; duración:3.14 s.

```text
node node_modules/expo/bin/cli export --platform web --output-dir /tmp/tc51-export-web --max-workers 2
```

Registro: [JSON](evidencias/export-web.json), [salida](evidencias/export-web.txt).

### export-android

Fecha UTC:2026-11-28 T 17:40:12.794391+00:00; exit_code:0; duración:10.07 s.

```text
node node_modules/expo/bin/cli export --platform android --output-dir /tmp/tc51-export-android --max-workers 2
```

Registro: [JSON](evidencias/export-android.json), [salida](evidencias/export-android.txt).

### final-bundles

Fecha UTC:2026-11-28 T 17:41:03.706834+00:00; exit_code:1; duración:0.04 s.

```text
python3 docs/cierre-sprint3-fase-5-1/evidencias/verificar-bundles.py
```

Registro: [JSON](evidencias/final-bundles.json), [salida](evidencias/final-bundles.txt).

## Reproducciones antes/después

- 151: sondas exactas del auditor y nueva suite 10 casos: antes 5 FAIL/5 PASS; después 9 suites 137 PASS. La causa privada sigue accesible por identidad, pero no se serializa públicamente.
- 196: sentinelas del catálogo en seis consumidores reales: antes 6 FAIL/1 PASS; después 10 suites 197 PASS. El séptimo caso conserva error≠vacío.
- 129: delegación a mappers comunes: antes 2 FAIL/4 PASS; después 12 suites 239 PASS. No se modifican expectativas existentes.
- 131: verificador documental: antes 17 omisiones+2 rutas obsoletas; después 61/61, sin desfases;6 suites 78 PASS.

Los JSON/TXT de cada ticket conservan comandos y fallos anteriores.No se atribuyen al código final fallos que son pruebas deliberadas contra la versión anterior.
