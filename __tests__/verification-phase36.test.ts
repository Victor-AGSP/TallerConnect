import { AxiosError } from 'axios';
import { apiClient } from '@/services/api/client';
import { createMovementJournal } from '@/services/movement-journal';
import { storage } from '@/utils/storage';
import { useAuthStore } from '@/stores/authStore';
import { mockUserByRole } from '@/mocks/users.mock';
import { createBudgetEditActions } from '@/components/budgets/budget-edit-actions';
import { budgetsService } from '@/services/budgets.service';
import { orderLifecycleService } from '@/services/order-lifecycle.service';
import { parseContractId } from '@/services/api/ids';
import type { ManagedBudget } from '@/models/budget-management.model';

const original = apiClient.defaults.adapter;
let values: Map<string, string>;
beforeEach(() => {
  values = new Map();
  jest.spyOn(storage, 'get').mockImplementation(async (key) => values.get(key) ?? null);
  jest.spyOn(storage, 'set').mockImplementation(async (key, value) => { values.set(key, value); });
  jest.spyOn(storage, 'remove').mockImplementation(async (key) => { values.delete(key); });
});
afterEach(async () => { await useAuthStore.getState().logout(); apiClient.defaults.adapter = original; jest.restoreAllMocks(); });

function serve(status: number, data: unknown) {
  apiClient.defaults.adapter = async (config) => {
    const response = { config, status, statusText: '', headers: {}, data };
    if (status >= 400) throw new AxiosError('fallo QA', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };
}

it.each([404, 503, 'otro-usuario'] as const)('el perfil %p no habilita requests protegidos MS2', async (failure) => {
  await useAuthStore.getState().setAuth({ ...mockUserByRole.cliente, id: '4' }, 'fixture-cliente');
  let protectedRequests = 0;
  apiClient.defaults.adapter = async (config) => {
    if (config.url !== '/clientes/perfil') { protectedRequests++; throw new Error('No debe llegar a MS2'); }
    const response = { config, status: typeof failure === 'number' ? failure : 200, statusText: '', headers: {},
      data: typeof failure === 'number' ? { detail: 'MS2 QA no disponible' } : { cliente_id: 1, usuario_id: 999, telefono: null } };
    if (response.status >= 400) throw new AxiosError('MS2', '', config, null, response);
    return response;
  };
  await expect(apiClient.get('/vehiculos')).rejects.toThrow();
  expect(useAuthStore.getState().profileStatus).toBe('error');
  expect(useAuthStore.getState().isAuthenticated).toBe(true);
  expect(protectedRequests).toBe(0);
});

it('el diario sobrevive logout, nueva sesión del mismo usuario y muchos días pendientes', async () => {
  const payload = { partId: '12', type: 'ingreso' as const, quantity: 2 };
  const send = jest.fn().mockRejectedValue(new Error('respuesta perdida'));
  await createMovementJournal().execute('99', payload, send).catch(() => {});
  const key = send.mock.calls[0][0].operationKey;
  await useAuthStore.getState().setAuth({ ...mockUserByRole.administrador, id: '99' }, 'fixture-A');
  await useAuthStore.getState().logout();
  await useAuthStore.getState().setAuth({ ...mockUserByRole.administrador, id: '99' }, 'fixture-B');
  jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 90 * 86400_000);
  const next = createMovementJournal();
  expect((await next.load('99', '12'))?.operationKey).toBe(key);
  expect(await next.load('99', '13')).toBeNull();
  expect(await next.load('100', '12')).toBeNull();
  send.mockResolvedValueOnce({ repeated: true });
  await next.execute('99', payload, send);
  expect(send.mock.calls[1][0].operationKey).toBe(key);
  const raw = values.get('tc.movement.v1.99.12')!;
  expect(raw).not.toContain('password');
  expect(raw).not.toContain('precio');
  expect(raw).not.toContain('fixture-B');
  expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['canonical', 'operationKey', 'partId', 'quantity', 'state', 'type', 'userId']);
});

it('un diario corrupto se conserva y bloquea el POST', async () => {
  values.set('tc.movement.v1.99.12', '{corrupto');
  const send = jest.fn();
  await expect(createMovementJournal().execute('99', { partId: '12', type: 'ingreso', quantity: 2 }, send)).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  expect(values.get('tc.movement.v1.99.12')).toBe('{corrupto');
});

it('sin persistencia durable no se escribe stock', async () => {
  jest.mocked(storage.set).mockRejectedValueOnce(new Error('Cuota agotada'));
  const send = jest.fn();
  await expect(createMovementJournal().execute('99', { partId: '12', type: 'ingreso', quantity: 2 }, send)).rejects.toThrow('Cuota');
  expect(send).not.toHaveBeenCalled();
});

it.each([503, 409])('stock con %i conserva la misma clave y rechaza otra intención', async (status) => {
  const journal = createMovementJournal();
  const payload = { partId: '12', type: 'ajuste' as const, quantity: -2 };
  const send = jest.fn().mockRejectedValue({ response: { status } });
  await journal.execute('99', payload, send).catch(() => {});
  const key = send.mock.calls[0][0].operationKey;
  await expect(journal.execute('99', { ...payload, quantity: -3 }, send)).rejects.toThrow(/incierto/);
  send.mockResolvedValueOnce({ repeated: true });
  await journal.execute('99', payload, send);
  expect(send.mock.calls).toHaveLength(2);
  expect(send.mock.calls[1][0].operationKey).toBe(key);
});

it('503 posterior con hecho válido de reserva es pendiente; 409 no es aplicado', async () => {
  serve(503, { detail: { orden_id: 31, clave_operacion: 'reserva-31', reintento: '/api/inventario/ordenes/31/disponibilidad' } });
  await expect(orderLifecycleService.confirmAvailability('31')).rejects.toMatchObject({ outcome: 'pending' });
  serve(409, { detail: 'Conflicto incompatible' });
  await expect(orderLifecycleService.confirmAvailability('31')).rejects.toMatchObject({ outcome: 'rejected' });
});

it('409 concurrente con borrador incompatible conserva incertidumbre', async () => {
  const before: ManagedBudget = { id: '5', orderId: '31', createdAt: '2026-11-20T00:00:00Z', latestVersion: 1, versionCount: 1,
    latestVersionStatus: 'enviada', latestVersionTotal: 0, currentVersion: null, versions: [{ number: 1, status: 'enviada', isModification: false,
      createdAt: '2026-11-20T00:00:00Z', sentAt: '2026-11-20T00:00:00Z', total: 0, decision: null, items: [] }] };
  const other = { ...before, latestVersion: 2, versions: [...before.versions, { ...before.versions[0], number: 2, status: 'borrador' as const,
    items: [{ id: '1', type: 'mano_de_obra' as const, description: 'Cambio concurrente', partId: null, partName: null, providerName: null, quantity: 1, unitPrice: 1, subtotal: 1 }] }] };
  jest.spyOn(budgetsService, 'getBudgetById').mockResolvedValueOnce(before).mockResolvedValueOnce(other);
  const create = jest.spyOn(budgetsService, 'createBudgetVersion').mockRejectedValue({ response: { status: 409 } });
  await expect(createBudgetEditActions({ canSend: true }).createVersion('5', 1)).rejects.toMatchObject({ outcome: 'uncertain' });
  expect(create).toHaveBeenCalledTimes(1);
});

it('una nueva sesión autorizada recupera el pendiente desde el hecho remoto sin reenviar', async () => {
  await useAuthStore.getState().setAuth(mockUserByRole.administrador, 'fixture-admin-A');
  await useAuthStore.getState().logout();
  await useAuthStore.getState().setAuth(mockUserByRole.administrador, 'fixture-admin-B');
  const methods: string[] = [];
  apiClient.defaults.adapter = async (config) => {
    methods.push(config.method!);
    expect(config.headers.Authorization).toBe('Bearer fixture-admin-B');
    return { config, status: 200, statusText: '', headers: {}, data: config.url?.includes('envio-inicial')
      ? { presupuesto_id: 5, orden_id: 31, envio_inicial_confirmado: true } : { orden_id: 31, estado_codigo: 2 } };
  };
  await expect(createBudgetEditActions({ canSend: true }).getSendStatus!('5', '31')).resolves.toBe('pending');
  expect(methods).toEqual(['get', 'get']);
});

it.each(['9007199254740992', '1e3', '01', '+1', ' 1', '-1', '1.2', 'ot-31', 'ab12cd3'])('no transforma el identificador %p', (value) => {
  expect(parseContractId(value)).toBeNull();
});
it('acepta exactamente MAX_SAFE_INTEGER y rechaza el siguiente', () => {
  expect(parseContractId(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER);
  expect(parseContractId(Number.MAX_SAFE_INTEGER + 1)).toBeNull();
});

it.each([
  ['estado', '9007199254740992', '31'],
  ['estado', '5', '9007199254740992'],
  ['estado', '1e3', '31'],
  ['reintento', '9007199254740992', '31'],
])('las acciones de recuperación %s rechazan ids %s/%s antes del transporte', async (kind, budgetId, orderId) => {
  const get = jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('Transporte alcanzado'));
  const post = jest.spyOn(apiClient, 'post').mockRejectedValue(new Error('Transporte alcanzado'));
  const actions = createBudgetEditActions({ canSend: true });
  await expect(kind === 'estado' ? actions.getSendStatus!(budgetId, orderId) : actions.retrySendApplication!(budgetId)).rejects.toThrow();
  expect(get).not.toHaveBeenCalled();
  expect(post).not.toHaveBeenCalled();
});
