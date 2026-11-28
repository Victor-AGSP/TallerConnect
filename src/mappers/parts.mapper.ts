import type {
  SparePartResponseDto,
  SparePartsPageDto,
  SupplierDetailResponseDto,
  SupplierResponseDto,
  SuppliersPageDto,
} from '@/dto/parts.dto';
import type {
  PagedList,
  SparePart,
  Supplier,
  SupplierDetail,
} from '@/models/parts.model';
import { mapPartResponse } from './part.mapper';
import { mapProviderResponse } from './provider.mapper';

/** Mensaje para respuestas que no cumplen el contrato del MS3. */
export const INVALID_INVENTORY_RESPONSE =
  'La respuesta del servicio de inventario no es válida.';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Conserva el mensaje público del adaptador de inventario al rechazar un contrato. */
function inventoryResponse<T>(map: () => T): T {
  try {
    return map();
  } catch {
    throw new Error(INVALID_INVENTORY_RESPONSE);
  }
}

function requireArray(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(INVALID_INVENTORY_RESPONSE);
  }
  return value;
}

function toNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' ? value : null;
}

/**
 * Mapea un `RepuestoSalida` al modelo SparePart.
 */
export function mapSparePartResponse(dto: SparePartResponseDto): SparePart {
  if (!isObject(dto) || typeof dto.repuesto_id !== 'number' || typeof dto.proveedor_id !== 'number') {
    throw new Error(INVALID_INVENTORY_RESPONSE);
  }

  // Compatibilidad de entrada del adaptador de inventario, no otra regla de negocio.
  // La conversión/validación de IDs y la transformación contractual son compartidas.
  const part = inventoryResponse(() => mapPartResponse({
    ...dto,
    nombre: dto.nombre ?? '',
    proveedor_nombre: dto.proveedor_nombre ?? '',
    stock: typeof dto.stock === 'number' ? dto.stock : 0,
    umbral_particular: toNumberOrNull(dto.umbral_particular),
    umbral_efectivo: toNumberOrNull(dto.umbral_efectivo),
    bajo_umbral: dto.bajo_umbral === true,
  }));

  return {
    id: part.id,
    name: part.name,
    supplierId: part.providerId,
    supplierName: part.providerName,
    stock: part.stock,
    ownThreshold: part.customThreshold,
    effectiveThreshold: part.effectiveThreshold,
    belowThreshold: part.belowThreshold,
  };
}

/**
 * Mapea un `ProveedorSalida` al modelo Supplier.
 */
export function mapSupplierResponse(dto: SupplierResponseDto): Supplier {
  if (!isObject(dto) || typeof dto.proveedor_id !== 'number') throw new Error(INVALID_INVENTORY_RESPONSE);

  const provider = inventoryResponse(() => mapProviderResponse({
    ...dto,
    nombre: dto.nombre ?? '',
    contacto: dto.contacto ?? '',
    cantidad_repuestos: typeof dto.cantidad_repuestos === 'number' ? dto.cantidad_repuestos : 0,
  }));

  return {
    id: provider.id,
    name: provider.name,
    contact: provider.contact,
    partsCount: provider.partCount,
  };
}

/**
 * Mapea un `ProveedorDetalle` con sus repuestos.
 */
export function mapSupplierDetailResponse(
  dto: SupplierDetailResponseDto,
): SupplierDetail {
  const supplier = mapSupplierResponse(dto);

  return {
    ...supplier,
    parts: requireArray(dto.repuestos).map((item) =>
      mapSparePartResponse(item as SparePartResponseDto),
    ),
  };
}

/**
 * Mapea una `PaginaRepuestos`.
 */
export function mapSparePartsPage(
  dto: SparePartsPageDto,
): PagedList<SparePart> {
  if (!isObject(dto)) throw new Error(INVALID_INVENTORY_RESPONSE);

  const items = requireArray(dto.repuestos).map((item) =>
    mapSparePartResponse(item as SparePartResponseDto),
  );

  return {
    items,
    total: typeof dto.total === 'number' ? dto.total : items.length,
  };
}

/**
 * Mapea una `PaginaProveedores`.
 */
export function mapSuppliersPage(
  dto: SuppliersPageDto,
): PagedList<Supplier> {
  if (!isObject(dto)) throw new Error(INVALID_INVENTORY_RESPONSE);

  const items = requireArray(dto.proveedores).map((item) =>
    mapSupplierResponse(item as SupplierResponseDto),
  );

  return {
    items,
    total: typeof dto.total === 'number' ? dto.total : items.length,
  };
}
