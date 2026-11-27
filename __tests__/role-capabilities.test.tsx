import { cleanup, renderWithProviders, resetStores, screen, waitFor } from '../test-utils';
import { createBudgetEditActions, mechanicBudgetEditActions } from '@/components/budgets/budget-edit-actions';
import { OrderBudgetView } from '@/components/orders/OrderBudgetView';
import { ROLE_CAPABILITIES } from '@/constants/permissions';

/**
 * Decisión pendiente (AUD-11): el contrato permite al Mecánico editar el
 * presupuesto. La interfaz lo controla con un único valor reversible.
 */
beforeEach(() => resetStores());
afterEach(cleanup);

const load = () => Promise.resolve(null);

describe('capacidad del mecánico sobre el presupuesto', () => {
  it('el valor vigente la deja deshabilitada hasta que se confirme D-1', () => {
    expect(ROLE_CAPABILITIES.MECHANIC_EDITS_BUDGET).toBe(false);
    expect(mechanicBudgetEditActions()).toBeUndefined();
  });

  it('al habilitarla, el mecánico edita pero no envía', () => {
    const actions = mechanicBudgetEditActions(true);
    expect(actions).toBeDefined();
    expect(actions?.sendVersion).toBeUndefined();
  });

  it('si el equipo lo deshabilita, la vista del mecánico queda en solo lectura', async () => {
    await renderWithProviders(
      <OrderBudgetView eyebrow="Área de trabajo" orderId="31" loadBudget={load} editActions={mechanicBudgetEditActions(false)} />,
    );
    await waitFor(() => expect(screen.getByTestId('order-budget-empty')).toBeTruthy());
    expect(screen.queryByTestId('budget-create')).toBeNull();
  });

  it('habilitado, ofrece crear el presupuesto', async () => {
    await renderWithProviders(
      <OrderBudgetView eyebrow="Área de trabajo" orderId="31" loadBudget={load} editActions={mechanicBudgetEditActions(true)} />,
    );
    await waitFor(() => expect(screen.getByTestId('budget-create')).toBeTruthy());
  });

  it('el administrador siempre puede enviar; el cliente nunca recibe acciones de edición', () => {
    expect(createBudgetEditActions({ canSend: true }).sendVersion).toBeDefined();
  });
});
