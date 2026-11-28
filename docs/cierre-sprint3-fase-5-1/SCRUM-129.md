# SCRUM-129 — Unificar tipos compartidos sin duplicar reglas de negocio

## Hallazgo y contraste con 180

La auditoría identifica duplicación del catálogo TipoDistribuidor, schemas y proyecciones MS 3. SCRUM-180 ya inventaría el problema y no se vuelve a auditar/reclasificar. Backend readonly schemas/catalogo.py define un único Literal oficial/generico (línea 13), ProveedorSalida.tipo_distribuidor y RepuestoSalida.proveedor_tipo_distribuidor.

## Reproducción y corrección

Nueva shared-inventory-contract demuestra que el adaptador anterior no consumía el mapper común: **2 FAIL/4 PASS**, exit 1. Los dos contraejemplos sustituyen temporalmente la salida del mapper contractual para comprobar que el consumidor real recibe la misma regla; cuatro casos conservan el rechazo de IDs inválidos del adaptador.

Fuente única de valores/tipo: src/constants/distributor.ts (DISTRIBUTOR_TYPES/DistributorType). Fuente única Zod: src/schemas/distributor.schema.ts; part-dto y provider-dto consumen distributorTypeSchema.optional(). Los nombres públicos PartDistributorType y ProviderDistributorType se conservan como alias, no nuevos Literals independientes.

Los cinco DTO de parts.dto son alias de los contratos canónicos part.dto/provider.dto, con campos compatibles. parts.mapper delega en mapPartResponse/mapProviderResponse y solo adapta providerId/supplierId, customThreshold/ownThreshold y partCount/partsCount. Se elimina su validador independiente de entero seguro: la conversión usa requireContractId del mapper común. La frontera histórica de inventario sigue exigiendo tipo number, aplica sus fallbacks previos y conserva INVALID_INVENTORY_RESPONSE; no se obliga al mapper canónico a cambiar su tolerancia a IDs textuales.

Part/SparePart y Provider/Supplier permanecen separados por necesidades de consumidores. PagedList de UI y PaginatedList contractual conservan metadatos distintos; presupuestos de texto decimal y gestión numérica no se fusionan. No se incorpora ninguna regla de reserva/consumo/stock del backend ni se agregan campos requeridos a la API. El tipo de distribuidor sigue opcional en respuestas móviles por compatibilidad actual, aunque backend lo declare obligatorio; esa diferencia se documenta, no se oculta.

## Archivos y validación

- src/dto/part.dto.ts
- src/dto/parts.dto.ts
- src/dto/provider.dto.ts
- src/mappers/parts.mapper.ts
- src/schemas/part-dto.schema.ts
- src/schemas/provider-dto.schema.ts
- Nuevos: src/constants/distributor.ts, src/schemas/distributor.schema.ts y __tests__/shared-inventory-contract.test.ts.

Después: **12 suites/239 PASS,0 FAIL**, exit 0: schemas/DTO/mappers, MS 3 real anonimizado, regresión estricta, servicios, disponibilidad, formularios, vistas e inventario. TypeScript exit 0; lint exit 0/0 errores/46 advertencias previas. No se modificaron expectativas ni fixtures existentes. Evidencias SCRUM-129-*.

Referencia verificable de centralización: buscar `oficial.*generico` en src/constants, src/dto, src/schemas; la definición de valores queda en distributor.ts. Referencias a distributorTypeSchema en los dos esquemas; mapPartResponse/mapProviderResponse en parts.mapper. No quedan reglas independientes de mapeo de los mismos campos en esas proyecciones.

## Commit, límites y estado

Commit: `refactor(SCRUM-129): centralizar tipos y validaciones compartidos`; resolver SHA con `git log -1 --format=%H -- src/constants/distributor.ts`, fijado en resumen final.

**Estado técnico final: COMPLETADA**, con validación global satisfactoria registrada en 05. Solo contratos locales/fixtures; sin consultas autenticadas ni cambio del backend.

Comentario Jira: «Se centralizó TipoDistribuidor y su schema Zod; DTO equivalentes son alias y proyecciones de inventario consumen mappers canónicos conservando modelos públicos y compatibilidad. Dos contraejemplos detectaban reglas independientes antes;239 pruebas focalizadas pasan después, tipos/lint sin errores. Ver SCRUM-129.md y commit del resumen final». No se modificó Jira.

## Referencia definitiva Fase 5.1

Commit independiente: `e2e19e47710bcf89cfec9137d61a45ab7f2a265e`. Validación global: [05-validacion-final.md](05-validacion-final.md). Sin cambios de Jira ni publicación.
