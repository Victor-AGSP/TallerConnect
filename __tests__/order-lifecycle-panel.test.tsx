import { act } from '@testing-library/react-native';

import {
  cleanup,
  fireEvent,
  renderWithProviders,
  resetStores,
  screen,
  waitFor,
} from '../test-utils';
import { OrderLifecyclePanel, type OrderLifecycleActions } from '@/components/orders/OrderLifecyclePanel';
import { CreateOrderForVehicle, PendingCancellationsSection } from '@/components/orders/OrderAdminTools';
import type { WorkOrderStatus } from '@/constants/orderStatus';
import type { UserRole } from '@/constants/roles';
import { mockUserByRole } from '@/mocks/users.mock';
import type { WorkOrder } from '@/models/order.model';

const order = (status: WorkOrderStatus, mechanicId: string | null = '50'): WorkOrder => ({
  id: '31', vehicleId: '12', intakeId: '18', status, assignedMechanicId: mechanicId,
  createdById: '99', createdAt: '2026-11-20T10:00:00Z', updatedAt: '2026-11-20T10:00:00Z',
});

function makeActions(): jest.Mocked<OrderLifecycleActions> {
  return {
    getHistory: jest.fn().mockResolvedValue([]),
    assignMechanic: jest.fn().mockResolvedValue(order('esperando_diagnostico')),
    markReady: jest.fn().mockResolvedValue(order('listo_para_entrega')),
    registerDelivery: jest.fn().mockResolvedValue(undefined),
    registerReturn: jest.fn().mockResolvedValue(undefined),
    requestCancellation: jest.fn().mockResolvedValue({}),
    getOrderAvailability: jest.fn(),
    confirmAvailability: jest.fn().mockResolvedValue({ applied: true }),
    listMechanics: jest.fn().mockResolvedValue([{ id: '50', name: 'Ana', email: 'a@t.cl' }, { id: '51', name: 'Luis', email: 'l@t.cl' }]),
  } as never;
}

async function renderPanel(role: UserRole, status: WorkOrderStatus, actions = makeActions(), userId?: string) {
  const onChanged = jest.fn();
  await renderWithProviders(<OrderLifecyclePanel order={order(status)} role={role} onChanged={onChanged} actions={actions} />, {
    initialAuthState: {
      user: { ...mockUserByRole[role], id: userId ?? mockUserByRole[role].id },
      role, token: 't', isAuthenticated: true, isLoading: false, isHydrated: true,
    },
  });
  return { actions, onChanged };
}

beforeEach(() => resetStores());
afterEach(cleanup);

describe('acciones por rol y estado (contrato MS2)', () => {
  it.each<[UserRole, WorkOrderStatus, string[], string[]]>([
    ['administrador', 'recibido', ['order-lifecycle-assign'], ['order-lifecycle-delivery']],
    ['administrador', 'esperando_repuestos', ['order-lifecycle-check-availability', 'order-lifecycle-confirm-availability'], []],
    ['administrador', 'listo_para_entrega', ['order-lifecycle-delivery', 'order-lifecycle-assign'], []],
    ['administrador', 'cancelado', ['order-lifecycle-return'], ['order-lifecycle-assign']],
    ['administrador', 'entregado', [], ['order-lifecycle-assign', 'order-lifecycle-return']],
    ['mecanico', 'en_reparacion', ['order-lifecycle-mark-ready'], ['order-lifecycle-assign']],
    ['mecanico', 'esperando_diagnostico', [], ['order-lifecycle-mark-ready']],
    ['cliente', 'esperando_aprobacion_presupuesto', ['order-lifecycle-request-cancel'], ['order-lifecycle-assign']],
    ['cliente', 'en_reparacion', [], ['order-lifecycle-request-cancel']],
  ])('%s en %s', async (role, status, visible, hidden) => {
    await renderPanel(role, status, makeActions(), role === 'mecanico' ? '50' : undefined);
    visible.forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    hidden.forEach((id) => expect(screen.queryByTestId(id)).toBeNull());
  });

  it('el mecánico no asignado ve la acción deshabilitada', async () => {
    await renderPanel('mecanico', 'en_reparacion', makeActions(), '77');
    expect(screen.getByTestId('order-lifecycle-mark-ready')).toBeDisabled();
    expect(screen.getByText(/Solo el mecánico asignado/)).toBeTruthy();
  });
});

describe('operaciones', () => {
  it('el administrador asigna un mecánico y se recarga la orden', async () => {
    const { actions, onChanged } = await renderPanel('administrador', 'recibido');
    await fireEvent.press(screen.getByTestId('order-lifecycle-assign'));
    await waitFor(() => expect(screen.getByTestId('order-lifecycle-mechanic-51')).toBeTruthy());
    // El mecánico actual no se puede volver a elegir.
    expect(screen.getByTestId('order-lifecycle-mechanic-50')).toBeDisabled();

    await fireEvent.press(screen.getByTestId('order-lifecycle-mechanic-51'));

    await waitFor(() => expect(actions.assignMechanic).toHaveBeenCalledWith('31', '51', ''));
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('order-lifecycle-notice')).toHaveTextContent('Orden asignada a Luis.');
  });

  it('el mecánico asignado confirma antes de marcar la orden como lista', async () => {
    const { actions, onChanged } = await renderPanel('mecanico', 'en_reparacion', makeActions(), '50');
    await fireEvent.press(screen.getByTestId('order-lifecycle-mark-ready'));
    expect(actions.markReady).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('order-lifecycle-text'), 'Frenos cambiados');
    await fireEvent.press(screen.getByTestId('order-lifecycle-confirm-submit'));
    await waitFor(() => expect(actions.markReady).toHaveBeenCalledWith('31', 'Frenos cambiados'));
    expect(onChanged).toHaveBeenCalled();
  });

  it('la solicitud de cancelación exige motivo', async () => {
    const { actions } = await renderPanel('cliente', 'recibido');
    await fireEvent.press(screen.getByTestId('order-lifecycle-request-cancel'));
    await fireEvent.press(screen.getByTestId('order-lifecycle-confirm-submit'));
    expect(actions.requestCancellation).not.toHaveBeenCalled();
    expect(screen.getByTestId('order-lifecycle-error')).toHaveTextContent('Indica el motivo.');

    await fireEvent.changeText(screen.getByTestId('order-lifecycle-text'), 'Ya no lo necesito');
    await fireEvent.press(screen.getByTestId('order-lifecycle-confirm-submit'));
    await waitFor(() => expect(actions.requestCancellation).toHaveBeenCalledWith('31', 'Ya no lo necesito'));
  });

  it('muestra el error del backend (409) y no recarga', async () => {
    const actions = makeActions();
    actions.registerDelivery.mockRejectedValueOnce(new Error('La orden no está lista.'));
    const { onChanged } = await renderPanel('administrador', 'listo_para_entrega', actions);
    await fireEvent.press(screen.getByTestId('order-lifecycle-delivery'));
    await fireEvent.press(screen.getByTestId('order-lifecycle-confirm-submit'));
    await waitFor(() => expect(screen.getByTestId('order-lifecycle-error')).toHaveTextContent('La orden no está lista.'));
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('dos pulsaciones seguidas registran una sola entrega', async () => {
    const actions = makeActions();
    let resolve: () => void = () => {};
    actions.registerDelivery.mockImplementation(() => new Promise<void>((r) => { resolve = r; }));
    await renderPanel('administrador', 'listo_para_entrega', actions);
    await fireEvent.press(screen.getByTestId('order-lifecycle-delivery'));
    const submit = screen.getByTestId('order-lifecycle-confirm-submit');
    await act(async () => {
      fireEvent.press(submit);
      fireEvent.press(submit);
    });
    await act(async () => resolve());
    expect(actions.registerDelivery).toHaveBeenCalledTimes(1);
  });

  it('muestra la disponibilidad por orden antes de reservar', async () => {
    const actions = makeActions();
    actions.getOrderAvailability.mockResolvedValue({
      orderId: '31', allAvailable: false,
      parts: [{ partId: '12', name: 'Filtro', providerName: '', required: 2, stock: 1, reservedForOrder: 0, committedElsewhere: 0, available: 1, enough: false, missing: 1 }],
    });
    await renderPanel('administrador', 'esperando_repuestos', actions);
    await fireEvent.press(screen.getByTestId('order-lifecycle-check-availability'));
    await waitFor(() => expect(screen.getByTestId('order-lifecycle-availability')).toHaveTextContent('Aún faltan repuestos', { exact: false }));
    expect(screen.getByText(/faltan 1/)).toBeTruthy();
  });

  it('carga el historial bajo demanda', async () => {
    const actions = makeActions();
    actions.getHistory.mockResolvedValue([
      { id: '1', from: 'recibido', to: 'esperando_diagnostico', actorId: '99', origin: 'usuario', at: '2026-11-20T11:00:00Z', observation: 'Asignado' },
    ]);
    await renderPanel('cliente', 'esperando_diagnostico', actions);
    expect(actions.getHistory).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('order-history-show'));
    await waitFor(() => expect(screen.getByTestId('order-history-1')).toHaveTextContent('Recibido → Esperando diagnóstico', { exact: false }));
  });
});

describe('cancelaciones pendientes (Administrador)', () => {
  it('lista, confirma y vuelve a cargar', async () => {
    const actions = {
      getPendingCancellations: jest.fn()
        .mockResolvedValueOnce([{ id: '3', orderId: '31', clientUserId: '7', statusWhenRequested: 'recibido', reason: 'Cambio', state: 'pendiente', requestedAt: '2026-11-26T10:00:00Z' }])
        .mockResolvedValueOnce([]),
      confirmCancellation: jest.fn().mockResolvedValue(undefined),
    };
    await renderWithProviders(<PendingCancellationsSection actions={actions as never} />);
    await fireEvent.press(screen.getByTestId('pending-cancellations-load'));
    await waitFor(() => expect(screen.getByTestId('pending-cancellation-3')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('pending-cancellation-review-3'));
    await fireEvent.press(screen.getByTestId('pending-cancellation-confirm-3'));

    await waitFor(() => expect(screen.getByTestId('pending-cancellations-empty')).toBeTruthy());
    expect(actions.confirmCancellation).toHaveBeenCalledWith('31');
  });
});

describe('crear orden desde el vehículo (Administrador)', () => {
  it('pide confirmación y muestra el 409 de orden activa', async () => {
    const createOrder = jest.fn().mockRejectedValue(new Error('El vehículo ya tiene la orden activa 31.'));
    await renderWithProviders(<CreateOrderForVehicle vehicleId="12" createOrder={createOrder} />);

    await fireEvent.press(screen.getByTestId('create-order-start'));
    expect(createOrder).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('create-order-confirm'));

    await waitFor(() => expect(screen.getByTestId('create-order-error')).toHaveTextContent('El vehículo ya tiene la orden activa 31.'));
    expect(createOrder).toHaveBeenCalledWith('12');
  });
});
