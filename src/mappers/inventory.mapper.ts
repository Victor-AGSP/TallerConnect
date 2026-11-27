import type {
  AvailabilityResponseDto,
  PartAvailabilityDto,
} from '@/dto/inventory.dto';
import type {
  AvailabilityResult,
  PartAvailability,
} from '@/models/inventory.model';

export const INVALID_AVAILABILITY_RESPONSE =
  'La respuesta de disponibilidad de stock no tiene el formato esperado.';

const isInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value);

function mapPartAvailability(dto: PartAvailabilityDto): PartAvailability {
  if (
    !isInteger(dto?.repuesto_id) ||
    !isInteger(dto.requerido) ||
    !isInteger(dto.disponible) ||
    !isInteger(dto.faltan) ||
    typeof dto.alcanza !== 'boolean'
  ) {
    throw new Error(INVALID_AVAILABILITY_RESPONSE);
  }

  return {
    partId: String(dto.repuesto_id),
    name: typeof dto.nombre === 'string' ? dto.nombre : '',
    providerName: typeof dto.proveedor_nombre === 'string' ? dto.proveedor_nombre : '',
    required: dto.requerido,
    stock: isInteger(dto.stock) ? dto.stock : 0,
    reservedForOrder: isInteger(dto.reservado_para_orden) ? dto.reservado_para_orden : 0,
    committedElsewhere: isInteger(dto.comprometido_otras_ordenes)
      ? dto.comprometido_otras_ordenes
      : 0,
    available: dto.disponible,
    enough: dto.alcanza,
    missing: dto.faltan,
  };
}

export function mapAvailabilityResponse(
  dto: AvailabilityResponseDto,
): AvailabilityResult {
  if (!dto || typeof dto.disponible !== 'boolean' || !Array.isArray(dto.repuestos)) {
    throw new Error(INVALID_AVAILABILITY_RESPONSE);
  }

  return {
    orderId: isInteger(dto.orden_id) ? String(dto.orden_id) : null,
    allAvailable: dto.disponible,
    parts: dto.repuestos.map(mapPartAvailability),
  };
}
