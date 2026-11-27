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

  it('crea la versión siguiente copiando la última (cuerpo vacío)', async () => {
    await expect(admin.createVersion('5')).rejects.toThrow();
    expect(last()).toMatchObject({ method: 'post', url: '/presupuestos/5/versiones', body: {} });
  });

  it('envía la versión (solo administrador)', async () => {
    await expect(admin.sendVersion?.('5', 2)).rejects.toThrow();
    expect(last()).toMatchObject({ method: 'post', url: '/presupuestos/5/versiones/2/envio' });
  });

  it('el mecánico no recibe la acción de envío', () => {
    expect(createBudgetEditActions({ canSend: false }).sendVersion).toBeUndefined();
  });
});
