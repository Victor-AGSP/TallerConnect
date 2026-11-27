import { apiClient } from '@/services/api/client';
import { CanceledError } from 'axios';
import { getAllMs2Pages, ListTooLargeError, readArrayPage } from '@/services/api/pagination';
import { orderLifecycleService } from '@/services/order-lifecycle.service';
import { RealOrderAdapter } from '@/services/orders.service';
import { RealVehicleAdapter } from '@/services/vehicles.service';
const adapter = apiClient.defaults.adapter;
afterEach(() => { apiClient.defaults.adapter = adapter; });

it.each([0,1,50,51,100,101,2000,2001,4999,5000,5001])('recorre %i registros con total, sin frontera ficticia', async (total) => {
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: '', config, headers: { 'x-total-count': String(total) },
    data: Array.from({ length: Math.max(0, Math.min(config.params.limite,total-config.params.desde)) }, (_, i) => ({ id: config.params.desde+i+1 })),
  });
  await expect(getAllMs2Pages('/ordenes')).resolves.toHaveLength(total);
});
it('rechaza una página intermedia incompatible', async () => {
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: '', config, headers: {},
    data: config.params.desde === 0 ? Array.from({ length: 100 }, (_, i) => ({ id: i+1 })) : { items: [] },
  });
  await expect(getAllMs2Pages('/ordenes')).rejects.toThrow();
});
it('deduplica IDs sin usar el número de únicos como offset', async () => {
  const offsets: number[] = [];
  apiClient.defaults.adapter = async (config) => {
    offsets.push(config.params.desde);
    return { status: 200, statusText: '', config, headers: {}, data: config.params.desde === 0
      ? Array.from({ length: 100 }, (_, i) => ({ id: i+1 })) : [{ id: 100 },{ id: 101 }] };
  };
  const all = await getAllMs2Pages<{ id: number }>('/ordenes');
  expect(all).toHaveLength(101);
  expect(offsets).toEqual([0,100]);
});
it('alcanza al mecánico posterior al usuario 2000', async () => {
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: '', config, headers: { 'x-total-count': '2001' }, data:
    Array.from({ length: Math.min(100,2001-config.params.desde) },(_,i) => ({ id: config.params.desde+i+1, full_name: 'QA', email: 'qa@example.invalid', is_active: true, roles: config.params.desde+i+1===2001 ? ['mecanico'] : ['cliente'] })),
  });
  await expect(orderLifecycleService.listMechanics()).resolves.toMatchObject([{ id: '2001' }]);
});
it('alcanza la cancelación 101', async () => {
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: '', config, headers: { 'x-total-count': '101' }, data:
    Array.from({ length: Math.min(100,101-config.params.desde) },(_,i) => ({ solicitud_id: config.params.desde+i+1,orden_id: config.params.desde+i+1,cliente_usuario_id: 1,estado_al_solicitar: 1,motivo: 'QA',estado: 'pendiente',solicitada_en: '2026-11-20T00:00:00Z' })),
  });
  await expect(orderLifecycleService.getPendingCancellations()).resolves.toHaveLength(101);
});
it('una consulta bajo demanda de 5001 filas solo pide la página visible', async () => {
  let calls = 0;
  apiClient.defaults.adapter = async (config) => { calls++; return { status: 200, statusText: '', config, headers: { 'x-total-count': '5001' }, data: Array.from({ length: 100 },(_,i) => ({ id: i+1 })) }; };
  await expect(readArrayPage('/ordenes')).resolves.toMatchObject({ total: 5001, nextOffset: 100, hasMore: true });
  expect(calls).toBe(1);
});
it('la cancelación detiene el barrido antes de la siguiente página', async () => {
  const controller = new AbortController(); let calls = 0;
  apiClient.defaults.adapter = async (config) => { calls++; controller.abort(); return { status: 200,statusText: '',config,headers: {},data: Array.from({ length: 100 },(_,i) => ({ id: i+1 })) }; };
  await expect(getAllMs2Pages('/ordenes',{ signal: controller.signal })).rejects.toThrow();
  expect(calls).toBe(1);
});
it('un total que cambia no se presenta como un snapshot completo', async () => {
  apiClient.defaults.adapter = async (config) => ({ status: 200,statusText: '',config,headers: { 'x-total-count': config.params.desde===0 ? '101' : '102' },data: Array.from({ length: config.params.desde===0 ? 100 : 2 },(_,i) => ({ id: config.params.desde+i+1 })) });
  await expect(getAllMs2Pages('/ordenes')).rejects.toThrow(/total cambió/);
});
it('una página corta con total pendiente no se toma como fin del listado', async () => {
  const offsets: number[] = [];
  apiClient.defaults.adapter = async (config) => {
    offsets.push(config.params.desde);
    // El servidor recortó la primera página (60 de 100) pero anuncia 120.
    const length = 60;
    return { status: 200, statusText: '', config, headers: { 'x-total-count': '120' }, data: Array.from({ length }, (_, i) => ({ id: config.params.desde+i+1 })) };
  };
  await expect(getAllMs2Pages('/ordenes')).resolves.toHaveLength(120);
  expect(offsets).toEqual([0, 60]);
});
it('la paginación del servidor no se combina con filtros locales', async () => {
  let calls = 0;
  apiClient.defaults.adapter = async (config) => { calls++; return { status: 200, statusText: '', config, headers: {}, data: [] }; };
  await expect(new RealVehicleAdapter().getVehicles({ skip: 0, limit: 100, patente: 'AB' })).rejects.toThrow(/filtros locales/);
  await expect(new RealOrderAdapter().getOrders({ skip: 0, limit: 100, vehicleId: '1' })).rejects.toThrow(/filtros locales/);
  expect(calls).toBe(0);
});
it('un presupuesto agotado se informa en vez de parecer una cancelación', async () => {
  apiClient.defaults.adapter = (config) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve({ status: 200, statusText: '', config, headers: {}, data: Array.from({ length: 100 }, (_, i) => ({ id: config.params.desde+i+1 })) }), 20);
    config.signal?.addEventListener?.('abort', () => { clearTimeout(timer); reject(new CanceledError()); });
  });
  await expect(getAllMs2Pages('/ordenes', { budgetMs: 50 })).rejects.toBeInstanceOf(ListTooLargeError);
});
