import { Vehicle } from '@/models/vehicle.model';
import { VehicleResponseDto } from '@/dto/vehicle.dto';
import { parseContractId } from '@/services/api/ids';

/**
 * Mapea un vehículo devuelto por la API Gateway al modelo Vehicle de la aplicación.
 */
type LegacyVehicleResponseDto = {
  id?: number;
  vehiculo_id?: number;
  patent?: string;
  patente?: string;
  license_plate?: string;
  plate?: string;
  brand?: string;
  marca?: string;
  model?: string;
  modelo?: string;
  year?: number | null;
  anio?: number | null;
  mileage?: number | null;
  kilometraje?: number | null;
  clientId?: number;
  client_id?: number;
  owner_id?: number;
  ownerId?: number;
};

/**
 * Mantiene el contrato oficial MS2 y admite los formatos
 * anteriores de Victor como compatibilidad de lectura.
 * En ambos formatos el identificador debe ser un entero y el año y el
 * kilometraje deben venir informados, aunque sea con `null`.
 */
export function mapVehicleResponse(
  dto: VehicleResponseDto | LegacyVehicleResponseDto
): Vehicle {
  if (!dto || typeof dto !== 'object') {
    throw new Error('Respuesta de vehículo inválida.');
  }

  const raw = dto as LegacyVehicleResponseDto &
    Partial<VehicleResponseDto>;

  const id = raw.vehiculo_id ?? raw.id;
  const plate =
    raw.patente ?? raw.patent ??
    raw.license_plate ?? raw.plate;

  const brand = raw.marca ?? raw.brand;
  const model = raw.modelo ?? raw.model;

  const year = raw.anio !== undefined ? raw.anio : raw.year;
  const mileage = raw.kilometraje !== undefined ? raw.kilometraje : raw.mileage;

  const owner =
    raw.cliente_id ?? raw.clientId ??
    raw.client_id ?? raw.owner_id ?? raw.ownerId;

  const idAliases = [raw.vehiculo_id, raw.id].filter((value) => value !== undefined);
  const ownerAliases = [raw.cliente_id, raw.clientId, raw.client_id, raw.owner_id, raw.ownerId].filter((value) => value !== undefined);
  if (idAliases.some((value) => parseContractId(value) !== parseContractId(id)) ||
    ownerAliases.some((value) => parseContractId(value) !== parseContractId(owner))) {
    throw new Error('Respuesta de vehículo inválida: identificadores contradictorios. Actualiza el listado.');
  }

  // Leo (e33c215): el contrato MS2 entrega enteros; un ID en texto se rechaza.
  // Victor (CODEX-17): además debe ser un entero seguro positivo.
  const validId = typeof id === 'number' && parseContractId(id) !== null;

  const validOwner =
    owner === undefined ||
    (typeof owner === 'number' && parseContractId(owner) !== null);

  if (
    !validId ||
    typeof plate !== 'string' ||
    plate.trim().length === 0 ||
    typeof brand !== 'string' ||
    typeof model !== 'string' ||
    !(year === null || (typeof year === 'number' && Number.isInteger(year))) ||
    !(mileage === null || (
      typeof mileage === 'number' &&
      Number.isInteger(mileage)
    )) ||
    !validOwner
  ) {
    throw new Error('Respuesta de vehículo inválida. Actualiza el listado; no se reinterpretan identificadores antiguos.');
  }

  // Si incluye cliente_id, debe ser el entero del contrato MS2.
  if ('cliente_id' in raw && !Number.isInteger(raw.cliente_id)) {
    throw new Error('Respuesta de vehículo inválida.');
  }

  return {
    id: String(id),
    plate,
    brand,
    model,
    year: year as number | null,
    mileage: mileage as number | null,
    ownerId: owner === undefined ? undefined : String(owner),
  };
}


/**
 * Mapea una lista de vehículos devuelta por la API Gateway.
 * Un cuerpo que no es arreglo se rechaza para no mostrarlo como "sin vehículos".
 */
export function mapVehiclesResponseList(dtos: VehicleResponseDto[]): Vehicle[] {
  if (!Array.isArray(dtos)) {
    throw new Error('Respuesta de vehículos inválida.');
  }
  return dtos.map(mapVehicleResponse);
}
