import type { AxiosAdapter } from 'axios';
import { router as appRouter } from 'expo-router';

import {
  act,
  cleanup,
  fireEvent,
  renderRouterWithProviders,
  resetStores,
  screen,
  getRouteSegments,
} from '../test-utils';
import type { UserRole } from '@/constants/roles';
import { mockUserByRole } from '@/mocks/users.mock';
import { apiClient } from '@/services/api/client';

/**
 * Enlaces directos y recargas en web sobre el árbol real `src/app`.
 *
 * Varias URL existen en más de un grupo de rol. Sin grupo explícito Expo
 * Router las resuelve al primer grupo que las declara; antes de la corrección
 * el RoleGuard de ese grupo expulsaba al usuario a su inicio (p. ej. un
 * mecánico que recargaba `/ordenes/31`). Ahora se abre la misma pantalla en
 * el grupo del rol, y solo vuelve al inicio si el rol no tiene esa pantalla.
 */

const originalAdapter = apiClient.defaults.adapter;
// Las pantallas quedan cargando: aquí solo importa la resolución de la ruta.
const pendingAdapter: AxiosAdapter = () => new Promise(() => {});

function sessionForRole(role: UserRole) {
  return {
    user: mockUserByRole[role],
    token: 'token-de-prueba',
    role,
    isAuthenticated: true,
    isLoading: false,
    isHydrated: true,
    // Evita que el layout raíz rehidrate desde el almacenamiento vacío. Desde
    // 0d375de (Javier) el arranque usa restoreSession (valida con /auth/me).
    hydrateSession: async () => {},
    restoreSession: async () => {},
  };
}

beforeEach(() => {
  resetStores();
  apiClient.defaults.adapter = pendingAdapter;
});

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = originalAdapter;
});

const CASES: [UserRole, string, string, string][] = [
  // rol, URL de entrada, grupo esperado, ruta esperada
  ['mecanico', '/ordenes', '(mecanico)', '/ordenes'],
  ['mecanico', '/ordenes/31', '(mecanico)', '/ordenes/31'],
  ['mecanico', '/vehiculos/12', '(mecanico)', '/vehiculos/12'],
  ['mecanico', '/inventario', '(mecanico)', '/inventario'],
  ['mecanico', '/ordenes/31/presupuesto', '(mecanico)', '/ordenes/31/presupuesto'],
  ['administrador', '/vehiculos/12', '(admin)', '/vehiculos/12'],
  ['administrador', '/ordenes/31/presupuesto', '(admin)', '/ordenes/31/presupuesto'],
  ['cliente', '/ordenes/31', '(cliente)', '/ordenes/31'],
  ['cliente', '/vehiculos', '(cliente)', '/vehiculos'],
  // Pantallas que el rol no tiene: vuelve a su inicio.
  ['cliente', '/inventario', '(cliente)', '/cliente'],
  ['mecanico', '/proveedores', '(mecanico)', '/mecanico'],
  ['administrador', '/mis-ordenes/31', '(admin)', '/administrador'],
];

describe('enlaces directos a rutas compartidas entre roles', () => {
  it.each(CASES)('%s en %s abre %s%s', async (role, url, group, expectedPath) => {
    const router = renderRouterWithProviders('./src/app', {
      initialUrl: url,
      initialAuthState: sessionForRole(role),
    });
    await router;

    expect(getRouteSegments()[0]).toBe(group);
    expect(screen).toHavePathname(expectedPath);
  });
});

describe('botón «Atrás» de las pantallas internas', () => {
  const open = async (role: UserRole, url: string) => {
    const view = renderRouterWithProviders('./src/app', {
      initialUrl: url,
      initialAuthState: sessionForRole(role),
    });
    await view;
  };

  it.each<[UserRole, string]>([
    ['administrador', '/administrador'],
    ['mecanico', '/mecanico'],
    ['cliente', '/cliente'],
  ])('no aparece en el inicio del %s', async (role, url) => {
    await open(role, url);
    expect(screen.queryByTestId('screen-back')).toBeNull();
  });

  it.each<[UserRole, string, string]>([
    // Sin historial (enlace directo o recarga): pantalla ascendente del grupo.
    ['administrador', '/proveedores/4', '/proveedores'],
    ['administrador', '/ordenes/31/presupuesto', '/ordenes/31'],
    ['administrador', '/repuestos', '/administrador'],
    ['administrador', '/repuestos/4', '/repuestos'],
    ['cliente', '/mis-ordenes/31/presupuesto', '/mis-ordenes/31'],
    ['cliente', '/mis-ordenes/31', '/cliente'],
    ['mecanico', '/vehiculos-asignados', '/mecanico'],
  ])('%s en %s sin historial vuelve a %s', async (role, url, expected) => {
    await open(role, url);

    await fireEvent.press(screen.getByTestId('screen-back'));

    expect(screen).toHavePathname(expected);
    expect(getRouteSegments()[0]).toBe(ROLE_GROUP[role]);
  });

  it('con historial vuelve a la pantalla anterior', async () => {
    await open('mecanico', '/mecanico');
    await act(async () => {
      appRouter.push('/(mecanico)/inventario');
    });
    expect(screen).toHavePathname('/inventario');

    await fireEvent.press(screen.getByTestId('screen-back'));

    expect(screen).toHavePathname('/mecanico');
  });
});

const ROLE_GROUP: Record<UserRole, string> = {
  administrador: '(admin)',
  mecanico: '(mecanico)',
  cliente: '(cliente)',
};
