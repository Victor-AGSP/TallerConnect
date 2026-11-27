import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { apiClient } from '@/services/api/client';
import { orderLifecycleService as service } from '@/services/order-lifecycle.service';

/**
 * Ciclo de vida de la orden (MS2/MS3, gateway 3.1.0) con el cliente HTTP real
 * e interceptores; solo se sustituye el adaptador de red de Axios.
 */
const originalAdapter = apiClient.defaults.adapter;
type Handler = (config: InternalAxiosRequestConfig) => Promise<unknown>;
let handler: Handler;
const requests: InternalAxiosRequestConfig[] = [];

const ok = (config: InternalAxiosRequestConfig, data: unknown, status = 200) =>
  Promise.resolve({ data, status, statusText: '', headers: {}, config });
const fail = (config: InternalAxiosRequestConfig, status: number, detail: string) =>
  Promise.reject(
    new AxiosError(detail, String(status), config, null, { data: { detail }, status, statusText: '', headers: {}, config }),
  );

beforeEach(() => {
  requests.length = 0;
  apiClient.defaults.adapter = (config) => {
    requests.push(config);
    return handler(config) as never;
  };
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

const ORDER = {
  orden_id: 31, vehiculo_id: 12, ingreso_id: 18, estado_codigo: 2, mecanico_actual_id: 50,
  creado_por_id: 99, creado_en: '2026-11-20T10:00:00Z', actualizado_en: '2026-11-20T11:00:00Z',
  devuelto_en: null, devuelto_por_id: null,
};
const body = (i = 0) => (typeof requests[i].data === 'string' ? JSON.parse(requests[i].data) : requests[i].data);

describe('operaciones del ciclo de vida', () => {
  it('crea la orden con vehiculo_id numérico', async () => {
    handler = (config) => ok(config, { ...ORDER, estado_codigo: 1, mecanico_actual_id: null }, 201);
    const order = await service.createOrder('12');
    expect([requests[0].method, requests[0].url, body()]).toEqual(['post', '/ordenes', { vehiculo_id: 12 }]);
    expect(order.status).toBe('recibido');
  });

  it('informa el 409 de orden activa existente sin reintentar', async () => {
    handler = (config) => fail(config, 409, 'El vehículo ya tiene la orden activa 31.');
    await expect(service.createOrder('12')).rejects.toThrow();
    expect(requests).toHaveLength(1);
  });

  it('asigna el mecánico con observación opcional', async () => {
    handler = (config) => ok(config, ORDER);
    await service.assignMechanic('31', '50', '  Diagnóstico  ');
    expect([requests[0].method, requests[0].url, body()]).toEqual(['put', '/ordenes/31/mecanico', { mecanico_id: 50, observacion: 'Diagnóstico' }]);
  });

  it('el mecánico marca la orden como lista: PATCH estado_destino 6', async () => {
    handler = (config) => ok(config, { ...ORDER, estado_codigo: 6 });
    const order = await service.markReady('31', '');
    expect([requests[0].method, requests[0].url, body()]).toEqual(['patch', '/ordenes/31/estado', { estado_destino: 6 }]);
    expect(order.status).toBe('listo_para_entrega');
  });

  it('propaga el 403 cuando no es el mecánico asignado', async () => {
    handler = (config) => fail(config, 403, 'Solo el mecánico asignado');
    await expect(service.markReady('31')).rejects.toThrow();
  });

  it('registra entrega y devolución con los cuerpos del contrato', async () => {
    handler = (config) => ok(config, {});
    await service.registerDelivery('31', 'Retira el titular');
    await service.registerDelivery('31');
    await service.registerReturn('31');
    expect(requests.map((r, i) => [r.method, r.url, body(i)])).toEqual([
      ['post', '/ordenes/31/entrega', { observacion: 'Retira el titular' }],
      ['post', '/ordenes/31/entrega', {}],
      ['post', '/ordenes/31/devolucion', {}],
    ]);
  });

  it('el cliente solicita la cancelación con motivo y se valida antes de enviar', async () => {
    handler = (config) =>
      ok(config, { solicitud_id: 3, orden_id: 31, cliente_usuario_id: 7, estado_al_solicitar: 2, motivo: 'Cambio de planes', estado: 'pendiente', solicitada_en: '2026-11-26T10:00:00Z' }, 201);
    await expect(service.requestCancellation('31', '   ')).rejects.toThrow('Indica el motivo');
    expect(requests).toHaveLength(0);

    const request = await service.requestCancellation('31', ' Cambio de planes ');
    expect(body()).toEqual({ motivo: 'Cambio de planes' });
    expect(request).toMatchObject({ id: '3', orderId: '31', state: 'pendiente', statusWhenRequested: 'esperando_diagnostico' });
  });

  it('lista y confirma cancelaciones pendientes', async () => {
    handler = (config) => (config.method === 'get' ? ok(config, []) : ok(config, { ...ORDER, estado_codigo: 8 }));
    await expect(service.getPendingCancellations()).resolves.toEqual([]);
    await service.confirmCancellation('31');
    expect(requests[0]).toMatchObject({ method: 'get', url: '/ordenes/cancelaciones/pendientes', params: { limite: 100, desde: 0 } });
    expect(requests[1]).toMatchObject({ method: 'post', url: '/ordenes/31/cancelacion/confirmacion' });
  });

  it('verifica y confirma la disponibilidad por orden; un 503 sin hecho es incierto', async () => {
    handler = (config) =>
      config.method === 'get'
        ? ok(config, { orden_id: 31, disponible: true, repuestos: [] })
        : fail(config, 503, 'aplicación pendiente');
    await expect(service.getOrderAvailability('31')).resolves.toMatchObject({ allAvailable: true });
    await expect(service.confirmAvailability('31')).rejects.toMatchObject({ outcome: 'uncertain' });
    expect(requests[1]).toMatchObject({ method: 'post', url: '/inventario/ordenes/31/disponibilidad' });
  });

  it('lista solo mecánicos activos y pagina /auth/usuarios', async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, email: `u${i}@t.cl`, full_name: `U${i}`, roles: i === 0 ? ['mecanico'] : ['cliente'], is_active: true }));
    const page2 = [
      { id: 200, email: 'm@t.cl', full_name: 'Mecánico 2', roles: ['mecanico', 'cliente'], is_active: true },
      { id: 201, email: 'x@t.cl', full_name: 'Inactivo', roles: ['mecanico'], is_active: false },
    ];
    handler = (config) => ok(config, config.params.desde === 0 ? page1 : page2);

    const mechanics = await service.listMechanics();

    expect(mechanics.map((m) => m.id)).toEqual(['1', '200']);
    expect(requests.map((r) => r.params)).toEqual([{ limite: 100, desde: 0 }, { limite: 100, desde: 100 }]);
  });

  it('mapea el historial de estados', async () => {
    handler = (config) =>
      ok(config, [{ historial_id: 1, orden_id: 31, estado_anterior: null, estado_nuevo: 1, actor_usuario_id: 99, origen: 'usuario', fecha_hora: '2026-11-20T10:00:00Z', observacion: null }]);
    await expect(service.getHistory('31')).resolves.toEqual([
      { id: '1', from: null, to: 'recibido', actorId: '99', origin: 'usuario', at: '2026-11-20T10:00:00Z', observation: null },
    ]);
    expect(requests[0].url).toBe('/ordenes/31/historial');
  });

  it.each([400, 404, 500])('las escrituras informan el HTTP %i del backend', async (status) => {
    handler = (config) => fail(config, status, `error ${status}`);
    await expect(service.registerDelivery('31')).rejects.toThrow();
    expect(requests).toHaveLength(1);
  });

  it('informa los errores de red', async () => {
    handler = (config) => Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config));
    await expect(service.registerReturn('31')).rejects.toThrow();
  });

  it('rechaza identificadores no válidos sin llamar al backend', async () => {
    await expect(service.registerDelivery('OT-1')).rejects.toThrow('no es válido');
    expect(() => service.assignMechanic('31', 'abc')).toThrow();
    expect(requests).toHaveLength(0);
  });
});
