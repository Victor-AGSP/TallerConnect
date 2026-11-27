import { AxiosError } from 'axios';
import { apiClient } from '@/services/api/client';
import { createBudgetEditActions } from '@/components/budgets/budget-edit-actions';
import { orderLifecycleService } from '@/services/order-lifecycle.service';
import { budgetsService } from '@/services/budgets.service';
import type { ManagedBudget as Budget } from '@/models/budget-management.model';

const adapter = apiClient.defaults.adapter;
afterEach(() => { apiClient.defaults.adapter = adapter; jest.restoreAllMocks(); });

it.each([
  [{ error: { codigo: 'GATEWAY_SATURADA' } }, 'uncertain'],
  [{ detail: 'No fue posible validar la orden con el servicio de órdenes' }, 'uncertain'],
])('no afirma una reserva ante 503 sin hecho persistido: %p', async (data, outcome) => {
  apiClient.defaults.adapter = async (config) => { throw new AxiosError('503', '', config, null, { status: 503, statusText: '', headers: {}, data, config }); };
  await expect(orderLifecycleService.confirmAvailability('31')).rejects.toMatchObject({ outcome });
});

it('una reserva 200 vacía es incompatible', async () => {
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: '', headers: {}, data: {}, config });
  await expect(orderLifecycleService.confirmAvailability('31')).rejects.toMatchObject({ outcome: 'incompatible' });
});

it('un 503 previo al envío no es SendApplicationPendingError', async () => {
  const actions = createBudgetEditActions({ canSend: true });
  jest.spyOn(budgetsService, 'sendBudgetVersion').mockRejectedValue({ originalError: { response: { status: 503, data: { detail: 'MS2 no disponible para validar' } } } });
  await expect(actions.sendVersion!('5', 1)).rejects.not.toMatchObject({ name: 'SendApplicationPendingError' });
});

it('recupera un borrador compatible tras respuesta perdida y no crea otro', async () => {
  const before: Budget = { id: '5', orderId: '31', createdAt: '2026-11-20T00:00:00Z', latestVersion: 1, versionCount: 1, latestVersionStatus: 'enviada', latestVersionTotal: 0, currentVersion: null,
    versions: [{ number: 1, status: 'enviada', isModification: false, createdAt: '2026-11-20T00:00:00Z', sentAt: '2026-11-20T00:00:00Z', total: 0, items: [], decision: null }] };
  const after = { ...before, latestVersion: 2, latestVersionStatus: 'borrador' as const, versions: [...before.versions, { ...before.versions[0], number: 2, status: 'borrador' as const, sentAt: null }] };
  jest.spyOn(budgetsService, 'getBudgetById').mockResolvedValueOnce(before).mockResolvedValue(after);
  const create = jest.spyOn(budgetsService, 'createBudgetVersion').mockRejectedValue(new Error('Respuesta perdida'));
  const actions = createBudgetEditActions({ canSend: true });
  await expect(actions.createVersion('5', 1)).resolves.toEqual(after);
  await expect(actions.createVersion('5', 1)).resolves.toEqual(after);
  expect(create).toHaveBeenCalledTimes(1);
});

it('consulta el hecho y el estado MS2 para reconstruir un envío pendiente', async () => {
  const actions = createBudgetEditActions({ canSend: true });
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: '', headers: {}, config,
    data: config.url?.includes('envio-inicial') ? { presupuesto_id: 5, orden_id: 31, envio_inicial_confirmado: true } : { orden_id: 31, estado_codigo: 2 },
  });
  await expect(actions.getSendStatus!('5', '31')).resolves.toBe('pending');
});
