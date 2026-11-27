import type { InternalAxiosRequestConfig } from 'axios';

import { mockUserByRole } from '@/mocks/users.mock';
import { apiClient } from '@/services/api/client';
import { authService } from '@/services/auth.service';
import { clientProfileService } from '@/services/client-profile.service';
import { useAuthStore } from '@/stores/authStore';
import { resetStores } from '../test-utils';

/**
 * AUD-05: con rol Cliente, MS2 exige POST /api/clientes/perfil tras el login
 * (contrato gateway 3.1.0). Es idempotente y no debe invalidar la sesión.
 */
const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  jest.restoreAllMocks();
});

beforeEach(() => resetStores());

describe('perfil Cliente de MS2 tras el login', () => {
  it('envía POST /clientes/perfil sin identidad en el cuerpo', async () => {
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return Promise.resolve({
        data: { cliente_id: 4, usuario_id: 9, telefono: null },
        status: 201, statusText: '', headers: {}, config,
      });
    };

    await expect(clientProfileService.ensureProfile()).resolves.toEqual({ cliente_id: 4, usuario_id: 9, telefono: null });
    expect(requests[0].method).toBe('post');
    expect(requests[0].url).toBe('/clientes/perfil');
    expect(JSON.parse(String(requests[0].data))).toEqual({});
  });

  it.each([
    ['cliente', 1],
    ['mecanico', 0],
    ['administrador', 0],
  ] as const)('el login de %s prepara el perfil %i vez/veces', async (role, times) => {
    jest.spyOn(authService, 'login').mockResolvedValue({ user: mockUserByRole[role], token: 'token-de-prueba' });
    const ensure = jest.spyOn(clientProfileService, 'ensureProfile').mockResolvedValue(null);

    await useAuthStore.getState().login({ email: 'a@b.cl', password: 'x' });

    expect(ensure).toHaveBeenCalledTimes(times);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('un fallo al preparar el perfil no cierra la sesión del cliente', async () => {
    jest.spyOn(authService, 'login').mockResolvedValue({ user: mockUserByRole.cliente, token: 'token-de-prueba' });
    jest.spyOn(clientProfileService, 'ensureProfile').mockRejectedValue(new Error('503'));

    await expect(useAuthStore.getState().login({ email: 'a@b.cl', password: 'x' })).resolves.toBeUndefined();
    expect(useAuthStore.getState().role).toBe('cliente');
  });
});
