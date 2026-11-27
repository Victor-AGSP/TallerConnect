import { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { mechanicBudgetEditActions } from '@/components/budgets/budget-edit-actions';
import { OrderBudgetView } from '@/components/orders/OrderBudgetView';
import { budgetsService } from '@/services/budgets.service';

/** Pendiente de confirmación funcional (ROLE_CAPABILITIES.MECHANIC_EDITS_BUDGET). */
const editActions = mechanicBudgetEditActions();

/**
 * Presupuesto de una orden asignada al mecánico (MS3). MS3 exige que la orden
 * esté asignada al mecánico para crear o editar el presupuesto.
 */
export default function MecanicoOrdenPresupuestoScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  const loadBudget = useCallback(
    (orderId: string) => budgetsService.getBudgetForOrder(orderId),
    [],
  );

  return (
    <OrderBudgetView
      eyebrow="Área de trabajo"
      orderId={id}
      loadBudget={loadBudget}
      editActions={editActions}
    />
  );
}
