import { useCallback } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { createBudgetEditActions } from '@/components/budgets/budget-edit-actions';
import { OrderBudgetView } from '@/components/orders/OrderBudgetView';
import { budgetsService } from '@/services/budgets.service';

/** El administrador crea, edita y envía el presupuesto (MS3). */
const editActions = createBudgetEditActions({ canSend: true });

/**
 * Presupuesto de una orden de trabajo para la administración del taller.
 * Consulta GET /api/presupuestos (MS3) mediante BudgetsService y permite
 * gestionar sus ítems y repuestos. La decisión corresponde al cliente.
 */
export default function OrdenPresupuestoScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();

  const loadBudget = useCallback(
    (orderId: string) => budgetsService.getBudgetForOrder(orderId),
    [],
  );

  return (
    <OrderBudgetView
      eyebrow="Administración"
      orderId={id}
      loadBudget={loadBudget}
      editActions={editActions}
    />
  );
}
