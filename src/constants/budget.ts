/**
 * Catálogos de presupuestos que publica el contrato de MS3 (`/ms3/openapi.json`).
 * Son la única definición de estos valores: los tipos del modelo y del DTO,
 * los esquemas Zod y las validaciones de los mappers se derivan de estas listas.
 */

/** Estados de una versión de presupuesto. */
export const BUDGET_VERSION_STATUSES = ['borrador', 'enviada', 'aprobada', 'rechazada'] as const;

/** Decisiones del cliente sobre una versión enviada. */
export const BUDGET_DECISION_VALUES = ['aprobado', 'rechazado'] as const;

/** Efectos que una decisión o un envío producen en la orden del MS2. */
export const BUDGET_ORDER_EFFECTS = [
  'esperando_aprobacion',
  'en_reparacion',
  'esperando_repuestos',
  'cancelado',
] as const;

/** Tipos de ítem de una versión de presupuesto. */
export const BUDGET_ITEM_TYPES = ['repuesto', 'mano_de_obra'] as const;