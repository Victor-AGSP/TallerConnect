import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { createBudgetEditActions } from '@/components/budgets/budget-edit-actions';
import { apiClient } from '@/services/api/client';

/**
 * Las acciones de gestión de presupuesto usan las rutas, métodos y cuerpos
 * del contrato MS3 (gateway /api). Cliente HTTP real con interceptores; el
 * adaptador de red responde 422 para inspeccionar solo la solicitud.
 */
const originalAdapter = apiClient.defaults.adapter;
const requests: InternalAxiosRequestConfig[] = [];

beforeEach(() => {
  requests.length = 0;
  apiClient.defaults.adapter = (config) => {
    requests.push(config);
    const response = { data: { detail: 'rechazado en prueba' }, status: 422, statusText: '', headers: {}, config };
    return Promise.reject(new AxiosError('422', 'ERR_BAD_REQUEST', config, null, response));
  };
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

const ITEMS = [
  { tipo: 'repuesto' as const, descripcion: 'Filtro', cantidad: '2', precio_unitario: '8000', repuesto_id: 3 },
];

const last = () => {
  const config = requests[requests.length - 1];
  return {
    method: config.method,
    url: config.url,
    params: config.params,
    body: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
  };
};

describe('acciones de gestión del presupuesto (MS3)', () => {
  const admin = createBudgetEditActions({ canSend: true });

  it('busca repuestos con q y un límite de 20', async () => {
    await expect(admin.searchParts('freno')).rejects.toThrow();
    expect(last()).toMatchObject({ method: 'get', url: '/repuestos', params: { q: 'freno', limite: 20 } });
  });

  it('crea el presupuesto con orden_id numérico e ítems', async () => {
    await expect(admin.createBudget('31', ITEMS)).rejects.toThrow();
    expect(last()).toEqual({ method: 'post', url: '/presupuestos', params: undefined, body: { orden_id: 31, items: ITEMS } });
  });

  it('reemplaza los ítems de la versión en borrador', async () => {
    await expect(admin.replaceItems('5', 2, ITEMS)).rejects.toThrow();
    expect(last()).toMatchObject({ method: 'put', url: '/presupuestos/5/versiones/2/items', body: { items: ITEMS } });
  });

  it('no crea una versión si falla la consulta previa', async () => {
    await expect(admin.createVersion('5')).rejects.toThrow();
    expect(last()).toMatchObject({ method: 'get', url: '/presupuestos/5' });
  });

  it('envía la versión (solo administrador)', async () => {
    await expect(admin.sendVersion?.('5', 2)).rejects.toThrow();
    expect(last()).toMatchObject({ method: 'post', url: '/presupuestos/5/versiones/2/envio' });
  });

  it('distingue el 503 de coordinación (envío guardado) del 503 de la Gateway', async () => {
    const respond = (data: unknown) => {
      apiClient.defaults.adapter = (config) => {
        requests.push(config);
        const response = { data, status: 503, statusText: '', headers: {}, config };
        return Promise.reject(new AxiosError('503', 'ERR_BAD_RESPONSE', config, null, response));
      };
    };
    respond({ detail: 'Coordinación pendiente', presupuesto_id: 5, orden_id: 31, envio_confirmado: true, aplicacion_confirmada: false, reintento: '/api/presupuestos/5/envio-inicial/aplicacion' });
    await expect(admin.sendVersion?.('5', 2)).rejects.toMatchObject({ name: 'SendApplicationPendingError' });
    await expect(admin.retrySendApplication?.('5')).rejects.toMatchObject({ name: 'SendApplicationPendingError' });
    expect(last()).toMatchObject({ method: 'post', url: '/presupuestos/5/envio-inicial/aplicacion' });

    respond({ detail: 'Saturada', error: { codigo: 'GATEWAY_SATURADA' } });
    await expect(admin.retrySendApplication?.('5')).rejects.not.toMatchObject({ name: 'SendApplicationPendingError' });
  });

  it('el mecánico no recibe la acción de envío', () => {
    expect(createBudgetEditActions({ canSend: false }).sendVersion).toBeUndefined();
  });
});
