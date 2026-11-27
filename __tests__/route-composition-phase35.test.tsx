import { Text } from 'react-native';
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import {
  cleanup,
  fireEvent,
  getRouteSegments,
  renderRouterWithProviders,
  resetStores,
  screen,
  waitFor,
} from '../test-utils';
import AdminLayout from '@/app/(admin)/_layout';
import AdminOrdersScreen from '@/app/(admin)/ordenes/index';
import OrdenScreen from '@/app/(admin)/ordenes/[id]';
import ClienteLayout from '@/app/(cliente)/_layout';
import MiOrdenScreen from '@/app/(cliente)/mis-ordenes/[id]';
import MecanicoLayout from '@/app/(mecanico)/_layout';
import OrdenAsignadaScreen from '@/app/(mecanico)/ordenes-asignadas/[id]';
import type { UserRole } from '@/constants/roles';
import { mockUserByRole } from '@/mocks/users.mock';
import { apiClient } from '@/services/api/client';
import { STORAGE_KEYS, storage } from '@/utils/storage';

jest.mock('expo-image-picker', () => ({
  getCameraPermissionsAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

/**
 * Bloque H (CODEX-14): composición real de las rutas.
 *
 * Layouts (RoleGuard), pantallas, servicios, cliente HTTP e interceptores
 * reales; solo se sustituye el adaptador de red con respuestas del contrato
 * MS1/MS2/MS4. Cada prueba espera la carga de la ruta y la acción final visible
 * y conectada a su servicio, de modo que retirar un panel de la ruta falla
 * aunque el componente siga pasando sus pruebas aisladas.
 */

const routes = {
  '(auth)/login': () => <Text>Iniciar sesión</Text>,
  '(admin)/_layout': AdminLayout,
  '(admin)/administrador': () => <Text>Panel administrador</Text>,
  '(admin)/ordenes/index': AdminOrdersScreen,
  '(admin)/ordenes/[id]': OrdenScreen,
  '(cliente)/_layout': ClienteLayout,
  '(cliente)/cliente': () => <Text>Portal cliente</Text>,
  '(cliente)/mis-ordenes/[id]': MiOrdenScreen,
  '(mecanico)/_layout': MecanicoLayout,
  '(mecanico)/mecanico': () => <Text>Panel mecánico</Text>,
  '(mecanico)/ordenes-asignadas/[id]': OrdenAsignadaScreen,
};

/** OrdenRespuesta (MS2). */
function orderDto(estado: number, mecanico: number | null = null) {
  return {
    orden_id: 31, vehiculo_id: 12, ingreso_id: 18, estado_codigo: estado,
    mecanico_actual_id: mecanico, creado_por_id: 99,
    creado_en: '2026-09-28T10:30:00-03:00', actualizado_en: '2026-09-28T11:00:00-03:00',
  };
}

type Reply = { status?: number; data?: unknown; headers?: Record<string, string> };
type Route = Record<string, (config: InternalAxiosRequestConfig) => Reply>;

const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
const originalAdapter = apiClient.defaults.adapter;

function serve(table: Route) {
  adapter.mockImplementation(async (config) => {
    const key = `${config.method} ${config.url}`;
    const handler = table[key];
    const reply = handler ? handler(config) : { status: 404, data: { detail: `No simulado: ${key}` } };
    const response = { status: reply.status ?? 200, statusText: '', headers: reply.headers ?? {}, data: reply.data, config } as AxiosResponse;
    if (response.status >= 400) throw new AxiosError('fallo', 'ERR_BAD_REQUEST', config, null, response);
    return response;
  });
}

const requested = (key: string) => adapter.mock.calls.some(([c]) => `${c.method} ${c.url}` === key);

async function openAs(role: UserRole, path: string) {
  const user = role === 'mecanico' ? { ...mockUserByRole.mecanico, id: '50' } : mockUserByRole[role];
  await renderRouterWithProviders(routes, {
    initialUrl: path,
    initialAuthState: {
      user, token: 'token-de-prueba', role, isAuthenticated: true, isLoading: false, isHydrated: true,
      profileStatus: role === 'cliente' ? 'ready' : 'not_required',
    },
  });
}

beforeEach(() => {
  jest.resetAllMocks();
  resetStores();
  apiClient.defaults.adapter = adapter;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.spyOn(storage, 'get').mockImplementation(async (key: string) => (key === STORAGE_KEYS.AUTH_TOKEN ? 'token-de-prueba' : null));
});

afterEach(() => {
  jest.restoreAllMocks();
  cleanup();
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('rutas: el panel de ciclo de vida y las evidencias están conectados', () => {
  it('administrador: /ordenes/31 carga, muestra la asignación y consulta los mecánicos de MS1', async () => {
    serve({
      'get /ordenes/31': () => ({ data: orderDto(2) }),
      'get /auth/usuarios': () => ({
        headers: { 'x-total-count': '1' },
        data: [{ id: 50, full_name: 'Ana Mecánica', email: 'ana@example.invalid', is_active: true, roles: ['mecanico'] }],
      }),
    });

    await openAs('administrador', '/(admin)/ordenes/31');

    await waitFor(() => expect(screen.getByTestId('order-lifecycle-assign')).toBeTruthy());
    expect(getRouteSegments()[0]).toBe('(admin)');
    expect(screen.getByTestId('order-evidence-show')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('order-lifecycle-assign'));
    await waitFor(() => expect(screen.getByTestId('order-lifecycle-mechanic-50')).toBeTruthy());
    expect(requested('get /auth/usuarios')).toBe(true);
  });

  it('mecánico asignado: /ordenes-asignadas/31 en reparación ofrece «lista para entrega» y la captura de evidencias', async () => {
    serve({ 'get /ordenes/31': () => ({ data: orderDto(5, 50) }) });

    await openAs('mecanico', '/ordenes-asignadas/31');

    await waitFor(() => expect(screen.getByTestId('order-lifecycle-mark-ready')).toBeTruthy());
    expect(screen.getByTestId('evidence-capture-panel')).toBeTruthy();
    expect(screen.getByTestId('order-evidence-show')).toBeTruthy();
    expect(screen.queryByTestId('order-lifecycle-assign')).toBeNull();
  });

  it('cliente: /mis-ordenes/31 recibida permite solicitar la cancelación sin herramientas del personal', async () => {
    serve({ 'get /ordenes/31': () => ({ data: orderDto(1) }) });

    await openAs('cliente', '/mis-ordenes/31');

    await waitFor(() => expect(screen.getByTestId('order-lifecycle-request-cancel')).toBeTruthy());
    expect(screen.getByTestId('order-evidence-show')).toBeTruthy();
    expect(screen.queryByTestId('order-lifecycle-assign')).toBeNull();
    expect(screen.queryByTestId('evidence-capture-panel')).toBeNull();
  });
});

describe('rutas: listado administrativo de órdenes', () => {
  it('/ordenes carga la página de órdenes y la sección de cancelaciones pendientes', async () => {
    serve({
      'get /ordenes': (config) => {
        expect(config.params).toEqual({ limite: 100, desde: 0 });
        return { headers: { 'x-total-count': '1' }, data: [orderDto(2)] };
      },
      'get /vehiculos': () => ({ headers: { 'x-total-count': '0' }, data: [] }),
      'get /ordenes/cancelaciones/pendientes': () => ({
        headers: { 'x-total-count': '1' },
        data: [{
          solicitud_id: 7, orden_id: 31, cliente_usuario_id: 4, estado_al_solicitar: 2,
          motivo: 'Cambio de planes', estado: 'pendiente', solicitada_en: '2026-11-20T10:00:00-03:00',
        }],
      }),
    });

    await openAs('administrador', '/(admin)/ordenes');

    await waitFor(() => expect(screen.getByTestId('admin-order-31')).toBeTruthy());
    await waitFor(() => expect(screen.getByTestId('pending-cancellations')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('pending-cancellations-load'));
    await waitFor(() => expect(screen.getByTestId('pending-cancellation-7')).toBeTruthy());
    expect(requested('get /ordenes/cancelaciones/pendientes')).toBe(true);
  });
});
