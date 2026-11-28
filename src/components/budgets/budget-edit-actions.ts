import { ROLE_CAPABILITIES } from '@/constants/permissions';
import { apiClient } from '@/services/api/client';
import { requireContractId } from '@/services/api/ids';
import { normalizeApiError } from '@/services/api/interceptors';
import { budgetsService } from '@/services/budgets.service';
import { inventoryService } from '@/services/inventory.service';
import { partsService } from '@/services/parts.service';
import { operationResponse, OperationOutcomeError } from '@/services/operation-outcome';
import { z } from 'zod';

import type { BudgetEditActions } from './BudgetManagementPanel';

/**
 * El envío quedó guardado en MS3 pero MS2 aún no aplicó el cambio de estado
 * de la orden (503 de coordinación). Se reintenta con
 * POST /presupuestos/{id}/envio-inicial/aplicacion, idempotente.
 */
export class SendApplicationPendingError extends Error {
  constructor() {
    super('El presupuesto quedó enviado, pero la orden aún no refleja el cambio. Reintenta la aplicación.');
    this.name = 'SendApplicationPendingError';
  }
}

/** 503 del microservicio (no de la Gateway saturada, que trae `error`). */
function isPendingApplication(error: unknown, budgetId: string): boolean {
  const response = operationResponse(error);
  return response.status === 503 && z.object({
    presupuesto_id: z.literal(Number(budgetId)), orden_id: z.number().int().positive(),
    envio_confirmado: z.literal(true), aplicacion_confirmada: z.literal(false),
    reintento: z.literal(`/api/presupuestos/${budgetId}/envio-inicial/aplicacion`),
  }).safeParse(response.data).success;
}

/** Resultados de búsqueda que se muestran a la vez. */
const PART_SEARCH_LIMIT = 20;

/**
 * Acciones de gestión de presupuesto conectadas a MS3 por la API Gateway:
 * - GET /api/repuestos?q= (Mecánico o Administrador)
 * - POST /api/inventario/disponibilidad (Mecánico o Administrador)
 * - POST /api/presupuestos, PUT .../versiones/{n}/items y
 *   POST .../versiones (Mecánico asignado o Administrador)
 * - POST .../versiones/{n}/envio (solo Administrador: `canSend`)
 *
 * El backend sigue siendo quien autoriza cada operación.
 */
export function createBudgetEditActions({ canSend }: { canSend: boolean }): BudgetEditActions {
  return {
    searchParts: (query) =>
      partsService.getParts({ q: query || undefined, limite: PART_SEARCH_LIMIT }),
    checkAvailability: (items, orderId) => inventoryService.checkAvailability(items, orderId),
    createBudget: (orderId, items) => budgetsService.createBudget({ orden_id: orderId, items }),
    replaceItems: (budgetId, versionNumber, items) =>
      budgetsService.updateBudgetVersionItems(budgetId, versionNumber, { items }),
    createVersion: async (budgetId, expectedVersion) => {
      const before = await budgetsService.getBudgetById(budgetId);
      const latest = before.versions.find((v) => v.number === before.latestVersion);
      if (latest?.status === 'borrador') return before;
      if (expectedVersion !== undefined && before.latestVersion !== expectedVersion) throw new OperationOutcomeError('rejected', 'El presupuesto cambió en otra sesión. Actualiza antes de crear una versión.');
      try { return await budgetsService.createBudgetVersion(budgetId); }
      catch (error) {
        const status = operationResponse(error).status;
        if (status !== undefined && ![409,500,502,503,504].includes(status)) throw error;
        try {
          const current = await budgetsService.getBudgetById(budgetId);
          const draft = current.versions.find((v) => v.number === before.latestVersion + 1 && v.status === 'borrador');
          const signature = (items: { type: string; description: string; partId: string | null; quantity: string | number; unitPrice: string | number }[]) => JSON.stringify(items.map((i) => [i.type,i.description,i.partId,Number(i.quantity),Number(i.unitPrice)]));
          if (draft && latest && signature(draft.items) === signature(latest.items)) return current;
        } catch { /* Preserve uncertainty when reconciliation cannot complete. */ }
        throw new OperationOutcomeError('uncertain', 'No se confirmó la creación de la versión. Actualiza y revisa el borrador disponible; no repitas la creación a ciegas.', error);
      }
    },
    ...(canSend
      ? {
          sendVersion: async (budgetId: string, versionNumber: number) => {
            try {
              return await budgetsService.sendBudgetVersion(budgetId, versionNumber);
            } catch (error: unknown) {
              if (isPendingApplication(error, budgetId)) throw new SendApplicationPendingError();
              throw error;
            }
          },
          retrySendApplication: async (budgetId: string) => {
            const id = requireContractId(budgetId, 'El presupuesto no es válido.');
            try {
              const response = await apiClient.post(`/presupuestos/${id}/envio-inicial/aplicacion`);
              if (!z.object({ presupuesto_id: z.literal(id), orden_id: z.number().int().positive(), estado_aplicado: z.literal(3), historial_id: z.number().int().positive() }).safeParse(response.data).success) {
                throw new OperationOutcomeError('incompatible', 'MS2 no entregó una confirmación de aplicación válida. Consulta la orden.');
              }
            } catch (error: unknown) {
              if (isPendingApplication(error, budgetId)) throw new SendApplicationPendingError();
              const normalized = normalizeApiError(error);
              throw new Error(normalized.message || 'No fue posible aplicar el envío en la orden.');
            }
          },
          getSendStatus: async (budgetId: string, orderId: string, signal?: AbortSignal) => {
            const id = requireContractId(budgetId, 'El presupuesto no es válido.');
            const order = requireContractId(orderId, 'La orden no es válida.');
            try {
              const response = await apiClient.get(`/presupuestos/${id}/envio-inicial`, { signal });
              const fact = z.object({ presupuesto_id: z.literal(id), orden_id: z.literal(order), envio_inicial_confirmado: z.literal(true) }).parse(response.data);
              const orderResponse = await apiClient.get(`/ordenes/${fact.orden_id}`, { signal });
              const state = z.object({ orden_id: z.literal(fact.orden_id), estado_codigo: z.number().int().min(1).max(8) }).parse(orderResponse.data).estado_codigo;
              if (state === 2) return 'pending' as const;
              if (state >= 3 && state <= 7) return 'applied' as const;
              throw new Error('La orden está en un estado que requiere revisión del envío.');
            } catch (error) {
              if (operationResponse(error).status === 409) return 'not_sent' as const;
              throw error;
            }
          },
        }
      : {}),
  };
}

/**
 * Acciones del mecánico asignado: propone ítems, no envía. Pendiente de
 * confirmación funcional: con `MECHANIC_EDITS_BUDGET = false` su vista del
 * presupuesto queda en solo lectura.
 */
export function mechanicBudgetEditActions(
  enabled: boolean = ROLE_CAPABILITIES.MECHANIC_EDITS_BUDGET,
): BudgetEditActions | undefined {
  return enabled ? createBudgetEditActions({ canSend: false }) : undefined;
}
