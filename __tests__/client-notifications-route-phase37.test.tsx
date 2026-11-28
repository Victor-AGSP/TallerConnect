import { Text } from 'react-native';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { act, cleanup, fireEvent, renderRouterWithProviders, resetStores, screen, waitFor } from '../test-utils';
import ClienteLayout from '@/app/(cliente)/_layout';
import ClienteScreen from '@/app/(cliente)/cliente';
import NotificationsRoute from '@/app/(cliente)/notificaciones';
import OrderRoute from '@/app/(cliente)/mis-ordenes/[id]';
import { clientNotificationTarget } from '@/components/notifications/ClientNotificationsScreen';
import { mockUserByRole } from '@/mocks/users.mock';
import { apiClient } from '@/services/api/client';
import { notificationsService } from '@/services/notifications.service';
import { advanceSession } from '@/services/api/session-identity';
import { storage } from '@/utils/storage';
import { useAuthStore } from '@/stores/authStore';
import { ENV } from '@/config/env';
import { mapContractNotification } from '@/mappers/notification.mapper';

const original = apiClient.defaults.adapter;
const routes = {
  '(auth)/login': () => <Text>Login QA</Text>,
  '(admin)/administrador': () => <Text>Inicio Admin</Text>,
  '(cliente)/_layout': ClienteLayout,
  '(cliente)/cliente': ClienteScreen,
  '(cliente)/notificaciones': NotificationsRoute,
  '(cliente)/mis-ordenes/[id]': OrderRoute,
};
const stamp = '2026-11-20T00:00:00Z';
const notice = (id: number, read = false, order = 31) => ({ notificacion_id: id, tipo: 'orden.estado_cambiado',
  orden_id: order, vehiculo_id: 12, titulo: `Aviso ${id}`, mensaje: 'Solo del destinatario QA', creado_en: stamp,
  ocurrido_en: stamp, leida: read, leida_en: read ? stamp : null, solicitud_id: null });
let data: ReturnType<typeof notice>[];
let calls: InternalAxiosRequestConfig[];
let denied: boolean;
let fail: boolean;

beforeEach(() => {
  resetStores();
  data = [notice(7)]; calls = []; denied = false; fail = false;
  jest.spyOn(storage, 'get').mockResolvedValue('fixture-cliente');
  notificationsService.useRealAdapter({ contractEnabled: true });
  apiClient.defaults.adapter = async (config) => {
    calls.push(config);
    const response = (value: unknown, status = 200, headers = {}) => {
      const result = { config, status, headers, statusText: '', data: value };
      if (status >= 400) throw new AxiosError('QA', '', config, null, result);
      return result;
    };
    if (fail) return response({ detail: 'Fallo local de bandeja' }, 500);
    if (config.method === 'patch') {
      const id = config.url?.match(/\/(\d+)\/leer$/)?.[1];
      data = data.map((n) => !id || String(n.notificacion_id) === id ? { ...n, leida: true, leida_en: stamp } : n);
      return response(undefined, 204);
    }
    if (config.url?.startsWith('/ordenes/')) {
      if (denied) return response({ detail: 'La orden no pertenece al solicitante' }, 404);
      return response({ orden_id: 31, vehiculo_id: 12, ingreso_id: 18, estado_codigo: 2, mecanico_actual_id: null,
        creado_por_id: 99, creado_en: stamp, actualizado_en: stamp });
    }
    const unread = data.filter((n) => !n.leida).length;
    const filtered = config.params.solo_no_leidas ? data.filter((n) => !n.leida) : data;
    return response(filtered.slice(config.params.offset, config.params.offset + config.params.limite), 200,
      { 'x-notificaciones-total': String(filtered.length), 'x-notificaciones-no-leidas': String(unread) });
  };
});
afterEach(() => {
  cleanup(); apiClient.defaults.adapter = original;
  notificationsService.useRealAdapter({ contractEnabled: ENV.ENABLE_NOTIFICATIONS_API });
  jest.restoreAllMocks();
});
async function open(role: 'cliente' | 'administrador' | null = 'cliente', path = '/notificaciones') {
  const user = role ? { ...mockUserByRole[role], id: role === 'cliente' ? '4' : '99' } : null;
  await renderRouterWithProviders(routes, { initialUrl: path, initialAuthState: { user, role, token: role ? 'fixture' : null,
    isAuthenticated: !!role, isLoading: false, isHydrated: true, profileStatus: 'ready' } });
}

it('monta la ruta real desde el inicio y respeta el retorno', async () => {
  await open('cliente', '/cliente');
  await fireEvent.press(screen.getByTestId('client-notifications-open'));
  await screen.findByTestId('notification-card-7');
  expect(screen.getByTestId('notifications-unread')).toHaveTextContent('No leídas: 1');
  expect(calls.every((c) => !c.params?.role)).toBe(true);
  await fireEvent.press(screen.getByTestId('screen-back'));
  await waitFor(() => expect(screen).toHavePathname('/cliente'));
});
it('recorre más de 100 avisos en MS1 y presenta páginas sin truncar', async () => {
  data = Array.from({ length: 101 }, (_, i) => notice(i + 1));
  await open();
  await screen.findByTestId('notification-card-1');
  expect(screen.getAllByTestId(/^notification-card-/)).toHaveLength(25);
  expect(calls.filter((c) => c.params.limite === 100).map((c) => c.params.offset)).toEqual([0, 100]);
  for (let i = 0; i < 4; i++) await fireEvent.press(screen.getByTestId('notifications-load-more'));
  expect(screen.getAllByTestId(/^notification-card-/)).toHaveLength(101);
  expect(screen.queryByTestId('notifications-load-more')).toBeNull();
});
it('204 individual/global recarga conteos, impide doble marcado y filtra no leídas', async () => {
  data = [notice(7), notice(8)];
  await open(); await screen.findByTestId('notification-card-7');
  await fireEvent.press(screen.getByTestId('notification-read-7'));
  await waitFor(() => expect(screen.getByTestId('notifications-unread')).toHaveTextContent('No leídas: 1'));
  await fireEvent.press(screen.getByTestId('notification-read-7'));
  expect(calls.filter((c) => c.method === 'patch')).toHaveLength(1);
  await fireEvent.press(screen.getByTestId('notifications-filter'));
  await waitFor(() => expect(screen.queryByTestId('notification-card-7')).toBeNull());
  await fireEvent.press(screen.getByTestId('notifications-read-all'));
  await screen.findByTestId('notifications-empty');
  expect(screen.getByTestId('notifications-unread')).toHaveTextContent('No leídas: 0');
  expect(calls.filter((c) => c.method === 'patch').map((c) => c.url)).toEqual(['/notificaciones/7/leer', '/notificaciones/leer-todas']);
});
it('un error se muestra y se recupera sin anunciar bandeja vacía', async () => {
  fail = true; await open(); await screen.findByTestId('notifications-error');
  expect(screen.queryByTestId('notifications-empty')).toBeNull();
  fail = false;
  await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
  await screen.findByTestId('notification-card-7');
});
it('vacío contractual conserva cero no leídas', async () => {
  data = []; await open(); await screen.findByTestId('notifications-empty');
  expect(screen.getByTestId('notifications-unread')).toHaveTextContent('No leídas: 0');
});
it('abre el recurso propio y respeta el 404 del recurso asociado', async () => {
  denied = true; await open(); await screen.findByTestId('notification-card-7');
  await fireEvent.press(screen.getByTestId('notification-open-7'));
  await screen.findByTestId('order-detail-error');
  expect(screen.queryByTestId('order-evidence-show')).toBeNull();
});
it.each(['administrador', null] as const)('la ruta rechaza la sesión %p sin consultar la bandeja', async (role) => {
  await open(role);
  await screen.findByText(role ? 'Inicio Admin' : 'Login QA');
  expect(calls).toHaveLength(0);
});
it('no muestra datos anteriores al reemplazar la sesión aunque su respuesta llegue tarde', async () => {
  let resolve!: (value: unknown) => void;
  const first = apiClient.defaults.adapter as (config: InternalAxiosRequestConfig) => Promise<unknown>;
  let pending = true;
  apiClient.defaults.adapter = async (config) => {
    if (pending && config.params.limite === 100) {
      pending = false;
      await new Promise((yes) => { resolve = yes; });
      return { config, status: 200, statusText: '', headers: { 'x-notificaciones-total': '1' }, data: [notice(99)] };
    }
    return await first(config) as never;
  };
  await open(); await screen.findByTestId('notifications-loading');
  await act(async () => {
    advanceSession();
    useAuthStore.setState({ user: { ...mockUserByRole.cliente, id: '10' }, token: 'fixture-nuevo' });
  });
  await screen.findByTestId('notification-card-7');
  await act(async () => resolve(undefined));
  expect(screen.queryByTestId('notification-card-99')).toBeNull();
});
it('no inventa destinos para solicitudes sin ruta ni reinterpreta IDs con prefijo', () => {
  const n = mapContractNotification(notice(7));
  expect(clientNotificationTarget({ ...n, orderId: null, vehicleId: null, requestId: '9' })).toBeNull();
  expect(() => clientNotificationTarget({ ...n, orderId: 'ot-00124' })).toThrow(/identificador/);
});
