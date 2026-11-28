import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { router as appRouter } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { Stack } from 'expo-router';

import {
  act,
  cleanup,
  fireEvent,
  getRouteSegments,
  renderRouterWithProviders,
  resetStores,
  screen,
  waitFor,
} from '../test-utils';
import { BackButton } from '@/components/layout/BackButton';
import type { UserRole } from '@/constants/roles';
import { loginResponsePayloads, userResponsePayloads } from '@/mocks/payloads/auth.payload';
import { orderResponsePayloads } from '@/mocks/payloads/order.payload';
import { vehicleResponsePayloads } from '@/mocks/payloads/vehicle.payload';
import { mockUserByRole } from '@/mocks/users.mock';
import { apiClient } from '@/services/api/client';
import { useAuthStore } from '@/stores/authStore';

/**
 * Patrón único «‹ Atrás» (fase 5.3) sobre el árbol real `src/app`.
 *
 * Antes de la corrección el detalle de orden (`/ordenes/[id]` de Cliente y
 * Mecánico) y el detalle de vehículo de los tres roles ocultaban el botón
 * superior y ofrecían «Volver» al final de la página; el presupuesto del
 * Cliente repetía «Volver al inicio» abajo. Estas pruebas fallan con ese
 * código y pasan con el botón superior único, fuera del contenido desplazable.
 * Solo se sustituye el adaptador HTTP; servicios, mappers y rutas son reales.
 * Expo Router se ejecuta en memoria: no es una ejecución en Android.
 */

const VEHICLE = vehicleResponsePayloads.completo;
const ORDER = { ...orderResponsePayloads.en_reparacion, vehiculo_id: VEHICLE.vehiculo_id };
const ORDER_ID = ORDER.orden_id;

const originalAdapter = apiClient.defaults.adapter;

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown, headers: Record<string, string> = {}) {
  const response = { data, status, statusText: String(status), headers, config };
  if (status >= 400) {
    return Promise.reject(Object.assign(new Error(`HTTP ${status}`), { isAxiosError: true, config, response }));
  }
  return Promise.resolve(response);
}

/** Backend en memoria: orden y vehículo de prueba; lo demás, listas vacías o 404. */
function backend(overrides: Record<string, number> = {}): AxiosAdapter {
  return (config) => {
    const url = (config.url ?? '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/api/, '');
    const method = (config.method ?? 'get').toLowerCase();
    if (overrides[url]) return respond(config, overrides[url], { detail: 'error de prueba' });
    if (method === 'post' && url === '/clientes/perfil') return respond(config, 200, { cliente_id: 1, usuario_id: Number(useAuthStore.getState().user?.id), telefono: null });
    if (method === 'post' && url === '/auth/login') return respond(config, 200, loginResponsePayloads.cliente);
    if (url === '/auth/me') return respond(config, 200, userResponsePayloads.cliente);
    if (url === `/vehiculos/${VEHICLE.vehiculo_id}`) return respond(config, 200, VEHICLE);
    if (url === '/vehiculos' || url === '/vehiculos/asignados') return respond(config, 200, [VEHICLE], { 'x-total-count': '1' });
    if (url === `/ordenes/${ORDER_ID}`) return respond(config, 200, ORDER);
    if (url === '/ordenes') return respond(config, 200, [ORDER], { 'x-total-count': '1' });
    if (/^\/ordenes\/\d+\/(bitacora|historial)$/.test(url)) return respond(config, 200, []);
    if (url === '/evidencias') return respond(config, 200, [], { 'x-total-count': '0' });
    if (url === '/presupuestos') return respond(config, 200, { total: 0, desde: 0, limite: 50, presupuestos: [] });
    return respond(config, 404, { detail: 'No encontrado' });
  };
}

function sessionForRole(role: UserRole) {
  return {
    // Id numérico como en MS1: el perfil del Cliente se valida contra él.
    user: { ...mockUserByRole[role], id: '41' },
    token: 'token-de-prueba',
    role,
    isAuthenticated: true,
    isLoading: false,
    isHydrated: true,
    hydrateSession: async () => {},
    restoreSession: async () => {},
  };
}

async function open(role: UserRole, url: string) {
  const view = renderRouterWithProviders('./src/app', { initialUrl: url, initialAuthState: sessionForRole(role) });
  await view;
}

/** Botones de retorno que el patrón unificado ya no admite al pie de la página. */
const REDUNDANT_BACK = /^(‹ )?Volver( a vehículos| al inicio)?$/;

function expectSingleTopBack() {
  const back = screen.getAllByTestId('screen-back');
  expect(back).toHaveLength(1);
  expect(back[0]).toHaveTextContent('‹ Atrás');
  expect(back[0].props.accessibilityRole).toBe('button');
  expect(back[0].props.accessibilityLabel).toBe('Atrás');
  expect(screen.queryAllByRole('button', { name: REDUNDANT_BACK })).toHaveLength(0);
  expect(screen.queryByText(REDUNDANT_BACK)).toBeNull();
  // Posición: es el primer control de la pantalla (nada por encima, ni pestañas).
  expect(screen.getAllByRole('button')[0].props.testID).toBe('screen-back');
}

/** El control no debe estar dentro de ningún ScrollView: se ve sin desplazar. */
function isInsideScrollView(node: { type: unknown; parent: unknown } | null): boolean {
  for (let current = node; current; current = current.parent as typeof node) {
    if (current.type === 'RCTScrollView' || current.type === ScrollView) return true;
  }
  return false;
}

beforeEach(() => {
  resetStores();
  apiClient.defaults.adapter = backend();
});

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = originalAdapter;
});

const ROLE_GROUP: Record<UserRole, string> = {
  administrador: '(admin)',
  mecanico: '(mecanico)',
  cliente: '(cliente)',
};

describe('pantallas secundarias: un único «‹ Atrás» superior, sin «Volver» al pie', () => {
  it.each<[UserRole, string, string]>([
    // Detalles que antes solo tenían «Volver» inferior.
    ['cliente', `/ordenes/${ORDER_ID}`, 'order-detail'],
    ['mecanico', `/ordenes/${ORDER_ID}`, 'order-detail'],
    ['cliente', `/vehiculos/${VEHICLE.vehiculo_id}`, 'vehicle-detail'],
    ['mecanico', `/vehiculos/${VEHICLE.vehiculo_id}`, 'vehicle-detail'],
    ['administrador', `/vehiculos/${VEHICLE.vehiculo_id}`, 'vehicle-detail'],
    // Resto de pantallas internas (ya tenían el botón superior).
    ['cliente', `/mis-ordenes/${ORDER_ID}`, 'order-evidence-list'],
    ['mecanico', `/ordenes-asignadas/${ORDER_ID}`, 'order-evidence-list'],
    ['administrador', `/ordenes/${ORDER_ID}`, 'order-evidence-list'],
  ])('%s en %s (contenido cargado)', async (role, url, loadedTestId) => {
    await open(role, url);
    await waitFor(() => expect(screen.getByTestId(loadedTestId)).toBeTruthy());

    expectSingleTopBack();
    expect(isInsideScrollView(screen.getByTestId('screen-back'))).toBe(false);
  });

  it.each<[UserRole, string]>([
    ['cliente', '/mis-vehiculos'],
    ['cliente', '/vehiculos'],
    ['cliente', '/presupuesto'],
    ['cliente', `/mis-ordenes/${ORDER_ID}/presupuesto`],
    ['cliente', '/notificaciones'],
    ['mecanico', '/vehiculos-asignados'],
    ['mecanico', '/vehiculos'],
    ['mecanico', '/ordenes'],
    ['mecanico', `/ordenes/${ORDER_ID}/presupuesto`],
    ['mecanico', '/inventario'],
    ['administrador', '/vehiculos'],
    ['administrador', '/ordenes'],
    ['administrador', `/ordenes/${ORDER_ID}/presupuesto`],
    ['administrador', '/inventario'],
    ['administrador', '/repuestos'],
    ['administrador', '/repuestos/4'],
    ['administrador', '/proveedores'],
    ['administrador', '/proveedores/4'],
  ])('%s en %s', async (role, url) => {
    await open(role, url);
    await waitFor(() => expect(screen.queryByText(/^Cargando/)).toBeNull());

    expect(getRouteSegments()[0]).toBe(ROLE_GROUP[role]);
    expectSingleTopBack();
    expect(isInsideScrollView(screen.getByTestId('screen-back'))).toBe(false);
  });

  it.each<[UserRole, string, Record<string, number>, string]>([
    ['cliente', `/ordenes/${ORDER_ID}`, { [`/ordenes/${ORDER_ID}`]: 500 }, 'order-detail-error'],
    ['mecanico', `/ordenes/${ORDER_ID}`, { [`/ordenes/${ORDER_ID}`]: 500 }, 'order-detail-error'],
    ['cliente', '/vehiculos/999', {}, 'vehicle-detail-error'],
    ['administrador', '/vehiculos/999', {}, 'vehicle-detail-error'],
  ])('%s en %s con error conserva «‹ Atrás» y «Reintentar»', async (role, url, overrides, errorTestId) => {
    apiClient.defaults.adapter = backend(overrides);
    await open(role, url);
    await waitFor(() => expect(screen.getByTestId(errorTestId)).toBeTruthy());

    expectSingleTopBack();
    // Reintentar es una acción distinta de retroceder y se mantiene.
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});

describe('pantallas principales y autenticación sin retroceso artificial', () => {
  it.each<[UserRole, string]>([
    ['cliente', '/cliente'],
    ['mecanico', '/mecanico'],
    ['administrador', '/administrador'],
  ])('inicio del %s', async (role, url) => {
    await open(role, url);
    expect(screen.queryByTestId('screen-back')).toBeNull();
  });

  it('login', async () => {
    await renderRouterWithProviders('./src/app', {
      initialUrl: '/login',
      initialAuthState: { isAuthenticated: false, isLoading: false, isHydrated: true, hydrateSession: async () => {}, restoreSession: async () => {} },
    });
    await waitFor(() => expect(screen.getByTestId('login-submit')).toBeTruthy());
    expect(screen.queryByTestId('screen-back')).toBeNull();
  });
});

describe('destino de «‹ Atrás» sin historial (enlace directo o arranque en frío)', () => {
  it.each<[UserRole, string, string, string]>([
    ['cliente', `/vehiculos/${VEHICLE.vehiculo_id}`, 'vehicle-detail', '/mis-vehiculos'],
    ['mecanico', `/vehiculos/${VEHICLE.vehiculo_id}`, 'vehicle-detail', '/vehiculos-asignados'],
    ['administrador', `/vehiculos/${VEHICLE.vehiculo_id}`, 'vehicle-detail', '/vehiculos'],
    ['cliente', `/ordenes/${ORDER_ID}`, 'order-detail', '/cliente'],
    ['mecanico', `/ordenes/${ORDER_ID}`, 'order-detail', '/mecanico'],
    ['cliente', `/mis-ordenes/${ORDER_ID}`, 'order-evidence-list', '/cliente'],
    ['mecanico', `/ordenes-asignadas/${ORDER_ID}`, 'order-evidence-list', '/mecanico'],
    ['administrador', `/ordenes/${ORDER_ID}`, 'order-evidence-list', '/ordenes'],
  ])('%s en %s vuelve a %s', async (role, url, loadedTestId, expected) => {
    await open(role, url);
    await waitFor(() => expect(screen.getByTestId(loadedTestId)).toBeTruthy());

    await fireEvent.press(screen.getByTestId('screen-back'));

    await waitFor(() => expect(screen).toHavePathname(expected));
    expect(getRouteSegments()[0]).toBe(ROLE_GROUP[role]);
  });

  it.each<[UserRole, string, string]>([
    ['cliente', '/presupuesto', '/cliente'],
    ['cliente', `/mis-ordenes/${ORDER_ID}/presupuesto`, `/mis-ordenes/${ORDER_ID}`],
    ['mecanico', '/inventario', '/mecanico'],
    ['mecanico', `/ordenes/${ORDER_ID}/presupuesto`, `/ordenes/${ORDER_ID}`],
    ['administrador', '/inventario', '/administrador'],
    ['administrador', '/proveedores/4', '/proveedores'],
    ['administrador', '/repuestos/4', '/repuestos'],
  ])('%s en %s vuelve a %s', async (role, url, expected) => {
    await open(role, url);
    await waitFor(() => expect(screen.getByTestId('screen-back')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('screen-back'));

    await waitFor(() => expect(screen).toHavePathname(expected));
    expect(getRouteSegments()[0]).toBe(ROLE_GROUP[role]);
  });
});

describe('«‹ Atrás» con historial', () => {
  it('Cliente: vehículos → vehículo → orden → presupuesto, y regresa paso a paso con el botón', async () => {
    await open('cliente', '/mis-vehiculos');
    await waitFor(() => expect(screen.getByTestId(`vehicle-card-${VEHICLE.vehiculo_id}`)).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: /Ver detalle del vehículo/ }));
    await waitFor(() => expect(screen.getByTestId(`vehicle-order-${ORDER_ID}`)).toBeTruthy());
    await fireEvent.press(screen.getByTestId(`vehicle-order-${ORDER_ID}`));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ver presupuesto' })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Ver presupuesto' }));
    await waitFor(() => expect(screen).toHavePathname(`/mis-ordenes/${ORDER_ID}/presupuesto`));

    for (const expected of [`/ordenes/${ORDER_ID}`, `/vehiculos/${VEHICLE.vehiculo_id}`, '/mis-vehiculos']) {
      await waitFor(() => expect(screen.getAllByTestId('screen-back')).toHaveLength(1));
      await fireEvent.press(screen.getByTestId('screen-back'));
      await waitFor(() => expect(screen).toHavePathname(expected));
    }
    // Una sola entrada por pantalla: sin ciclos ni rutas duplicadas, el inicio queda debajo.
    await fireEvent.press(screen.getByTestId('screen-back'));
    await waitFor(() => expect(screen).toHavePathname('/cliente'));
    expect(screen.queryByTestId('screen-back')).toBeNull();
  });

  it('Mecánico: el botón y el retroceso nativo (router.back, como el botón físico de Android) llegan al mismo destino', async () => {
    await open('mecanico', '/mecanico');
    await act(async () => appRouter.push('/(mecanico)/vehiculos-asignados'));
    await act(async () => appRouter.push(`/(mecanico)/vehiculos/${VEHICLE.vehiculo_id}`));
    await waitFor(() => expect(screen.getByTestId('vehicle-detail')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('screen-back'));
    await waitFor(() => expect(screen).toHavePathname('/vehiculos-asignados'));

    await act(async () => appRouter.back());
    await waitFor(() => expect(screen).toHavePathname('/mecanico'));
  });

  it('Administrador: inventario → repuestos → repuesto regresa por la misma ruta', async () => {
    await open('administrador', '/administrador');
    await act(async () => appRouter.push('/(admin)/repuestos'));
    await act(async () => appRouter.push('/(admin)/repuestos/4'));
    await waitFor(() => expect(screen.getByTestId('screen-back')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('screen-back'));
    await waitFor(() => expect(screen).toHavePathname('/repuestos'));
    await fireEvent.press(screen.getByTestId('screen-back'));
    await waitFor(() => expect(screen).toHavePathname('/administrador'));
  });
});

describe('protección de sesión y de rol', () => {
  it('tras iniciar sesión no queda historial hacia el login', async () => {
    await renderRouterWithProviders('./src/app', {
      initialUrl: '/login',
      initialAuthState: { isAuthenticated: false, isLoading: false, isHydrated: true, hydrateSession: async () => {}, restoreSession: async () => {} },
    });
    await waitFor(() => expect(screen.getByTestId('login-submit')).toBeTruthy());
    await fireEvent.changeText(screen.getByTestId('login-email'), 'cliente@pruebas.cl');
    await fireEvent.changeText(screen.getByTestId('login-password'), 'clave-de-prueba');
    await fireEvent.press(screen.getByTestId('login-submit'));
    await waitFor(() => expect(screen).toHavePathname('/cliente'));

    expect(appRouter.canGoBack()).toBe(false);
    await act(async () => appRouter.push('/(cliente)/mis-vehiculos'));
    await waitFor(() => expect(screen.getByTestId('screen-back')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('screen-back'));
    await waitFor(() => expect(screen).toHavePathname('/cliente'));
    expect(appRouter.canGoBack()).toBe(false);
  });

  it('un fallback de otro grupo de rol se ignora y se usa el destino del propio rol', async () => {
    const routes = {
      '(cliente)/_layout': () => <Stack screenOptions={{ headerShown: false }} />,
      '(cliente)/cliente': () => <Text>Portal del cliente</Text>,
      '(cliente)/mis-vehiculos': () => (
        <View>
          <BackButton fallback="/(admin)/administrador" />
        </View>
      ),
      '(admin)/administrador': () => <Text>Panel administrador</Text>,
    };
    await renderRouterWithProviders(routes, { initialUrl: '/mis-vehiculos', initialAuthState: sessionForRole('cliente') });

    await fireEvent.press(screen.getByTestId('screen-back'));

    await waitFor(() => expect(screen).toHavePathname('/cliente'));
    expect(getRouteSegments()[0]).toBe('(cliente)');
    expect(screen.queryByText('Panel administrador')).toBeNull();
  });
});
