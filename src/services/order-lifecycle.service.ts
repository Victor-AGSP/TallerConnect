import { isAxiosError } from 'axios';

import { isMockModeEnabled } from '@/config/env';
import { ORDER_STATUS_BY_CODE, type WorkOrderStatus } from '@/constants/orderStatus';
import type { OrderHistoryEntryDto } from '@/dto/order.dto';
import { mapAvailabilityResponse } from '@/mappers/inventory.mapper';
import type { AvailabilityResponseDto } from '@/dto/inventory.dto';
import type { AvailabilityResult } from '@/models/inventory.model';
import type { WorkOrder } from '@/models/order.model';
import { apiClient } from '@/services/api/client';
import { normalizeApiError } from '@/services/api/interceptors';
import { ordersService } from '@/services/orders.service';
import { z } from 'zod';
import { OperationOutcomeError, operationResponse } from './operation-outcome';

const USE_MOCKS = isMockModeEnabled();

/**
 * Ciclo de vida de la orden de trabajo según el contrato del gateway 3.1.0.
 *
 * Estados oficiales (MS2 `estado_codigo`): 1 Recibido, 2 Esperando
 * diagnóstico, 3 Esperando aprobación de presupuesto, 4 Esperando repuestos,
 * 5 En reparación, 6 Listo, 7 Entregado, 8 Cancelado.
 *
 * Transiciones y su operación (el PATCH directo responde 409 en los pares
 * con operación propia):
 * - 1 → 2: PUT /ordenes/{id}/mecanico (solo Administrador).
 * - 2 → 3: envío del presupuesto (POST /presupuestos/.../envio, Administrador).
 * - 3 → 4/5/8: decisión del Cliente en MS3.
 * - 4 → 5: POST /inventario/ordenes/{id}/disponibilidad (solo Administrador:
 *   reserva el alcance aprobado y coordina con MS2).
 * - 5 → 6: PATCH /ordenes/{id}/estado (solo el Mecánico asignado).
 * - 6 → 7: POST /ordenes/{id}/entrega (solo Administrador).
 * - Cancelación: el Cliente la solicita (POST /cancelacion) y el
 *   Administrador la confirma (POST /cancelacion/confirmacion). El destino
 *   Cancelado genérico por PATCH está bloqueado.
 * - Cancelado: POST /ordenes/{id}/devolucion registra la devolución física.
 * Entregado y Cancelado son terminales.
 */

export interface OrderHistoryEntry {
  id: string;
  from: WorkOrderStatus | null;
  to: WorkOrderStatus | null;
  actorId: string | null;
  origin: string;
  at: string;
  observation: string | null;
}

export interface CancellationRequest {
  id: string;
  orderId: string;
  clientUserId: string;
  statusWhenRequested: WorkOrderStatus | null;
  reason: string;
  state: 'pendiente' | 'confirmada';
  requestedAt: string;
}

interface CancellationRequestDto {
  solicitud_id: number;
  orden_id: number;
  cliente_usuario_id: number;
  estado_al_solicitar: number;
  motivo: string;
  estado: 'pendiente' | 'confirmada';
  solicitada_en: string;
}

export interface Mechanic {
  id: string;
  name: string;
  email: string;
}

interface UserDto {
  id: number;
  email: string;
  full_name: string;
  roles: string[];
  is_active: boolean;
}

/** `limite` máximo de los listados de MS1/MS2 (`GET /auth/usuarios`, `/ordenes/...`). */
const PAGE_LIMIT = 100;
/** Tope defensivo de páginas al listar usuarios. */
const MAX_PAGES = 20;

export const ORDER_REASON_MAX_LENGTH = 1000;

const statusOf = (code: number | null | undefined): WorkOrderStatus | null =>
  typeof code === 'number' ? (ORDER_STATUS_BY_CODE[code] ?? null) : null;

function requirePositiveId(id: string, message: string): number {
  if (!/^[1-9]\d*$/.test(id)) throw new Error(message);
  return Number(id);
}

/** Traduce errores HTTP al mensaje del backend; los locales se propagan. */
function fail(error: unknown, fallback: string): never {
  if (!isAxiosError(error) && error instanceof Error) throw error;
  const normalized = normalizeApiError(error);
  throw new Error(normalized.message || fallback);
}

function mapCancellation(dto: CancellationRequestDto): CancellationRequest {
  return {
    id: String(dto.solicitud_id),
    orderId: String(dto.orden_id),
    clientUserId: String(dto.cliente_usuario_id),
    statusWhenRequested: statusOf(dto.estado_al_solicitar),
    reason: dto.motivo,
    state: dto.estado,
    requestedAt: dto.solicitada_en,
  };
}

function requireMocksOff() {
  if (USE_MOCKS) {
    throw new Error('Esta operación requiere conexión con el servidor.');
  }
}

export const orderLifecycleService = {
  /** GET /ordenes/{id}/historial: misma visibilidad que el detalle. */
  async getHistory(orderId: string): Promise<OrderHistoryEntry[]> {
    const entries: OrderHistoryEntryDto[] = await ordersService.getOrderHistory(orderId);
    return entries.map((entry) => ({
      id: String(entry.historial_id),
      from: statusOf(entry.estado_anterior),
      to: statusOf(entry.estado_nuevo),
      actorId: entry.actor_usuario_id != null ? String(entry.actor_usuario_id) : null,
      origin: entry.origen,
      at: entry.fecha_hora,
      observation: entry.observacion,
    }));
  },

  /** POST /ordenes (solo Administrador). 409 si el vehículo ya tiene una orden activa. */
  createOrder(vehicleId: string): Promise<WorkOrder> {
    requirePositiveId(vehicleId, 'El vehículo indicado no es válido.');
    return ordersService.createOrder({ vehiculo_id: Number(vehicleId) });
  },

  /** PUT /ordenes/{id}/mecanico (solo Administrador): asigna o reasigna. */
  assignMechanic(orderId: string, mechanicId: string, observation?: string): Promise<WorkOrder> {
    const mecanicoId = requirePositiveId(mechanicId, 'Selecciona un mecánico válido.');
    const text = observation?.trim();
    return ordersService.assignMechanic(orderId, {
      mecanico_id: mecanicoId,
      ...(text ? { observacion: text } : {}),
    });
  },

  /** PATCH /ordenes/{id}/estado 5 → 6 (solo el Mecánico asignado). */
  markReady(orderId: string, observation?: string): Promise<WorkOrder> {
    const text = observation?.trim();
    return ordersService.updateOrderStatus(orderId, 'listo_para_entrega', text || undefined);
  },

  /** POST /ordenes/{id}/entrega 6 → 7 (solo Administrador; idempotente). */
  async registerDelivery(orderId: string, observation?: string): Promise<void> {
    const id = requirePositiveId(orderId, 'El identificador de la orden no es válido.');
    requireMocksOff();
    const text = observation?.trim();
    try {
      await apiClient.post(`/ordenes/${id}/entrega`, text ? { observacion: text } : {});
    } catch (error: unknown) {
      fail(error, 'No fue posible registrar la entrega.');
    }
  },

  /** POST /ordenes/{id}/devolucion (solo Administrador, orden Cancelada; body vacío). */
  async registerReturn(orderId: string): Promise<void> {
    const id = requirePositiveId(orderId, 'El identificador de la orden no es válido.');
    requireMocksOff();
    try {
      await apiClient.post(`/ordenes/${id}/devolucion`, {});
    } catch (error: unknown) {
      fail(error, 'No fue posible registrar la devolución.');
    }
  },

  /** POST /ordenes/{id}/cancelacion: el Cliente propietario solicita con motivo. */
  async requestCancellation(orderId: string, reason: string): Promise<CancellationRequest> {
    const id = requirePositiveId(orderId, 'El identificador de la orden no es válido.');
    const motivo = reason.trim();
    if (!motivo) throw new Error('Indica el motivo de la cancelación.');
    if (motivo.length > ORDER_REASON_MAX_LENGTH) {
      throw new Error(`El motivo admite como máximo ${ORDER_REASON_MAX_LENGTH} caracteres.`);
    }
    requireMocksOff();
    try {
      const response = await apiClient.post<CancellationRequestDto>(`/ordenes/${id}/cancelacion`, { motivo });
      return mapCancellation(response.data);
    } catch (error: unknown) {
      fail(error, 'No fue posible solicitar la cancelación.');
    }
  },

  /** GET /ordenes/cancelaciones/pendientes (solo Administrador). */
  async getPendingCancellations(): Promise<CancellationRequest[]> {
    requireMocksOff();
    try {
      const response = await apiClient.get<CancellationRequestDto[]>('/ordenes/cancelaciones/pendientes', {
        params: { limite: PAGE_LIMIT, desde: 0 },
      });
      if (!Array.isArray(response.data)) {
        throw new Error('La respuesta de cancelaciones pendientes no tiene el formato esperado.');
      }
      return response.data.map(mapCancellation);
    } catch (error: unknown) {
      fail(error, 'No fue posible cargar las cancelaciones pendientes.');
    }
  },

  /** POST /ordenes/{id}/cancelacion/confirmacion (solo Administrador) → Cancelado. */
  async confirmCancellation(orderId: string): Promise<void> {
    const id = requirePositiveId(orderId, 'El identificador de la orden no es válido.');
    requireMocksOff();
    try {
      await apiClient.post(`/ordenes/${id}/cancelacion/confirmacion`);
    } catch (error: unknown) {
      fail(error, 'No fue posible confirmar la cancelación.');
    }
  },

  /** GET /inventario/ordenes/{id}/disponibilidad: ¿alcanza el stock del alcance aprobado? */
  async getOrderAvailability(orderId: string): Promise<AvailabilityResult> {
    const id = requirePositiveId(orderId, 'El identificador de la orden no es válido.');
    requireMocksOff();
    try {
      const response = await apiClient.get<AvailabilityResponseDto>(`/inventario/ordenes/${id}/disponibilidad`);
      return mapAvailabilityResponse(response.data);
    } catch (error: unknown) {
      fail(error, 'No fue posible verificar la disponibilidad de la orden.');
    }
  },

  /**
   * POST /inventario/ordenes/{id}/disponibilidad (solo Administrador): reserva
   * el alcance aprobado y coordina el paso a En reparación. Solo un DTO de
   * coordinación con identidad confirma persistencia; 503 solo no lo acredita.
   */
  async confirmAvailability(orderId: string): Promise<{ applied: boolean }> {
    const id = requirePositiveId(orderId, 'El identificador de la orden no es válido.');
    requireMocksOff();
    try {
      const response = await apiClient.post(
        `/inventario/ordenes/${id}/disponibilidad`,
      );
      const parsed = z.object({
        orden_id: z.literal(id), clave_operacion: z.string().min(1),
        version_presupuesto: z.number().int().positive(),
        repuestos: z.array(z.object({ repuesto_id: z.number().int().positive(), cantidad: z.number().int().positive() })),
        aplicacion_confirmada: z.literal(true),
      }).safeParse(response.data);
      if (!parsed.success) throw new OperationOutcomeError('incompatible', 'La respuesta de reserva es incompatible. Consulta el estado antes de reintentar.');
      return { applied: true };
    } catch (error: unknown) {
      if (error instanceof OperationOutcomeError) throw error;
      const { status, data } = operationResponse(error);
      const detail = data?.detail;
      const pending = z.object({ orden_id: z.literal(id), clave_operacion: z.string().min(1), reintento: z.literal(`/api/inventario/ordenes/${id}/disponibilidad`) }).safeParse(detail);
      if (status === 503 && pending.success && !data?.error) {
        throw new OperationOutcomeError('pending', 'La reserva quedó registrada, pero MS2 no confirmó su aplicación. Reintenta la misma confirmación.', error);
      }
      const rejected = status !== undefined && [400,401,403,404,409,422].includes(status);
      throw new OperationOutcomeError(rejected ? 'rejected' : 'uncertain', rejected ? 'La reserva fue rechazada. Consulta el estado antes de continuar.' : 'No se confirmó el resultado de la reserva. Consulta el estado antes de reintentar.', error);
    }
  },

  /** Mecánicos activos para asignar (GET /auth/usuarios, solo Administrador). */
  async listMechanics(): Promise<Mechanic[]> {
    requireMocksOff();
    const mechanics: Mechanic[] = [];
    try {
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const response = await apiClient.get<UserDto[]>('/auth/usuarios', {
          params: { limite: PAGE_LIMIT, desde: page * PAGE_LIMIT },
        });
        if (!Array.isArray(response.data)) {
          throw new Error('La respuesta de usuarios no tiene el formato esperado.');
        }
        for (const user of response.data) {
          if (user.is_active && Array.isArray(user.roles) && user.roles.includes('mecanico')) {
            mechanics.push({ id: String(user.id), name: user.full_name, email: user.email });
          }
        }
        if (response.data.length < PAGE_LIMIT) break;
      }
      return mechanics;
    } catch (error: unknown) {
      fail(error, 'No fue posible cargar los mecánicos.');
    }
  },
};
