/** Unidades de un repuesto que se quieren usar. */
export interface RequiredPart {
  partId: string;
  quantity: number;
}

/** Disponibilidad de un repuesto para la cantidad requerida. */
export interface PartAvailability {
  partId: string;
  name: string;
  providerName: string;
  required: number;
  stock: number;
  reservedForOrder: number;
  committedElsewhere: number;
  available: number;
  enough: boolean;
  missing: number;
}

/** Resultado de validar varios repuestos a la vez. */
export interface AvailabilityResult {
  orderId: string | null;
  allAvailable: boolean;
  parts: PartAvailability[];
}
