import { ROLE_CAPABILITIES } from '@/constants/permissions';
import { apiClient } from '@/services/api/client';
import { normalizeApiError } from '@/services/api/interceptors';
import { budgetsService } from '@/services/budgets.service';
import { inventoryService } from '@/services/inventory.service';
import { partsService } from '@/services/parts.service';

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
function isPendingApplication(error: unknown): boolean {
  const source = (error as { originalError?: unknown })?.originalError ?? error;
  const response = (source as { response?: { status?: number; data?: Record<string, unknown> } })?.response;
  return response?.status === 503 && !(response.data && 'error' in response.data);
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
    createVersion: (budgetId) => budgetsService.createBudgetVersion(budgetId),
    ...(canSend
      ? {
          sendVersion: async (budgetId: string, versionNumber: number) => {
            try {
              return await budgetsService.sendBudgetVersion(budgetId, versionNumber);
            } catch (error: unknown) {
              if (isPendingApplication(error)) throw new SendApplicationPendingError();
              throw error;
            }
          },
          retrySendApplication: async (budgetId: string) => {
            if (!/^[1-9]\d*$/.test(budgetId)) throw new Error('El presupuesto no es válido.');
            try {
              await apiClient.post(`/presupuestos/${budgetId}/envio-inicial/aplicacion`);
            } catch (error: unknown) {
              if (isPendingApplication(error)) throw new SendApplicationPendingError();
              const normalized = normalizeApiError(error);
              throw new Error(normalized.message || 'No fue posible aplicar el envío en la orden.');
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
