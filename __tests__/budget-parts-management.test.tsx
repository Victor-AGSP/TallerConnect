import { act } from '@testing-library/react-native';

import {
  cleanup,
  fireEvent,
  renderWithProviders,
  resetStores,
  screen,
  waitFor,
} from '../test-utils';
import type { BudgetEditActions } from '@/components/budgets/BudgetManagementPanel';
import { OrderBudgetView } from '@/components/orders/OrderBudgetView';
import type { Budget, BudgetVersion } from '@/models/budget.model';
import type { Part } from '@/models/part.model';

/**
 * Gestión de repuestos e ítems del presupuesto (Mecánico / Administrador).
 * Vista real; se simulan las acciones, cuyo cableado HTTP se verifica en
 * budget-edit-actions y en las pruebas de servicios.
 */

const PART: Part = {
  id: '12',
  name: 'Pastillas de freno',
  providerId: '2',
  providerName: 'Frenos Chile',
  stock: 3,
  customThreshold: null,
  effectiveThreshold: 2,
  belowThreshold: false,
};

const version = (patch: Partial<BudgetVersion> = {}): BudgetVersion => ({
  number: 1,
  status: 'borrador',
  isModification: false,
  createdAt: '2026-11-20T10:00:00Z',
  sentAt: null,
  total: '30000.00',
  decision: null,
  items: [
    {
      id: '70',
      type: 'repuesto',
      description: 'Pastillas de freno',
      quantity: '2.00',
      unitPrice: '15000.00',
      subtotal: '30000.00',
      partId: '12',
      partName: 'Pastillas de freno',
      supplierName: 'Frenos Chile',
    },
  ],
  ...patch,
});

const budgetWith = (v: BudgetVersion): Budget => ({
  id: '5',
  orderId: '31',
  createdAt: '2026-11-20T10:00:00Z',
  latestVersion: v.number,
  latestStatus: v.status,
  latestTotal: v.total,
  currentVersion: v.status === 'aprobada' ? v.number : null,
  versions: [v],
});

function makeActions(withSend = true): jest.Mocked<Required<BudgetEditActions>> {
  return {
    searchParts: jest.fn().mockResolvedValue([PART]),
    checkAvailability: jest.fn(),
    createBudget: jest.fn().mockResolvedValue({}),
    replaceItems: jest.fn().mockResolvedValue({}),
    createVersion: jest.fn().mockResolvedValue({}),
    sendVersion: withSend ? jest.fn().mockResolvedValue({}) : (undefined as never),
    getSendStatus: undefined as never,
    retrySendApplication: withSend ? jest.fn().mockResolvedValue(undefined) : (undefined as never),
  };
}

async function renderView(loadBudget: jest.Mock, actions?: BudgetEditActions) {
  await renderWithProviders(
    <OrderBudgetView eyebrow="Prueba" orderId="31" loadBudget={loadBudget} editActions={actions} />,
  );
}

beforeEach(() => {
  resetStores();
});

afterEach(cleanup);

describe('crear presupuesto con repuestos', () => {
  it('busca, agrega un repuesto, calcula el subtotal y crea el presupuesto', async () => {
    const load = jest.fn().mockResolvedValue(null);
    const actions = makeActions();
    await renderView(load, actions);

    await waitFor(() => expect(screen.getByTestId('order-budget-empty')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('budget-create'));

    await fireEvent.changeText(screen.getByTestId('budget-part-query'), ' pastillas ');
    await fireEvent.press(screen.getByTestId('budget-part-search'));
    await waitFor(() => expect(screen.getByTestId('budget-part-result-12')).toBeTruthy());
    expect(actions.searchParts).toHaveBeenCalledWith('pastillas');
    expect(screen.getByText(/Stock: 3/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('budget-part-add-12'));
    // El repuesto aparece en el borrador además de en los resultados.
    expect(screen.getAllByText('Pastillas de freno')).toHaveLength(2);

    const [key] = screen
      .getAllByTestId(/^budget-draft-quantity-/)
      .map((node) => String(node.props.testID).replace('budget-draft-quantity-', ''));
    await fireEvent.changeText(screen.getByTestId(`budget-draft-quantity-${key}`), '2');
    await fireEvent.changeText(screen.getByTestId(`budget-draft-price-${key}`), '15000');
    expect(screen.getByText('Subtotal: $30.000')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('budget-labour-description'), 'Cambio de pastillas');
    await fireEvent.press(screen.getByTestId('budget-labour-add'));
    expect(screen.getByTestId('budget-draft-total')).toHaveTextContent('Total estimado: $30.000');

    load.mockResolvedValueOnce(budgetWith(version()));
    await fireEvent.press(screen.getByTestId('budget-save'));

    await waitFor(() => expect(actions.createBudget).toHaveBeenCalledTimes(1));
    expect(actions.createBudget).toHaveBeenCalledWith('31', [
      { tipo: 'repuesto', descripcion: 'Pastillas de freno', cantidad: '2', precio_unitario: '15000', repuesto_id: 12 },
      { tipo: 'mano_de_obra', descripcion: 'Cambio de pastillas', cantidad: '1', precio_unitario: '0' },
    ]);
    // Se recarga el presupuesto persistido.
    await waitFor(() => expect(screen.getByTestId('order-budget-notice')).toHaveTextContent('Presupuesto creado como borrador.'));
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('evita agregar dos veces el mismo repuesto', async () => {
    const actions = makeActions();
    await renderView(jest.fn().mockResolvedValue(null), actions);
    await waitFor(() => expect(screen.getByTestId('budget-create')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('budget-create'));
    await fireEvent.press(screen.getByTestId('budget-part-search'));
    await waitFor(() => expect(screen.getByTestId('budget-part-add-12')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('budget-part-add-12'));
    await fireEvent.press(screen.getByTestId('budget-part-add-12'));

    expect(screen.getAllByTestId(/^budget-draft-quantity-/)).toHaveLength(1);
    expect(screen.getByTestId('budget-editor-message')).toHaveTextContent(/ya está en el presupuesto/);
  });

  it('muestra el error del backend y no pierde el borrador', async () => {
    const actions = makeActions();
    actions.createBudget.mockRejectedValueOnce(new Error('La orden no está asignada al mecánico.'));
    await renderView(jest.fn().mockResolvedValue(null), actions);
    await waitFor(() => expect(screen.getByTestId('budget-create')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('budget-create'));
    await fireEvent.changeText(screen.getByTestId('budget-labour-description'), 'Diagnóstico');
    await fireEvent.press(screen.getByTestId('budget-labour-add'));

    await fireEvent.press(screen.getByTestId('budget-save'));

    await waitFor(() =>
      expect(screen.getByTestId('budget-editor-message')).toHaveTextContent('La orden no está asignada al mecánico.'),
    );
    expect(screen.getByText('Diagnóstico')).toBeTruthy();
  });
});

describe('editar el borrador', () => {
  const openEditor = async (actions: BudgetEditActions, load = jest.fn().mockResolvedValue(budgetWith(version()))) => {
    await renderView(load, actions);
    await waitFor(() => expect(screen.getByTestId('budget-edit-items')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('budget-edit-items'));
    return load;
  };

  it('edita la cantidad, valida y reemplaza los ítems de la versión', async () => {
    const actions = makeActions();
    await openEditor(actions);

    // Sin cambios no hay nada que guardar.
    expect(screen.getByTestId('budget-save')).toBeDisabled();

    await fireEvent.changeText(screen.getByTestId('budget-draft-quantity-item-70'), '0');
    await fireEvent.press(screen.getByTestId('budget-save'));
    expect(actions.replaceItems).not.toHaveBeenCalled();
    expect(screen.getByText(/La cantidad debe ser mayor que 0/)).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('budget-draft-quantity-item-70'), '3');
    expect(screen.getByText('Subtotal: $45.000')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('budget-save'));

    await waitFor(() => expect(actions.replaceItems).toHaveBeenCalledTimes(1));
    expect(actions.replaceItems).toHaveBeenCalledWith('5', 1, [
      { tipo: 'repuesto', descripcion: 'Pastillas de freno', cantidad: '3', precio_unitario: '15000', repuesto_id: 12 },
    ]);
  });

  it('quita un repuesto y guarda la versión vacía', async () => {
    const actions = makeActions();
    await openEditor(actions);

    await fireEvent.press(screen.getByTestId('budget-draft-remove-item-70'));
    expect(screen.queryByTestId('budget-draft-quantity-item-70')).toBeNull();
    await fireEvent.press(screen.getByTestId('budget-save'));

    await waitFor(() => expect(actions.replaceItems).toHaveBeenCalledWith('5', 1, []));
  });

  it('dos pulsaciones seguidas de «Guardar» generan una sola escritura', async () => {
    const actions = makeActions();
    let resolve: (value: unknown) => void = () => {};
    actions.replaceItems.mockImplementation(() => new Promise((r) => { resolve = r; }));
    await openEditor(actions);
    await fireEvent.changeText(screen.getByTestId('budget-draft-quantity-item-70'), '4');

    const save = screen.getByTestId('budget-save');
    await act(async () => {
      fireEvent.press(save);
      fireEvent.press(save);
    });
    await act(async () => resolve({}));

    expect(actions.replaceItems).toHaveBeenCalledTimes(1);
  });

  it('verifica el stock y muestra los faltantes por repuesto', async () => {
    const actions = makeActions();
    actions.checkAvailability.mockResolvedValue({
      orderId: '31',
      allAvailable: false,
      parts: [
        {
          partId: '12', name: 'Pastillas de freno', providerName: 'Frenos Chile', required: 2,
          stock: 1, reservedForOrder: 0, committedElsewhere: 0, available: 1, enough: false, missing: 1,
        },
      ],
    });
    await openEditor(actions);

    await fireEvent.press(screen.getByTestId('budget-check-stock'));

    await waitFor(() => expect(screen.getByTestId('budget-draft-stock-item-70')).toHaveTextContent('Faltan 1 (disponibles: 1)'));
    expect(actions.checkAvailability).toHaveBeenCalledWith([{ partId: '12', quantity: 2 }], '31');
  });

  it('pide confirmación antes de descartar cambios', async () => {
    const actions = makeActions();
    await openEditor(actions);
    await fireEvent.changeText(screen.getByTestId('budget-draft-quantity-item-70'), '5');

    await fireEvent.press(screen.getByTestId('budget-cancel'));
    expect(screen.getByTestId('budget-items-editor')).toBeTruthy();
    expect(screen.getByText(/Hay cambios sin guardar/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('budget-cancel'));
    expect(screen.queryByTestId('budget-items-editor')).toBeNull();
  });
});

describe('versiones y envío', () => {
  it('el administrador envía el borrador tras confirmar', async () => {
    const actions = makeActions();
    await renderView(jest.fn().mockResolvedValue(budgetWith(version())), actions);
    await waitFor(() => expect(screen.getByTestId('budget-send')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('budget-send'));
    expect(actions.sendVersion).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('budget-send-confirm'));

    await waitFor(() => expect(actions.sendVersion).toHaveBeenCalledWith('5', 1));
  });

  it('si MS2 no aplica el envío (503), ofrece reintentar la aplicación sin reenviar', async () => {
    const actions = makeActions();
    const { SendApplicationPendingError } = jest.requireActual('@/components/budgets/budget-edit-actions');
    actions.sendVersion.mockRejectedValueOnce(new SendApplicationPendingError());
    actions.retrySendApplication
      .mockRejectedValueOnce(new SendApplicationPendingError())
      .mockResolvedValueOnce(undefined);
    await renderView(jest.fn().mockResolvedValue(budgetWith(version())), actions);
    await waitFor(() => expect(screen.getByTestId('budget-send')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('budget-send'));
    await fireEvent.press(screen.getByTestId('budget-send-confirm'));

    await waitFor(() => expect(screen.getByTestId('budget-send-pending')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('budget-send-retry'));
    await waitFor(() => expect(actions.retrySendApplication).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('budget-send-pending')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('budget-send-retry'));
    await waitFor(() => expect(screen.getByTestId('order-budget-notice')).toHaveTextContent('Envío aplicado', { exact: false }));
    expect(actions.sendVersion).toHaveBeenCalledTimes(1);
    expect(actions.retrySendApplication).toHaveBeenCalledWith('5');
  });

  it('el mecánico no tiene la acción de enviar', async () => {
    const actions = makeActions(false);
    delete (actions as Partial<BudgetEditActions>).sendVersion;
    await renderView(jest.fn().mockResolvedValue(budgetWith(version())), actions);
    await waitFor(() => expect(screen.getByTestId('budget-edit-items')).toBeTruthy());

    expect(screen.queryByTestId('budget-send')).toBeNull();
  });

  it.each([
    ['enviada', 'Crear nueva versión'],
    ['rechazada', 'Crear nueva versión'],
    ['aprobada', 'Proponer modificación'],
  ] as const)('una versión %s no se edita: se crea una nueva («%s»)', async (status, label) => {
    const actions = makeActions();
    await renderView(jest.fn().mockResolvedValue(budgetWith(version({ status, sentAt: '2026-11-21T10:00:00Z' }))), actions);
    await waitFor(() => expect(screen.getByTestId('budget-new-version')).toBeTruthy());

    expect(screen.queryByTestId('budget-edit-items')).toBeNull();
    expect(screen.queryByTestId('budget-send')).toBeNull();
    expect(screen.getByText(label)).toBeTruthy();

    await fireEvent.press(screen.getByTestId('budget-new-version'));
    await waitFor(() => expect(actions.createVersion).toHaveBeenCalledWith('5', 1));
  });

  it('sin acciones de edición (cliente) no se muestra la gestión', async () => {
    await renderView(jest.fn().mockResolvedValue(budgetWith(version({ status: 'enviada' }))));
    await waitFor(() => expect(screen.getByTestId('order-budget-5')).toBeTruthy());

    expect(screen.queryByTestId('budget-management')).toBeNull();
    expect(screen.queryByTestId('budget-new-version')).toBeNull();
  });
});
