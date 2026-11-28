import { apiClient } from '@/services/api/client';
import { RealNotificationAdapter } from '@/services/notifications.service';
import { advanceSession } from '@/services/api/session-identity';
const original = apiClient.defaults.adapter;
const notification = (id: number) => ({ notificacion_id: id, tipo: 'nueva_atencion.solicitada', orden_id: null,
  vehiculo_id: 12, solicitud_id: 7, titulo: 'QA', mensaje: 'Aviso de prueba', ocurrido_en: '2026-11-20T00:00:00Z',
  creado_en: '2026-11-20T00:00:00Z', leida: false, leida_en: null });
afterEach(() => { apiClient.defaults.adapter = original; jest.restoreAllMocks(); });

it('no mezcla destinatarios después de cambiar de sesión durante la primera página', async () => {
  let calls = 0;
  apiClient.defaults.adapter = async (config) => {
    calls++; advanceSession();
    return { config, status: 200, statusText: '', headers: { 'x-notificaciones-total': '101' },
      data: Array.from({ length: config.params.offset === 0 ? 100 : 1 }, (_, i) => notification(config.params.offset + i + 1)) };
  };
  await expect(new RealNotificationAdapter({ contractEnabled: true }).getNotifications()).rejects.toThrow();
  expect(calls).toBe(1);
});

it('no devuelve conteos de una sesión reemplazada', async () => {
  apiClient.defaults.adapter = async (config) => {
    advanceSession();
    return { config, status: 200, statusText: '', headers: { 'x-notificaciones-no-leidas': '9' }, data: [] };
  };
  await expect(new RealNotificationAdapter({ contractEnabled: true }).getUnreadCount()).rejects.toThrow();
});

it('un servidor rápido con páginas nuevas no evade el presupuesto temporal', async () => {
  let clock = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  apiClient.defaults.adapter = async (config) => {
    clock += 20_000;
    return { config, status: 200, statusText: '', headers: { 'x-notificaciones-total': '1000' },
      data: Array.from({ length: 100 }, (_, i) => notification(config.params.offset + i + 1)) };
  };
  await expect(new RealNotificationAdapter({ contractEnabled: true }).getNotifications()).rejects.toThrow(/presupuesto/);
});

it('la última página repetida tampoco acredita una bandeja completa', async () => {
  apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: '',
    headers: { 'x-notificaciones-total': '200' }, data: Array.from({ length: 100 }, (_, i) => notification(i+1)) });
  await expect(new RealNotificationAdapter({ contractEnabled: true }).getNotifications()).rejects.toThrow(/incompleta|repitió/);
});
