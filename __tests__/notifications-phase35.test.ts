import type { InternalAxiosRequestConfig } from 'axios';

import { ROLES } from '@/constants/roles';
import { apiClient } from '@/services/api/client';
import { NotificationsService, RealNotificationAdapter } from '@/services/notifications.service';

/**
 * Bloque E (AUD-04/AUD-14): GET/PATCH /notificaciones según MS1
 * (routers/notificaciones.py, schemas/notificacion.py · NotificacionRespuesta).
 */

const originalAdapter = apiClient.defaults.adapter;
afterEach(() => { apiClient.defaults.adapter = originalAdapter; });

/** NotificacionRespuesta acreditada en MS1. */
function aviso(id: number, extra: Record<string, unknown> = {}) {
  return {
    notificacion_id: id,
    tipo: 'orden.estado_cambiado',
    orden_id: 31,
    vehiculo_id: 12,
    titulo: `Aviso ${id}`,
    mensaje: 'La orden cambió de estado.',
    ocurrido_en: '2026-11-20T10:00:00-03:00',
    creado_en: '2026-11-20T10:00:01-03:00',
    leida: false,
    leida_en: null,
    ...extra,
  };
}

type Reply = { status?: number; data?: unknown; headers?: Record<string, string> };
function serve(handler: (config: InternalAxiosRequestConfig) => Reply) {
  const calls: InternalAxiosRequestConfig[] = [];
  apiClient.defaults.adapter = async (config) => {
    calls.push(config);
    const reply = handler(config);
    return { status: reply.status ?? 200, statusText: '', config, headers: reply.headers ?? {}, data: reply.data };
  };
  return calls;
}

const service = () => new NotificationsService(new RealNotificationAdapter({ contractEnabled: true }));

it('consulta con limite/offset sin rol y recorre todas las páginas según X-Notificaciones-Total', async () => {
  const total = 101;
  const calls = serve((config) => ({
    headers: { 'x-notificaciones-total': String(total), 'x-notificaciones-no-leidas': '5' },
    data: Array.from({ length: Math.max(0, Math.min(config.params.limite, total - config.params.offset)) },
      (_, i) => aviso(config.params.offset + i + 1)),
  }));

  const list = await service().getNotifications({ role: ROLES.ADMINISTRADOR });

  expect(list).toHaveLength(101);
  expect(calls.map((c) => c.params)).toEqual([{ limite: 100, offset: 0 }, { limite: 100, offset: 100 }]);
});

it('avanza por filas recibidas y deduplica avisos repetidos por un aviso nuevo', async () => {
  const calls = serve((config) => ({
    headers: { 'x-notificaciones-total': '102' },
    // Un aviso nuevo desplazó la lista (orden creado_en desc): se repite el 100.
    data: config.params.offset === 0
      ? Array.from({ length: 100 }, (_, i) => aviso(i + 1))
      : [aviso(100), aviso(101)],
  }));

  const list = await service().getNotifications();

  expect(list.map((n) => n.id)).toHaveLength(101);
  expect(new Set(list.map((n) => n.id)).size).toBe(101);
  expect(calls.map((c) => c.params.offset)).toEqual([0, 100]);
});

it('solo_no_leidas viaja al backend en vez de filtrarse localmente', async () => {
  const calls = serve(() => ({ headers: { 'x-notificaciones-total': '1' }, data: [aviso(9)] }));
  await service().getNotifications({ unreadOnly: true });
  expect(calls[0].params).toEqual({ limite: 100, offset: 0, solo_no_leidas: true });
});

it('el conteo de no leídos usa X-Notificaciones-No-Leidas', async () => {
  const calls = serve(() => ({
    headers: { 'x-notificaciones-total': '250', 'x-notificaciones-no-leidas': '137' },
    data: [aviso(1)],
  }));
  await expect(service().getUnreadCount()).resolves.toBe(137);
  expect(calls).toHaveLength(1);
});

it('mapea tipo, solicitud_id y nulabilidad sin inventar prioridad, categoría o destino', async () => {
  serve(() => ({
    headers: { 'x-notificaciones-total': '1' },
    data: [aviso(7, {
      tipo: 'nueva_atencion.solicitada', orden_id: null, vehiculo_id: 12, solicitud_id: 44,
      leida: true, leida_en: '2026-11-21T09:00:00-03:00',
      // Campos ajenos al contrato: no se aceptan como datos del backend.
      prioridad: 'critica', rol_destino: 'mecanico', categoria: 'presupuesto',
    })],
  }));

  const [item] = await service().getNotifications();

  expect(item).toMatchObject({
    id: '7', type: 'nueva_atencion.solicitada', requestId: '44', orderId: null, vehicleId: '12',
    budgetId: null, partId: null, read: true, readAt: '2026-11-21T09:00:00-03:00',
    occurredAt: '2026-11-20T10:00:00-03:00', createdAt: '2026-11-20T10:00:01-03:00',
    category: 'system', priority: 'normal', targetRole: 'all',
  });
});

it('el tipo orden.estado_cambiado se presenta como cambio de estado de orden', async () => {
  serve(() => ({ headers: { 'x-notificaciones-total': '1' }, data: [aviso(3)] }));
  const [item] = await service().getNotifications();
  expect(item.category).toBe('order_status');
});

it.each([
  ['un cuerpo que no es arreglo', { avisos: [] }],
  ['un aviso sin tipo', [{ ...aviso(1), tipo: undefined }]],
  ['un identificador textual', [aviso(1, { notificacion_id: '1' })]],
  ['un identificador fuera del rango seguro', [aviso(1, { notificacion_id: 2 ** 53 })]],
  ['leida ausente', [{ ...aviso(1), leida: undefined }]],
])('rechaza %s en vez de mostrar una bandeja vacía o incompleta', async (_name, data) => {
  serve(() => ({ headers: { 'x-notificaciones-total': '1' }, data }));
  await expect(service().getNotifications()).rejects.toBeTruthy();
});

it('rechaza un total de notificaciones no numérico', async () => {
  serve(() => ({ headers: { 'x-notificaciones-total': 'muchos' }, data: [aviso(1)] }));
  await expect(service().getNotifications()).rejects.toBeTruthy();
});

it('PATCH /leer acepta 204 sin cuerpo y no intenta mapear una notificación', async () => {
  const calls = serve(() => ({ status: 204, data: '' }));
  await expect(service().markAsRead(101)).resolves.toBeUndefined();
  expect(calls[0]).toMatchObject({ method: 'patch', url: '/notificaciones/101/leer' });
});

it('PATCH /leer-todas acepta 204 sin cuerpo y no inventa un contador', async () => {
  const calls = serve(() => ({ status: 204, data: '' }));
  await expect(service().markAllAsRead()).resolves.toBeUndefined();
  expect(calls[0]).toMatchObject({ method: 'patch', url: '/notificaciones/leer-todas' });
});

it('no construye PATCH con un identificador inválido', async () => {
  const calls = serve(() => ({ status: 204, data: '' }));
  await expect(service().markAsRead('1e3')).rejects.toBeTruthy();
  await expect(service().markAsRead(0)).rejects.toBeTruthy();
  expect(calls).toHaveLength(0);
});
