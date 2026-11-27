import { isMockModeEnabled } from '@/config/env';
import type { AvailabilityRequestDto, AvailabilityResponseDto } from '@/dto/inventory.dto';
import {
  INVALID_AVAILABILITY_RESPONSE,
  mapAvailabilityResponse,
} from '@/mappers/inventory.mapper';
import { mockParts } from '@/mocks/parts.mock';
import type { AvailabilityResult, RequiredPart } from '@/models/inventory.model';
import { apiClient } from '@/services/api/client';
import { requireContractId } from '@/services/api/ids';
import { normalizeApiError } from '@/services/api/interceptors';

const USE_MOCKS = isMockModeEnabled();

/** Límites de `ConsultaDisponibilidad` / `ItemRequerido` (MS3). */
export const AVAILABILITY_MAX_ITEMS = 100;
export const AVAILABILITY_MAX_QUANTITY = 1_000_000;

function toPositiveInteger(value: string, message: string): number {
  return requireContractId(value, message);
}

/** Valida la consulta antes de enviarla, con las reglas del contrato. */
export function buildAvailabilityRequest(
  items: RequiredPart[],
  orderId?: string,
): AvailabilityRequestDto {
  if (items.length === 0) {
    throw new Error('Agrega al menos un repuesto para verificar su stock.');
  }
  if (items.length > AVAILABILITY_MAX_ITEMS) {
    throw new Error(`Se pueden verificar como máximo ${AVAILABILITY_MAX_ITEMS} repuestos a la vez.`);
  }

  return {
    ...(orderId
      ? { orden_id: toPositiveInteger(orderId, 'El identificador de la orden no es válido.') }
      : {}),
    items: items.map((item) => {
      if (
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > AVAILABILITY_MAX_QUANTITY
      ) {
        throw new Error('La cantidad de cada repuesto debe ser un número entero positivo.');
      }
      return {
        repuesto_id: toPositiveInteger(item.partId, 'El repuesto indicado no es válido.'),
        cantidad: item.quantity,
      };
    }),
  };
}

/**
 * Inventario de repuestos (MS3) a través de la API Gateway.
 */
export const inventoryService = {
  /**
   * Indica si alcanza el stock para usar los repuestos indicados, sin
   * reservar ni descontar nada. Con `orderId` cuenta como disponible lo que
   * esa orden ya tiene reservado.
   *
   * Ruta Gateway: POST /api/inventario/disponibilidad (Mecánico o Administrador).
   */
  async checkAvailability(
    items: RequiredPart[],
    orderId?: string,
  ): Promise<AvailabilityResult> {
    const payload = buildAvailabilityRequest(items, orderId);

    if (USE_MOCKS) {
      // Modo sin backend: solo el stock físico de los datos locales.
      const totals = new Map<number, number>();
      for (const item of payload.items) {
        totals.set(item.repuesto_id, (totals.get(item.repuesto_id) ?? 0) + item.cantidad);
      }
      const parts = [...totals].map(([id, required]) => {
        const part = mockParts.find((candidate) => candidate.id === String(id));
        const available = part?.stock ?? 0;
        return {
          partId: String(id),
          name: part?.name ?? `Repuesto ${id}`,
          providerName: part?.providerName ?? '',
          required,
          stock: available,
          reservedForOrder: 0,
          committedElsewhere: 0,
          available,
          enough: available >= required,
          missing: Math.max(0, required - available),
        };
      });
      return {
        orderId: payload.orden_id != null ? String(payload.orden_id) : null,
        allAvailable: parts.every((part) => part.enough),
        parts,
      };
    }

    try {
      const response = await apiClient.post<AvailabilityResponseDto>(
        '/inventario/disponibilidad',
        payload,
      );
      return mapAvailabilityResponse(response.data);
    } catch (error: unknown) {
      if (error instanceof Error && error.message === INVALID_AVAILABILITY_RESPONSE) {
        throw error;
      }
      const normalized = normalizeApiError(error);
      throw new Error(normalized.message || 'No fue posible verificar el stock de los repuestos.');
    }
  },
};

/* ------------------------------------------------------------------ */
/* Stock, alertas, movimientos y umbral general (MS3, gateway 3.1.0)   */
/* ------------------------------------------------------------------ */

export type ManualMovementType = 'ingreso' | 'ajuste';

export interface PartStock {
  partId: string;
  name: string;
  providerName: string;
  stock: number;
  committed: number;
  available: number;
  effectiveThreshold: number | null;
  belowThreshold: boolean;
  commitments: { orderId: string; committed: number }[];
}

export interface StockAlert {
  partId: string;
  name: string;
  providerName: string;
  stock: number;
  effectiveThreshold: number;
  missing: number;
}

export interface StockMovement {
  id: string;
  partId: string;
  type: string;
  quantity: number;
  orderId: string | null;
  providerId: string | null;
  at: string;
  registeredById: string;
}

export interface MovementPage {
  nextOffset: number;
  items: StockMovement[];
  total: number;
}

interface StockDto {
  repuesto_id: number; nombre: string; proveedor_nombre: string; stock: number; comprometido: number;
  disponible: number; umbral_efectivo: number | null; bajo_umbral: boolean;
  compromisos?: { orden_id: number; comprometido: number }[];
}
interface AlertDto { repuesto_id: number; nombre: string; proveedor_nombre: string; stock: number; umbral_efectivo: number; faltan: number }
interface MovementDto {
  movimiento_id: number; repuesto_id: number; tipo: string; cantidad: number; orden_id: number | null;
  proveedor_id: number | null; fecha_hora: string; registrado_por_id: number;
}

export const MOVEMENT_MAX_QUANTITY = 1_000_000;
/** `UmbralGeneralEntrada`/`RepuestoCrear`/`RepuestoActualizar` (MS3): umbrales y stock 0–1.000.000. */
export const INVENTORY_MAX_UNITS = 1_000_000;
/** `observacion` de umbrales y cambios de repuesto (MS3): 1–500 caracteres. */
export const INVENTORY_OBSERVATION_MAX_LENGTH = 500;
export const MOVEMENTS_PAGE_SIZE = 50;

/**
 * Clave de idempotencia de `MovimientoCrear.clave_operacion`. Se genera una
 * vez por acción del usuario y se reutiliza al reintentar, para que el
 * backend no aplique dos veces el mismo movimiento. No es un secreto.
 */
export function createOperationKey(): string {
  const cryptoApi = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  const random = () => Math.random().toString(16).slice(2, 10);
  return `${Date.now().toString(16)}-${random()}-${random()}`;
}

async function request<T>(operation: () => Promise<{ data: T }>, fallback: string): Promise<T> {
  if (USE_MOCKS) throw new Error('El inventario requiere conexión con el servidor.');
  try {
    return (await operation()).data;
  } catch (error: unknown) {
    const normalized = normalizeApiError(error);
    throw new Error(normalized.message || fallback);
  }
}

function invalid(): never {
  throw new Error('La respuesta del inventario no tiene el formato esperado.');
}

export const stockService = {
  /** GET /inventario/stock/{id}: físico, comprometido por orden y disponible. */
  async getStock(partId: string): Promise<PartStock> {
    const id = toPositiveInteger(partId, 'El repuesto indicado no es válido.');
    const dto = await request(() => apiClient.get<StockDto>(`/inventario/stock/${id}`), 'No fue posible consultar el stock.');
    if (typeof dto?.stock !== 'number' || typeof dto.disponible !== 'number') invalid();
    return {
      partId: String(dto.repuesto_id),
      name: dto.nombre,
      providerName: dto.proveedor_nombre,
      stock: dto.stock,
      committed: dto.comprometido,
      available: dto.disponible,
      effectiveThreshold: dto.umbral_efectivo,
      belowThreshold: dto.bajo_umbral,
      commitments: (dto.compromisos ?? []).map((c) => ({ orderId: String(c.orden_id), committed: c.comprometido })),
    };
  },

  /** GET /inventario/alertas: repuestos bajo su umbral efectivo (el backend lo calcula). */
  async getAlerts(): Promise<{ generalThreshold: number | null; total: number; alerts: StockAlert[] }> {
    const dto = await request(
      () => apiClient.get<{ umbral_general: number | null; total: number; alertas: AlertDto[] }>('/inventario/alertas'),
      'No fue posible cargar las alertas de stock.',
    );
    if (!Array.isArray(dto?.alertas)) invalid();
    return {
      generalThreshold: dto.umbral_general ?? null,
      total: typeof dto.total === 'number' ? dto.total : dto.alertas.length,
      alerts: dto.alertas.map((a) => ({
        partId: String(a.repuesto_id), name: a.nombre, providerName: a.proveedor_nombre,
        stock: a.stock, effectiveThreshold: a.umbral_efectivo, missing: a.faltan,
      })),
    };
  },

  /** GET /inventario/movimientos (más recientes primero), paginado con desde/limite. */
  async getMovements(params: { partId?: string; offset?: number } = {}): Promise<MovementPage> {
    const query: Record<string, number> = { desde: params.offset ?? 0, limite: MOVEMENTS_PAGE_SIZE };
    if (params.partId) query.repuesto_id = toPositiveInteger(params.partId, 'El repuesto indicado no es válido.');
    const dto = await request(
      () => apiClient.get<{ total: number; movimientos: MovementDto[] }>('/inventario/movimientos', { params: query }),
      'No fue posible cargar los movimientos de stock.',
    );
    if (!Array.isArray(dto?.movimientos)) invalid();
    return {
      total: typeof dto.total === 'number' ? dto.total : dto.movimientos.length,
      nextOffset: (params.offset ?? 0) + dto.movimientos.length,
      items: dto.movimientos.map((m) => ({
        id: String(m.movimiento_id), partId: String(m.repuesto_id), type: m.tipo, quantity: m.cantidad,
        orderId: m.orden_id != null ? String(m.orden_id) : null,
        providerId: m.proveedor_id != null ? String(m.proveedor_id) : null,
        at: m.fecha_hora, registeredById: String(m.registrado_por_id),
      })),
    };
  },

  /**
   * POST /inventario/movimientos para ingreso o ajuste (solo Administrador).
   * Compromiso, consumo y liberación se hacen por las operaciones de la orden.
   */
  async registerMovement(input: {
    partId: string;
    type: ManualMovementType;
    quantity: number;
    operationKey: string;
  }): Promise<{ repeated: boolean }> {
    const repuestoId = toPositiveInteger(input.partId, 'El repuesto indicado no es válido.');
    if (
      !Number.isInteger(input.quantity) ||
      input.quantity === 0 ||
      Math.abs(input.quantity) > MOVEMENT_MAX_QUANTITY
    ) {
      throw new Error('La cantidad debe ser un número entero distinto de 0.');
    }
    if (!input.operationKey) throw new Error('Falta la clave de la operación.');
    const dto = await request(
      () =>
        apiClient.post<{ repetido?: boolean }>('/inventario/movimientos', {
          clave_operacion: input.operationKey,
          repuesto_id: repuestoId,
          tipo: input.type,
          cantidad: input.quantity,
        }),
      'No fue posible registrar el movimiento de stock.',
    );
    return { repeated: dto?.repetido === true };
  },

  /** GET /inventario/umbral-general. */
  async getGeneralThreshold(): Promise<number | null> {
    const dto = await request(
      () => apiClient.get<{ umbral_general: number | null }>('/inventario/umbral-general'),
      'No fue posible consultar el umbral general.',
    );
    return typeof dto?.umbral_general === 'number' ? dto.umbral_general : null;
  },

  /** PUT /inventario/umbral-general (Administrador). */
  async setGeneralThreshold(value: number, observation?: string): Promise<void> {
    if (!Number.isSafeInteger(value) || value < 0 || value > INVENTORY_MAX_UNITS) {
      throw new Error('El umbral general debe ser un entero entre 0 y 1.000.000.');
    }
    const text = observation?.trim();
    if (text && text.length > INVENTORY_OBSERVATION_MAX_LENGTH) {
      throw new Error(`La observación admite como máximo ${INVENTORY_OBSERVATION_MAX_LENGTH} caracteres.`);
    }
    await request(
      () => apiClient.put('/inventario/umbral-general', { umbral_general: value, ...(text ? { observacion: text } : {}) }),
      'No fue posible actualizar el umbral general.',
    );
  },
};
