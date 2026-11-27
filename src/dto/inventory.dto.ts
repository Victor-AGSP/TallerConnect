/**
 * Contrato de disponibilidad de stock (MS3, Inventario).
 * Ruta Gateway: POST /api/inventario/disponibilidad — no mueve stock.
 */

/** `ItemRequerido`: unidades enteras que se quieren usar de un repuesto. */
export interface RequiredPartDto {
  repuesto_id: number;
  cantidad: number;
}

/** `ConsultaDisponibilidad`. Con `orden_id` cuenta lo que esa orden ya reservó. */
export interface AvailabilityRequestDto {
  orden_id?: number | null;
  items: RequiredPartDto[];
}

/** `DisponibilidadRepuesto`. */
export interface PartAvailabilityDto {
  repuesto_id: number;
  nombre: string;
  proveedor_nombre: string;
  requerido: number;
  stock: number;
  reservado_para_orden: number;
  comprometido_otras_ordenes: number;
  disponible: number;
  alcanza: boolean;
  faltan: number;
}

/** `ResultadoDisponibilidad`. */
export interface AvailabilityResponseDto {
  orden_id: number | null;
  disponible: boolean;
  repuestos: PartAvailabilityDto[];
  presupuesto_id?: number | null;
  version?: number | null;
}
