# Fase 3.5 — Correcciones exclusivas del frontend móvil

Base: Victor@6d2e0cc83f517c1741833171fb6f2b8cd4aab833. Backend de lectura: 9e4df5428d171be4b5c1ed507f2620ae7438e461.

No se cambia backend, gateway, bases, frontend web de terceros, dependencias ni .env. No hay escrituras remotas, push o merge. D-1 permanece false; D-2 pendiente de negocio; D-3 precio manual; D-4 sin consumo/liberación automática. CODEX-16 queda fuera de esta implementación.

## Línea base ejecutada

| Control | Resultado actual |
|---|---|
| Backend SHA-256 | 1027 registros, salida 0; sin permisos de escritura |
| Git | Victor, árbol inicialmente limpio |
| Jest | salida 0; 104 suites, 1611 pruebas |
| Regresión | salida 0; 67 suites, 1143 pruebas |
| TypeScript | salida 0 |
| ESLint | salida 0; deuda previa conservada |
| Expo Doctor | intento npx sin red: salida 1 por DNS; copia instalada con red: salida 1, 19/20, siete paquetes desalineados |

Scripts reales: npm test, npm run test:regression, npm run typecheck, npm run lint, Expo Doctor instalado; exportación web con expo export --platform web y Android con npm run export:android. No se integrará chore/expo-58.1 ni se actualizarán paquetes.

Los resultados históricos no sustituyen estas ejecuciones. Evidencias: evidencias/inicial-*.log y resultados-iniciales.json.

## Bloque A

Causa: el interceptor carecía de identidad de sesión y el perfil se preparaba después de publicar autenticación sin estado recuperable.

Pruebas discriminantes: auth-phase35.test.ts, cuatro casos fallan antes (A-rojo.log, salida 1) y pasan después. Regresión focal: cinco suites, 44 pruebas, salida 0 (A-verde.log); tipos salida 0. Sesión con generación de proceso; requests antiguos no cierran sesión nueva. Perfil idle/preparing/ready/error/not_required, preparación compartida, validación de identidad, recuperación al rehidratar y guard de requests MS2. La UI muestra preparación/fallo/reintento sin declarar perfil listo después de error. La autenticación deja de esperar la latencia de MS2.

No se acredita revocación global de JWT ni integración autenticada real. El backend mantiene sus bloqueos de inventario.
