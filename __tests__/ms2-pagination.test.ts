import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { apiClient } from '@/services/api/client';
import { ListTooLargeError, MS2_MAX_PAGES, getAllMs2Pages } from '@/services/api/pagination';
import { ordersService } from '@/services/orders.service';
import { vehiclesService } from '@/services/vehicles.service';

/**
 * AUD-07: los listados de MS2 devolvían solo los primeros 50 registros
 * (no se enviaban `limite`/`desde`). Cliente HTTP real; adaptador simulado.
 */
const originalAdapter = apiClient.defaults.adapter;
const requests: InternalAxiosRequestConfig[] = [];

const order = (id: number) => ({
  orden_id: id, vehiculo_id: 12, ingreso_id: 18, estado_codigo: 2, mecanico_actual_id: 50,
  creado_por_id: 99, creado_en: '2026-11-20T10:00:00Z', actualizado_en: '2026-11-20T10:00:00Z',
  devuelto_en: null, devuelto_por_id: null,
});
const vehicle = (id: number) => ({ vehiculo_id: id, cliente_id: 7, patente: `AB${id}`, marca: 'Kia', modelo: 'Rio', anio: 2020, kilometraje: 1000 });

function serve(total: number, make: (id: number) => unknown) {
  apiClient.defaults.adapter = (config) => {
    requests.push(config);
    const { desde, limite } = config.params;
    const data = Array.from({ length: Math.max(0, Math.min(limite, total - desde)) }, (_, i) => make(desde + i + 1));
    return Promise.resolve({ data, status: 200, statusText: '', headers: {}, config });
  };
}

beforeEach(() => {
  requests.length = 0;
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('paginación de MS2 (limite/desde)', () => {
  it('recorre todas las páginas de órdenes: 230 registros en 3 solicitudes', async () => {
    serve(230, order);
    const orders = await ordersService.getOrders();
    expect(orders).toHaveLength(230);
    expect(new Set(orders.map((o) => o.id)).size).toBe(230);
    expect(requests.map((r) => r.params)).toEqual([
      { limite: 100, desde: 0 },
      { limite: 100, desde: 100 },
      { limite: 100, desde: 200 },
    ]);
  });

  it('un listado exacto de 100 pide una página más y se detiene al recibirla vacía', async () => {
    serve(100, vehicle);
    await expect(vehiclesService.getVehicles()).resolves.toHaveLength(100);
    expect(requests).toHaveLength(2);
  });

  it('un listado pequeño sigue usando una sola solicitud', async () => {
    serve(3, vehicle);
    await expect(vehiclesService.getAssignedVehicles()).resolves.toHaveLength(3);
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe('/vehiculos/asignados');
  });

  it(`informa un error en vez de truncar más allá de ${MS2_MAX_PAGES} páginas`, async () => {
    serve(Number.MAX_SAFE_INTEGER, vehicle);
    await expect(getAllMs2Pages('/vehiculos', { maxPages: MS2_MAX_PAGES })).rejects.toBeInstanceOf(ListTooLargeError);
    expect(requests).toHaveLength(MS2_MAX_PAGES);
  });

  it('un error en una página posterior se propaga (no se muestra una lista parcial)', async () => {
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      if (config.params.desde === 0) {
        return Promise.resolve({ data: Array.from({ length: 100 }, (_, i) => order(i + 1)), status: 200, statusText: '', headers: {}, config });
      }
      return Promise.reject(new AxiosError('500', 'ERR_BAD_RESPONSE', config, null, { data: { detail: 'x' }, status: 500, statusText: '', headers: {}, config }));
    };
    await expect(ordersService.getOrders()).rejects.toThrow();
  });

  it('una respuesta que no es un arreglo llega al mapper, que la rechaza', async () => {
    apiClient.defaults.adapter = (config) => Promise.resolve({ data: { items: [] }, status: 200, statusText: '', headers: {}, config });
    await expect(vehiclesService.getVehicles()).rejects.toThrow();
  });
});
