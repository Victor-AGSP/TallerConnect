import type { PartPageResponseDto, PartResponseDto } from '@/dto/part.dto';
import type { PaginatedList } from '@/models/pagination.model';
import type { Part } from '@/models/part.model';
import { requireContractId } from '@/services/api/ids';

/**
 * Mapea un repuesto devuelto por la API Gateway al modelo Part de la aplicación.
 */
export function mapPartResponse(dto: PartResponseDto): Part {
  return {
    id: String(requireContractId(dto.repuesto_id, 'El identificador del repuesto es incompatible. Actualiza el listado.')),
    name: dto.nombre,
    providerId: String(requireContractId(dto.proveedor_id, 'El identificador del proveedor es incompatible. Actualiza el listado.')),
    providerName: dto.proveedor_nombre,
    stock: dto.stock,
    customThreshold: dto.umbral_particular,
    effectiveThreshold: dto.umbral_efectivo,
    belowThreshold: dto.bajo_umbral,
  };
}

/**
 * Mapea una página de repuestos devuelta por la API Gateway.
 */
export function mapPartPageResponse(dto: PartPageResponseDto): PaginatedList<Part> {
  return {
    items: dto.repuestos.map(mapPartResponse),
    total: dto.total,
    offset: dto.desde,
    limit: dto.limite,
  };
}
