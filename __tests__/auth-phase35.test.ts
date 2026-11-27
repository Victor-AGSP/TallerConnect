import { AxiosError } from 'axios';
import { mockUserByRole } from '@/mocks/users.mock';
import { authService } from '@/services/auth.service';
import { clientProfileService } from '@/services/client-profile.service';
import { createApiClient } from '@/services/api/client';
import { useAuthStore } from '@/stores/authStore';
import { storage } from '@/utils/storage';
import { resetStores } from '../test-utils';

jest.mock('@/utils/storage', () => {
  const data = new Map<string, string>();
  return { STORAGE_KEYS: { AUTH_TOKEN: 'token', USER_DATA: 'user' }, storage: {
    get: jest.fn(async (key: string) => data.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => { data.set(key, value); }),
    setObject: jest.fn(async (key: string, value: unknown) => { data.set(key, JSON.stringify(value)); }),
    getObject: jest.fn(async (key: string) => JSON.parse(data.get(key) ?? 'null')),
    remove: jest.fn(async (key: string) => { data.delete(key); }),
    clearSession: jest.fn(async () => { data.clear(); }),
  } };
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

beforeEach(async () => { await useAuthStore.getState().logout(); resetStores(); });
afterEach(() => jest.restoreAllMocks());

it('un 401 tardío de A no borra la sesión B', async () => {
  await useAuthStore.getState().setAuth(mockUserByRole.administrador, 'synthetic-A');
  const client = createApiClient({ retryConfig: { disableRetry: true } });
  const started = deferred<void>();
  const response = deferred<never>();
  client.defaults.adapter = async (config) => {
    started.resolve();
    try { return await response.promise; } catch {
      throw new AxiosError('401', 'ERR_BAD_RESPONSE', config, null, {
        status: 401, statusText: '', data: {}, headers: {}, config,
      });
    }
  };
  const old = client.get('/auth/me').catch((error) => error);
  await started.promise;
  await useAuthStore.getState().logout();
  await useAuthStore.getState().setAuth(mockUserByRole.mecanico, 'synthetic-B');
  response.reject(new Error('late'));
  await old;
  expect(useAuthStore.getState().token).toBe('synthetic-B');
});

it('autentica sin esperar MS2 y comparte una preparación pendiente', async () => {
  const profile = deferred<{ cliente_id: number; usuario_id: number; telefono: null }>();
  jest.spyOn(authService, 'login').mockResolvedValue({ user: { ...mockUserByRole.cliente, id: '9' }, token: 'synthetic-C' });
  const ensure = jest.spyOn(clientProfileService, 'ensureProfile').mockReturnValue(profile.promise);
  await useAuthStore.getState().login({ email: 'test@example.invalid', password: 'synthetic' });
  expect(useAuthStore.getState()).toMatchObject({ isAuthenticated: true, profileStatus: 'preparing' });
  const first = useAuthStore.getState().ensureClientProfile();
  const second = useAuthStore.getState().ensureClientProfile();
  expect(ensure).toHaveBeenCalledTimes(1);
  profile.resolve({ cliente_id: 4, usuario_id: 9, telefono: null });
  await Promise.all([first, second]);
  expect(useAuthStore.getState().profileStatus).toBe('ready');
});

it('recupera perfil fallido al rehidratar y no acepta null como preparado', async () => {
  await useAuthStore.getState().setAuth({ ...mockUserByRole.cliente, id: '9' }, 'synthetic-C');
  const ensure = jest.spyOn(clientProfileService, 'ensureProfile').mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ cliente_id: 4, usuario_id: 9, telefono: null });
  await expect(useAuthStore.getState().ensureClientProfile()).rejects.toThrow();
  expect(useAuthStore.getState().profileStatus).toBe('error');
  await useAuthStore.getState().hydrateSession();
  await useAuthStore.getState().ensureClientProfile();
  expect(ensure).toHaveBeenCalledTimes(2);
  expect(useAuthStore.getState().profileStatus).toBe('ready');
  expect(await storage.get('token')).toBe('synthetic-C');
});

it('un perfil anterior no prepara al usuario nuevo', async () => {
  const profile = deferred<{ cliente_id: number; usuario_id: number; telefono: null }>();
  await useAuthStore.getState().setAuth({ ...mockUserByRole.cliente, id: '9' }, 'synthetic-C');
  jest.spyOn(clientProfileService, 'ensureProfile').mockReturnValue(profile.promise);
  const old = useAuthStore.getState().ensureClientProfile().catch(() => undefined);
  await useAuthStore.getState().setAuth({ ...mockUserByRole.cliente, id: '10' }, 'synthetic-D');
  profile.resolve({ cliente_id: 4, usuario_id: 9, telefono: null });
  await old;
  expect(useAuthStore.getState().profileStatus).toBe('idle');
});
