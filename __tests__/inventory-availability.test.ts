import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

import { INVALID_AVAILABILITY_RESPONSE } from '@/mappers/inventory.mapper';
import { apiClient } from '@/services/api/client';
import { buildAvailabilityRequest, inventoryService } from '@/services/inventory.service';

/**
 * POST /api/inventario/disponibilidad (MS3) con el cliente HTTP real;
 * solo se sustituye el adaptador de red de Axios.
 */
const originalAdapter = apiClient.defaults.adapter;
const adapter = jest.fn();

beforeEach(() => {
  adapter.mockReset();
  apiClient.defaults.adapter = adapter;
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { data, status, statusText: '', headers: {}, config };
  if (status >= 400) {
    return Promise.reject(new AxiosError('error', String(status), config, null, response));
  }
  return Promise.resolve(response);
};

const CONTRACT_RESPONSE = {
  orden_id: 31,
  disponible: false,
  repuestos: [
    {
      repuesto_id: 12,
      nombre: 'Pastillas de freno',
      proveedor_nombre: 'Frenos Chile',
      requerido: 4,
      stock: 3,
      reservado_para_orden: 0,
      comprometido_otras_ordenes: 1,
      disponible: 2,
      alcanza: false,
      faltan: 2,
    },
  ],
};

describe('disponibilidad de stock de repuestos', () => {
  it('envía ConsultaDisponibilidad con orden_id y enteros, y mapea el resultado', async () => {
    adapter.mockImplementation((config: InternalAxiosRequestConfig) => respond(config, 200, CONTRACT_RESPONSE));

    const result = await inventoryService.checkAvailability([{ partId: '12', quantity: 4 }], '31');

    const [config] = adapter.mock.calls[0] as [InternalAxiosRequestConfig];
    expect(config.method).toBe('post');
    expect(config.url).toBe('/inventario/disponibilidad');
    expect(JSON.parse(config.data as string)).toEqual({ orden_id: 31, items: [{ repuesto_id: 12, cantidad: 4 }] });
    expect(AxiosHeaders.from(config.headers).get('Content-Type')).toContain('application/json');

    expect(result).toEqual({
      orderId: '31',
      allAvailable: false,
      parts: [
        {
          partId: '12',
          name: 'Pastillas de freno',
          providerName: 'Frenos Chile',
          required: 4,
          stock: 3,
          reservedForOrder: 0,
          committedElsewhere: 1,
          available: 2,
          enough: false,
          missing: 2,
        },
      ],
    });
  });

  it.each([
    ['sin ítems', [], undefined],
    ['cantidad fraccionaria', [{ partId: '1', quantity: 1.5 }], undefined],
    ['cantidad 0', [{ partId: '1', quantity: 0 }], undefined],
    ['repuesto no numérico', [{ partId: 'R-1', quantity: 1 }], undefined],
    ['orden no válida', [{ partId: '1', quantity: 1 }], 'OT-1'],
  ])('valida la consulta antes de enviarla: %s', async (_case, items, orderId) => {
    expect(() => buildAvailabilityRequest(items, orderId)).toThrow();
    await expect(inventoryService.checkAvailability(items, orderId)).rejects.toThrow();
    expect(adapter).not.toHaveBeenCalled();
  });

  it('rechaza una respuesta que no cumple el contrato', async () => {
    adapter.mockImplementation((config: InternalAxiosRequestConfig) => respond(config, 200, { repuestos: 'x' }));

    await expect(inventoryService.checkAvailability([{ partId: '12', quantity: 1 }])).rejects.toThrow(
      INVALID_AVAILABILITY_RESPONSE,
    );
  });

  it('informa el error del backend (403 sin permiso)', async () => {
    adapter.mockImplementation((config: InternalAxiosRequestConfig) =>
      respond(config, 403, { detail: 'No autorizado' }),
    );

    await expect(inventoryService.checkAvailability([{ partId: '12', quantity: 1 }], '31')).rejects.toThrow();
  });
});
