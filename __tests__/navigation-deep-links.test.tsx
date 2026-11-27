import type { AxiosAdapter } from 'axios';

import {
  cleanup,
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
    // Evita que el layout raíz rehidrate desde el almacenamiento vacío.
    hydrateSession: async () => {},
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
