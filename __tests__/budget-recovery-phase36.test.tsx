import { act, cleanup, renderWithProviders, screen, waitFor } from '../test-utils';
import { BudgetManagementPanel, type BudgetEditActions } from '@/components/budgets/BudgetManagementPanel';
import type { Budget, BudgetVersion } from '@/models/budget.model';

const version: BudgetVersion = { number: 1, status: 'enviada', isModification: false,
  createdAt: '2026-11-20T00:00:00Z', sentAt: '2026-11-20T00:00:00Z', total: '0', items: [], decision: null };
const budget: Budget = { id: '5', orderId: '31', createdAt: version.createdAt, latestVersion: 1,
  latestStatus: 'enviada', latestTotal: '0', currentVersion: null, versions: [version] };
const actionsFor = (getSendStatus: BudgetEditActions['getSendStatus']): BudgetEditActions => ({
  getSendStatus, searchParts: jest.fn(), checkAvailability: jest.fn(), createBudget: jest.fn(),
  replaceItems: jest.fn(), createVersion: jest.fn(), retrySendApplication: jest.fn(),
});
const changed = jest.fn();
afterEach(cleanup);

it('descarta el pendiente y el error al abrir otro presupuesto; ignora la respuesta anterior', async () => {
  let finish!: (status: 'pending') => void;
  const getStatus = jest.fn().mockResolvedValueOnce('pending')
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
    .mockResolvedValueOnce('applied');
  const actions = actionsFor(getStatus);
  const panel = (value: Budget) => <BudgetManagementPanel orderId={value.orderId} budget={value}
    version={value.versions[0]} actions={actions} onChanged={changed} />;
  const view = await renderWithProviders(panel(budget));
  await waitFor(() => expect(screen.getByTestId('budget-send-pending')).toBeTruthy());
  await view.rerender(panel({ ...budget, id: '6', orderId: '32' }));
  expect(screen.queryByTestId('budget-send-pending')).toBeNull();
  await view.rerender(panel({ ...budget, id: '7', orderId: '33' }));
  await act(async () => finish('pending'));
  expect(screen.queryByTestId('budget-send-pending')).toBeNull();
  expect(changed).not.toHaveBeenCalled();
});

it('cancela el transporte al desmontar y no publica errores tardíos', async () => {
  let fail!: (reason: Error) => void;
  const status = jest.fn().mockImplementation(() => new Promise((_, reject) => { fail = reject; }));
  const view = await renderWithProviders(<BudgetManagementPanel orderId="31" budget={budget}
    version={version} actions={actionsFor(status)} onChanged={changed} />);
  await view.unmount();
  const signal = status.mock.calls[0][2] as AbortSignal;
  expect(signal?.aborted).toBe(true);
  await act(async () => fail(new Error('tardío')));
  expect(changed).not.toHaveBeenCalled();
});

it('un contenedor actions nuevo no repite consultas; una recarga de presupuesto recupera el error', async () => {
  const status = jest.fn().mockRejectedValueOnce(new Error('red')).mockResolvedValue('pending');
  const panel = (value: Budget) => <BudgetManagementPanel orderId="31" budget={value}
    version={version} actions={actionsFor(status)} onChanged={changed} />;
  const view = await renderWithProviders(panel(budget));
  await waitFor(() => expect(screen.getByTestId('budget-management-error')).toBeTruthy());
  await view.rerender(panel(budget));
  expect(status).toHaveBeenCalledTimes(1);
  await view.rerender(panel({ ...budget }));
  await waitFor(() => expect(screen.getByTestId('budget-send-pending')).toBeTruthy());
  expect(screen.queryByTestId('budget-management-error')).toBeNull();
  expect(status).toHaveBeenCalledTimes(2);
});
