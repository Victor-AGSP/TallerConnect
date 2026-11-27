import { ROLE_CAPABILITIES } from '@/constants/permissions';
import { budgetsService } from '@/services/budgets.service';
import { inventoryService } from '@/services/inventory.service';
import { partsService } from '@/services/parts.service';

import type { BudgetEditActions } from './BudgetManagementPanel';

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
          sendVersion: (budgetId: string, versionNumber: number) =>
            budgetsService.sendBudgetVersion(budgetId, versionNumber),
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
