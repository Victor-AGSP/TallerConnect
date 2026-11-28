import { AxiosError, AxiosHeaders, create } from 'axios';

import { cleanup, renderWithProviders, resetStores, screen } from '../../test-utils';
import { VehicleDetailScreen } from '@/components/vehicles/VehicleDetailScreen';
import { attachErrorInterceptor, registerUnauthorizedHandler } from '@/services/api/interceptors';
import { attachRetryInterceptor } from '@/services/api/retry';
import { attachHttpTraceInterceptor } from '@/services/api/trace';
import { advanceSession, sessionGeneration } from '@/services/api/session-identity';
import { normalizeOrderServiceError } from '@/services/service-error';
import { ordersService } from '@/services/orders.service';
import { vehiclesService } from '@/services/vehicles.service';

const PRIVATE = 'SYNTHETIC_PRIVATE_';

function privateError(status?: number) {
  const config = {
    baseURL: 'https://example.invalid/api',
    url: `/ordenes?token=${PRIVATE}QUERY#${PRIVATE}FRAGMENT`,
    method: 'get',
    headers: new AxiosHeaders({ Authorization: `Bearer ${PRIVATE}HEADER`, Cookie: `${PRIVATE}COOKIE` }),
    data: { password: `${PRIVATE}BODY`, nested: { token: `${PRIVATE}NESTED` } },
  };
  return new AxiosError(`${PRIVATE}MESSAGE`, status ? 'ERR_BAD_RESPONSE' : 'ERR_NETWORK', config,
    { nested: { cookie: `${PRIVATE}REQUEST` } }, status ? {
      config, status, statusText: '', headers: { 'set-cookie': [`${PRIVATE}RESPONSE_COOKIE`] },
      data: { detail: `${PRIVATE}RESPONSE`, nested: { token: `${PRIVATE}RESPONSE_NESTED` } },
    } : undefined);
}

describe('SCRUM-151: diagnósticos sin secretos, con HTTP simulado', () => {
  beforeEach(() => {
    resetStores();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'info').mockImplementation(() => {});
    registerUnauthorizedHandler(jest.fn());
  });

  afterEach(() => {
    cleanup();
    registerUnauthorizedHandler(null);
    jest.restoreAllMocks();
  });

  it('retry elimina query/fragmento sin perder método, ruta ni número de intento', async () => {
    let calls = 0;
    const client = create({
      baseURL: 'https://example.invalid/api',
      adapter: async (config) => {
        calls++;
        if (calls === 1) {
          const error = privateError(503);
          error.config = config;
          throw error;
        }
        return { config, status: 200, statusText: '', headers: {}, data: [] };
      },
    });
    attachRetryInterceptor(client, { maxRetries: 1, retryDelayMs: 0 });
    await client.get(`/ordenes?token=${PRIVATE}QUERY#${PRIVATE}FRAGMENT`, {
      headers: { Authorization: `Bearer ${PRIVATE}HEADER` },
    });
    const output = JSON.stringify(jest.mocked(console.warn).mock.calls);
    expect(calls).toBe(2);
    expect(output).not.toContain(PRIVATE);
    expect(output).toContain('GET');
    expect(output).toContain('/api/ordenes');
    expect(output).toContain('1');
  });

  it.each([401, 403, 500, 503, undefined])('HTTP %s / red no registra configuración ni objetos anidados', async (status) => {
    const client = create({
      baseURL: 'https://example.invalid/api',
      adapter: async (config) => {
        const error = privateError(status);
        error.config = config;
        throw error;
      },
    });
    attachHttpTraceInterceptor(client);
    attachErrorInterceptor(client);
    await expect(client.get(`/ordenes?token=${PRIVATE}QUERY#${PRIVATE}FRAGMENT`, {
      headers: { Authorization: `Bearer ${PRIVATE}HEADER`, Cookie: `${PRIVATE}COOKIE` },
      data: { password: `${PRIVATE}BODY`, nested: { token: `${PRIVATE}NESTED` } },
    })).rejects.toBeInstanceOf(AxiosError);
    const output = JSON.stringify([
      ...jest.mocked(console.info).mock.calls,
      ...jest.mocked(console.warn).mock.calls,
      ...jest.mocked(console.error).mock.calls,
    ]);
    expect(output).not.toContain(PRIVATE);
    expect(output).toContain('GET');
    expect(output).toContain('/api/ordenes');
    expect(output).toContain(String(status ?? 'NETWORK_ERROR'));
  });

  it('fallo del manejador de sesión se registra sin volcar su error Axios anidado', async () => {
    const nested = privateError(500);
    registerUnauthorizedHandler(() => Promise.reject(nested));
    const client = create({ adapter: async () => { throw privateError(401); } });
    attachErrorInterceptor(client);
    await expect(client.get('/ordenes')).rejects.toBeInstanceOf(AxiosError);
    expect(console.error).toHaveBeenCalled();
    expect(jest.mocked(console.error).mock.calls.flat()).not.toContain(nested);
    expect(JSON.stringify(jest.mocked(console.error).mock.calls)).not.toContain(PRIVATE);
  });

  it('ServiceError conserva originalError interno pero no lo serializa en informes públicos', () => {
    const raw = privateError(503);
    const error = normalizeOrderServiceError(raw, 'No se pudieron consultar las órdenes.');
    expect(error.originalError).toBe(raw);
    expect(error.status).toBe(503);
    expect(error.code).toBe('ORDER_SERVER_ERROR');
    expect(JSON.stringify(error)).not.toContain(PRIVATE);
    expect(Object.keys(error)).not.toContain('originalError');
  });

  it('VehicleDetail registra metadatos seguros en vez de pasar ServiceError completo a console.error', async () => {
    const raw = privateError(500);
    const error = normalizeOrderServiceError(raw, 'Error de consulta.');
    jest.spyOn(vehiclesService, 'getVehicleById').mockResolvedValue({
      id: '12', plate: 'QA1234', brand: 'Prueba', model: 'QA', year: null, mileage: null,
    });
    jest.spyOn(ordersService, 'getOrders').mockRejectedValue(error);
    await renderWithProviders(<VehicleDetailScreen role="cliente" vehicleId="12" />);
    expect(await screen.findByTestId('vehicle-detail-orders-error')).toBeTruthy();
    expect(jest.mocked(console.error).mock.calls.flat()).not.toContain(error);
    expect(JSON.stringify(jest.mocked(console.error).mock.calls)).not.toContain(PRIVATE);
    expect(JSON.stringify(jest.mocked(console.error).mock.calls)).toContain('500');
  });

  it('un 401 de generación anterior no dispara cierre ni log de sesión vigente', async () => {
    const previous = sessionGeneration();
    advanceSession();
    const handler = jest.fn();
    registerUnauthorizedHandler(handler);
    const client = create({ adapter: async () => {
      const error = privateError(401);
      Object.assign(error.config!, { __sessionGeneration: previous });
      throw error;
    } });
    attachErrorInterceptor(client);
    await expect(client.get('/ordenes')).rejects.toBeInstanceOf(AxiosError);
    expect(handler).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });
});
