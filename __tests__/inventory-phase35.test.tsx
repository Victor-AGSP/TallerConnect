import { cleanup, fireEvent, renderWithProviders, resetStores, screen, waitFor } from '../test-utils';
import { MovementForm } from '@/components/inventory/PartManagement';
import { useAuthStore } from '@/stores/authStore';
import { mockUserByRole } from '@/mocks/users.mock';
import { storage } from '@/utils/storage';
import { createMovementJournal } from '@/services/movement-journal';

jest.mock('@/utils/storage', () => {
  const values = new Map<string, string>();
  return { STORAGE_KEYS: { AUTH_TOKEN: 'token', USER_DATA: 'user' }, storage: {
    get: jest.fn(async (key: string) => values.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => { values.set(key, value); }),
    clearSession: jest.fn(async () => values.clear()),
  } };
});
beforeEach(async () => {
  resetStores();
  await storage.clearSession();
  useAuthStore.setState({ user: { ...mockUserByRole.administrador, id: '99' }, isAuthenticated: true });
});
afterEach(cleanup);

it('conserva la clave y los datos inciertos después de desmontar', async () => {
  const keys: string[] = [];
  const server = new Set<string>();
  let physical = 10;
  const register = jest.fn(async (input: { operationKey: string; quantity: number }) => {
    keys.push(input.operationKey);
    if (!server.has(input.operationKey)) {
      server.add(input.operationKey); physical += input.quantity;
      throw new Error('Respuesta perdida');
    }
    return { repeated: true };
  });
  const saved = jest.fn();
  const view = await renderWithProviders(<MovementForm partId="12" onSaved={saved} register={register} />);
  await fireEvent.changeText(screen.getByTestId('movement-quantity'), '2');
  await fireEvent.press(screen.getByTestId('movement-submit'));
  await waitFor(() => expect(screen.getByTestId('movement-form-error')).toBeTruthy());
  view.unmount();
  await renderWithProviders(<MovementForm partId="12" onSaved={saved} register={register} />);
  await waitFor(() => expect(screen.getByTestId('movement-quantity').props.value).toBe('2'));
  await fireEvent.press(screen.getByTestId('movement-submit'));
  await waitFor(() => expect(saved).toHaveBeenCalled());
  expect(keys[1]).toBe(keys[0]);
  expect(physical).toBe(12);
});

it('un diario nuevo recupera almacenamiento tras reinicio, bloquea otros datos y aísla usuario', async () => {
  const send = jest.fn().mockRejectedValue(new Error('Resultado incierto'));
  const payload = { partId: '12', type: 'ingreso' as const, quantity: 2 };
  await expect(createMovementJournal().execute('99', payload, send)).rejects.toThrow();
  const journal = createMovementJournal();
  const saved = await journal.load('99', '12');
  await expect(journal.execute('99', { ...payload, quantity: 3 }, send)).rejects.toThrow(/incierto/);
  expect(send).toHaveBeenCalledTimes(1);
  expect(await journal.load('100', '12')).toBeNull();
  send.mockResolvedValueOnce({ repeated: true });
  await journal.execute('99', payload, send);
  expect(send.mock.calls[1][0].operationKey).toBe(saved?.operationKey);
  expect((await journal.load('99', '12'))?.state).toBe('confirmed');
});
