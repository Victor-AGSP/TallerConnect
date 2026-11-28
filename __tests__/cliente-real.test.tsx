import { fireEvent, renderWithProviders, screen } from '../test-utils';
import ClienteScreen from '@/app/(cliente)/cliente';
import { BudgetDetailScreen } from '@/components/budgets/BudgetDetailScreen';
import { budgetsService } from '@/services/budgets.service';
import { ordersService } from '@/services/orders.service';

const mockPush = jest.fn();
const mockParams = jest.fn((): { id?: string } => ({}));
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => mockParams(),
}));
jest.mock('@/config/env', () => ({
  ...jest.requireActual('@/config/env'),
  ENV: { ...jest.requireActual('@/config/env').ENV, USE_DEMO_DATA: false },
}));

describe('Consulta del cliente sin demostración', () => {
  beforeEach(() => { mockPush.mockClear(); mockParams.mockReturnValue({}); });
  afterEach(() => jest.restoreAllMocks());

  it('ofrece la consulta real de vehículos sin inventar una orden o presupuesto', async () => {
    await renderWithProviders(<ClienteScreen />);
    expect(screen.queryByText('AB-CD-12')).toBeNull();
    expect(screen.queryByText('OT-00124')).toBeNull();
    expect(screen.queryByText(/demostración/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ver mis vehículos' }));
    expect(mockPush).toHaveBeenCalledWith('/(cliente)/mis-vehiculos');
  });

  // Integración final: sin `id`, la ruta muestra el presupuesto más reciente de las
  // órdenes propias del cliente (Juan, aff1fc4). Se conserva el requisito de Victor:
  // nunca se consulta ni se muestra una orden fija o inventada.
  it('no consulta ni selecciona una orden fija si falta su identificador', async () => {
    const orders = jest.spyOn(ordersService, 'getOrders').mockResolvedValue([]);
    const load = jest.spyOn(budgetsService, 'getBudgetForOrder');
    await renderWithProviders(<BudgetDetailScreen />);
    await screen.findByTestId('budget-detail-empty');
    expect(orders).toHaveBeenCalledTimes(1);
    expect(load).not.toHaveBeenCalled();
    expect(screen.queryByText('OT-00124')).toBeNull();
  });

  it('sin identificador consulta solo las órdenes devueltas para el cliente', async () => {
    jest.spyOn(ordersService, 'getOrders').mockResolvedValue([
      { id: '41', updatedAt: '2026-11-02T10:00:00Z' },
    ] as never);
    const load = jest.spyOn(budgetsService, 'getBudgetForOrder').mockResolvedValue(null);
    await renderWithProviders(<BudgetDetailScreen />);
    await screen.findByTestId('budget-detail-empty');
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith('41');
    expect(load).not.toHaveBeenCalledWith('OT-00124');
  });

  it('consulta el servicio para la orden solicitada y conserva el resultado vacío', async () => {
    mockParams.mockReturnValue({ id: '987' });
    const load = jest.spyOn(budgetsService, 'getBudgetForOrder').mockResolvedValue(null);
    await renderWithProviders(<BudgetDetailScreen />);
    await screen.findByTestId('order-budget-empty');
    expect(load).toHaveBeenCalledWith('987');
    expect(screen.queryByText('OT-00124')).toBeNull();
  });

  it('muestra el error de consulta sin sustituirlo por presupuesto demo', async () => {
    mockParams.mockReturnValue({ id: '987' });
    jest.spyOn(budgetsService, 'getBudgetForOrder').mockRejectedValue(new Error('Servicio no disponible'));
    await renderWithProviders(<BudgetDetailScreen />);
    await screen.findByTestId('order-budget-error');
    expect(screen.queryByText('OT-00124')).toBeNull();
  });
});
