import { isMockModeEnabled } from '@/config/env';
import type { AvailabilityRequestDto, AvailabilityResponseDto } from '@/dto/inventory.dto';
import {
  INVALID_AVAILABILITY_RESPONSE,
  mapAvailabilityResponse,
} from '@/mappers/inventory.mapper';
import { mockParts } from '@/mocks/parts.mock';
import type { AvailabilityResult, RequiredPart } from '@/models/inventory.model';
import { apiClient } from '@/services/api/client';
import { normalizeApiError } from '@/services/api/interceptors';

const USE_MOCKS = isMockModeEnabled();

/** Límites de `ConsultaDisponibilidad` / `ItemRequerido` (MS3). */
export const AVAILABILITY_MAX_ITEMS = 100;
export const AVAILABILITY_MAX_QUANTITY = 1_000_000;

function toPositiveInteger(value: string, message: string): number {
  if (!/^[1-9]\d*$/.test(value)) throw new Error(message);
  return Number(value);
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
