import * as SecureStore from 'expo-secure-store';
import { router as appRouter, type Href } from 'expo-router';
import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from 'axios';

import {
  act,
  cleanup,
  fireEvent,
  renderRouterWithProviders,
  resetStores,
  screen,
  waitFor,
} from '../test-utils';
import AdminLayout from '@/app/(admin)/_layout';
import AdminScreen from '@/app/(admin)/administrador';
import OrdenScreen from '@/app/(admin)/ordenes/[id]';
import OrdenPresupuestoScreen from '@/app/(admin)/ordenes/[id]/presupuesto';
import AuthLayout from '@/app/(auth)/_layout';
import LoginScreen from '@/app/(auth)/login';
import ClienteLayout from '@/app/(cliente)/_layout';
import ClienteScreen from '@/app/(cliente)/cliente';
import MiOrdenScreen from '@/app/(cliente)/mis-ordenes/[id]';
import MiOrdenPresupuestoScreen from '@/app/(cliente)/mis-ordenes/[id]/presupuesto';
import MisVehiculosScreen from '@/app/(cliente)/mis-vehiculos';
import ProveedorScreen from '@/app/(admin)/proveedores/[id]';
import ProveedoresScreen from '@/app/(admin)/proveedores';
import RepuestosScreen from '@/app/(admin)/repuestos';
import VehiculosScreen from '@/app/(admin)/vehiculos';
import VehiculosAsignadosScreen from '@/app/(mecanico)/vehiculos-asignados';
import IndexScreen from '@/app/index';
import MecanicoLayout from '@/app/(mecanico)/_layout';
import MecanicoScreen from '@/app/(mecanico)/mecanico';
import OrdenAsignadaScreen from '@/app/(mecanico)/ordenes-asignadas/[id]';
import { mockAuthResponses } from '@/mocks/auth.mock';
import { apiClient } from '@/services/api/client';
import { authService } from '@/services/auth.service';
import { useAuthStore } from '@/stores/authStore';

/**
 * Pruebas funcionales automatizadas del módulo de órdenes (Jest, sin
 * emulador ni dispositivo).
 *
 * Recorren el caso de uso "consultar una orden de trabajo" con las pantallas,
 * layouts, store de sesión, OrdersService, cliente HTTP e interceptores
 * reales. Se simulan AuthService (como en `auth-full-flow.test.tsx`), el
 * almacenamiento seguro (en memoria) y el adaptador de red de Axios.
 *
 * Este flujo abre el detalle por ruta para comprobar también el enlace
 * profundo, además de las rutas enlazadas desde el panel administrativo.
 * Desde el detalle, el presupuesto (MS3) se abre con "Ver presupuesto".
 * Las respuestas del MS3 se construyen según su contrato: no se contacta al
 * servicio desplegado ni se envían decisiones reales.
 *
 * También se recorren vehículos (MS2), repuestos y proveedores (MS3) desde
 * los botones de cada panel.
 */

const secureStore = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock('@/services/auth.service', () => ({
  authService: { login: jest.fn() },
}));

const login = jest.mocked(authService.login);

const routes = {
  index: IndexScreen,
  '(auth)/_layout': AuthLayout,
  '(auth)/login': LoginScreen,
  '(admin)/_layout': AdminLayout,
  '(admin)/administrador': AdminScreen,
  '(admin)/ordenes/[id]': OrdenScreen,
  '(admin)/ordenes/[id]/presupuesto': OrdenPresupuestoScreen,
  '(admin)/vehiculos': VehiculosScreen,
  '(admin)/repuestos': RepuestosScreen,
  '(admin)/proveedores/index': ProveedoresScreen,
  '(admin)/proveedores/[id]': ProveedorScreen,
  '(cliente)/mis-vehiculos': MisVehiculosScreen,
  '(mecanico)/vehiculos-asignados': VehiculosAsignadosScreen,
  '(cliente)/_layout': ClienteLayout,
  '(cliente)/cliente': ClienteScreen,
  '(cliente)/mis-ordenes/[id]': MiOrdenScreen,
  '(cliente)/mis-ordenes/[id]/presupuesto': MiOrdenPresupuestoScreen,
  '(mecanico)/_layout': MecanicoLayout,
  '(mecanico)/mecanico': MecanicoScreen,
  '(mecanico)/ordenes-asignadas/[id]': OrdenAsignadaScreen,
};

const roleCases = [
  ['cliente', '/cliente', 'Mi taller', '/mis-ordenes/31'],
  ['mecanico', '/mecanico', 'Mis órdenes', '/ordenes-asignadas/31'],
  ['administrador', '/administrador', 'Panel del taller', '/ordenes/31'],
] as const;

type OrderPath = (typeof roleCases)[number][3];

/**
 * Abre el detalle de la orden por ruta, como un enlace profundo. Las rutas
 * tipadas (`.expo/types`) se generan localmente y pueden no incluir aún las
 * pantallas de detalle, por eso la ruta se pasa como `Href`.
 */
async function openOrder(path: OrderPath) {
  await act(async () => {
    appRouter.push(path as Href);
  });
}

/** Ejemplo oficial de `OrdenRespuesta` (MS2). */
const CONTRACT_ORDER = {
  orden_id: 31,
  vehiculo_id: 12,
  ingreso_id: 18,
  estado_codigo: 2,
  mecanico_actual_id: 50,
  creado_por_id: 99,
  creado_en: '2026-09-28T10:30:00-03:00',
  actualizado_en: '2026-09-28T11:00:00-03:00',
};

/** ClientePerfilRespuesta (MS2) del Cliente con id 1 que inicia sesión en estas pruebas. */
const CLIENT_PROFILE = { cliente_id: 1, usuario_id: 1, telefono: null };

function ok(config: InternalAxiosRequestConfig, data: unknown) {
  return Promise.resolve({
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  });
}

function timeout(config: InternalAxiosRequestConfig) {
  return Promise.reject(
    new AxiosError(
      'timeout of 15000ms exceeded',
      AxiosError.ECONNABORTED,
      config,
    ),
  );
}

const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
const originalAdapter = apiClient.defaults.adapter;

async function loginAs(role: (typeof roleCases)[number][0]) {
  // MS1 identifica usuarios con enteros; el perfil MS2 se valida contra ese id.
  const fixture = mockAuthResponses[role];
  const response = role === 'cliente' ? { ...fixture, user: { ...fixture.user, id: '1' } } : fixture;
  login.mockResolvedValueOnce(response);

  await fireEvent.changeText(
    screen.getByTestId('login-email'),
    response.user.email,
  );
  await fireEvent.changeText(
    screen.getByTestId('login-password'),
    'clave-segura',
  );
  await fireEvent.press(screen.getByTestId('login-submit'));

  return response;
}

function authorizationOf(call: Parameters<AxiosAdapter>) {
  return AxiosHeaders.from(call[0].headers).get('Authorization');
}

beforeEach(() => {
  resetStores();
  secureStore.clear();
  jest
    .mocked(SecureStore.getItemAsync)
    .mockImplementation(async (key) => secureStore.get(key) ?? null);
  jest
    .mocked(SecureStore.setItemAsync)
    .mockImplementation(async (key, value) => {
      secureStore.set(key, value);
    });
  jest
    .mocked(SecureStore.deleteItemAsync)
    .mockImplementation(async (key) => {
      secureStore.delete(key);
    });
  login.mockReset();
  adapter.mockReset();
  apiClient.defaults.adapter = adapter;
});

afterEach(() => {
  cleanup();
  apiClient.defaults.adapter = originalAdapter;
  jest.restoreAllMocks();
});

describe('caso de uso: consultar una orden de trabajo', () => {
  it.each(roleCases)(
    'el rol %s inicia sesión, consulta y actualiza una orden, vuelve al panel y cierra la sesión',
    async (role, home, heading, orderPath) => {
      let detailRequests = 0;
      adapter.mockImplementation((config) => {
        const key = `${config.method} ${config.url}`;
        if (key === 'post /clientes/perfil') return ok(config, CLIENT_PROFILE);
        if (key === 'get /ordenes') return ok(config, [CONTRACT_ORDER]);
        if (key === 'get /vehiculos') return ok(config, [CONTRACT_VEHICLE]);
        if (key === 'get /ordenes/31') {
          detailRequests += 1;
          return ok(config, detailRequests === 1 ? CONTRACT_ORDER : {
            ...CONTRACT_ORDER, estado_codigo: 4,
            actualizado_en: '2026-09-29T09:00:00-03:00',
          });
        }
        return fail(config, 404, { detail: `No simulado: ${key}` });
      });

      const router = renderRouterWithProviders(routes, {
        initialUrl: '/login',
      });
      await router;

      const session = await loginAs(role);

      await waitFor(() => expect(screen).toHavePathname(home));
      expect(screen.getByText(heading)).toBeTruthy();
      if (role === 'administrador') {
        await screen.findByRole('button', { name: 'Ver vehículos registrados' });
      }
      const expectedDashboardCalls =
        role === 'administrador'
          ? [
              'get /ordenes',
              'get /vehiculos',
              'get /ordenes',
              'get /presupuestos',
              'get /repuestos',
            ]
          : role === 'mecanico'
            ? ['get /ordenes']
            // AUD-05: el Cliente prepara su perfil MS2 antes de consultar su panel.
            : ['post /clientes/perfil', 'get /ordenes', 'get /vehiculos'];

      await waitFor(() =>
        expect(
          adapter.mock.calls.map(
            ([config]) => `${config.method} ${config.url}`
          )
        ).toEqual(expectedDashboardCalls),
      );

      const dashboardRequests = expectedDashboardCalls.length;

      await openOrder(orderPath);

      await waitFor(() =>
        expect(screen.getByTestId('order-detail-31')).toBeTruthy(),
      );
      expect(screen).toHavePathname(orderPath);
      expect(
        screen.getByLabelText('Estado de la orden: Esperando diagnóstico'),
      ).toBeTruthy();
      expect(screen.getByLabelText('Vehículo: 12')).toBeTruthy();
      expect(screen.getByLabelText('Mecánico asignado: 50')).toBeTruthy();

      // La petición usa el token que dejó el login en el almacenamiento.
      expect(adapter.mock.calls[dashboardRequests][0].url).toBe('/ordenes/31');
      expect(authorizationOf(adapter.mock.calls[dashboardRequests])).toBe(
        `Bearer ${session.token}`,
      );

      await fireEvent.press(screen.getByRole('button', { name: 'Actualizar' }));

      await waitFor(() =>
        expect(
          screen.getByLabelText('Estado de la orden: Esperando repuestos'),
        ).toBeTruthy(),
      );
      expect(adapter).toHaveBeenCalledTimes(dashboardRequests + 2);

      await act(async () => {
        appRouter.back();
      });

      await waitFor(() => expect(screen).toHavePathname(home));
      expect(screen.getByText(heading)).toBeTruthy();

      await fireEvent.press(screen.getByText('Cerrar sesión'));

      await waitFor(() => expect(screen).toHavePathname('/login'));

      // Tras cerrar la sesión el detalle ya no es accesible ni se consulta.
      await openOrder(orderPath);

      await waitFor(() => expect(screen).toHavePathname('/login'));
      expect(screen.queryByTestId('order-detail-31')).toBeNull();
      expect(adapter).toHaveBeenCalledTimes(dashboardRequests + 2);
    },
  );

  it('el cliente recupera la orden reintentando tras agotarse los reintentos automáticos', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    // Petición inicial y los dos reintentos automáticos de GET (retry.ts).
    let detailTimeouts = 3;
    adapter.mockImplementation((config) => {
      if (config.url === '/ordenes/31') {
        return detailTimeouts-- > 0
          ? timeout(config)
          : ok(config, CONTRACT_ORDER);
      }
      // Perfil Cliente tras el login (AUD-05, contrato 3.1.0).
      if (config.url === '/clientes/perfil') return ok(config, { cliente_id: 1, usuario_id: 1, telefono: null });
      if (config.url === '/ordenes') return ok(config, [CONTRACT_ORDER]);
      if (config.url === '/vehiculos') return ok(config, [CONTRACT_VEHICLE]);
      return fail(config, 404, { detail: `No simulado: ${config.method} ${config.url}` });
    });

    const router = renderRouterWithProviders(routes, {
      initialUrl: '/login',
    });
    await router;

    await loginAs('cliente');
    await waitFor(() => expect(screen).toHavePathname('/cliente'));

    await openOrder('/mis-ordenes/31');

    expect(screen.getByTestId('order-detail-loading')).toBeTruthy();

    // renderRouter usa temporizadores simulados: se avanza el backoff (1 s + 2 s).
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });

    await waitFor(() =>
      expect(
        screen.getByText(
          'Tiempo de espera agotado. El servidor tardó demasiado en responder.',
        ),
      ).toBeTruthy(),
    );
    expect(requestsTo('get', '/ordenes/31')).toHaveLength(3);

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() =>
      expect(screen.getByTestId('order-detail-31')).toBeTruthy(),
    );
    expect(screen.queryByTestId('order-detail-error')).toBeNull();
    expect(requestsTo('get', '/ordenes/31')).toHaveLength(4);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Caso de uso: decidir el presupuesto de una orden (MS2 + MS3)        */
/* ------------------------------------------------------------------ */

const BUDGET_SUMMARY = {
  presupuesto_id: 5,
  orden_id: 31,
  creado_en: '2026-10-09T10:00:00-03:00',
  cantidad_versiones: 1,
  ultima_version: 1,
  estado_ultima_version: 'enviada',
  total_ultima_version: '125000.00',
  version_vigente: null,
};

const SENT_VERSION = {
  numero: 1,
  estado: 'enviada',
  es_modificacion: false,
  creado_por_id: 99,
  creado_en: '2026-10-09T10:00:00-03:00',
  enviado_en: '2026-10-09T12:00:00-03:00',
  bloqueada_en: '2026-10-09T12:00:00-03:00',
  total: '125000.00',
  items: [
    {
      item_id: 11,
      tipo: 'repuesto',
      descripcion: 'Pastillas de freno delanteras',
      cantidad: '2',
      precio_unitario: '32500.00',
      subtotal: '65000.00',
      repuesto_id: 8,
      repuesto_nombre: 'Pastillas de freno',
      proveedor_nombre: 'Frenos Chile',
    },
    {
      item_id: 12,
      tipo: 'mano_de_obra',
      descripcion: 'Cambio de pastillas',
      cantidad: '1',
      precio_unitario: '60000.00',
      subtotal: '60000.00',
      repuesto_id: null,
    },
  ],
  decision: null,
};

function decidedBudget(decision: 'aprobado' | 'rechazado', motivo: string | null) {
  return {
    ...BUDGET_SUMMARY,
    estado_ultima_version: decision === 'aprobado' ? 'aprobada' : 'rechazada',
    version_vigente: decision === 'aprobado' ? 1 : null,
    versiones: [
      {
        ...SENT_VERSION,
        estado: decision === 'aprobado' ? 'aprobada' : 'rechazada',
        decision: {
          decision_id: 77,
          decision,
          cliente_usuario_id: 4,
          fecha_hora: '2026-10-10T15:00:00-03:00',
          motivo,
        },
      },
    ],
  };
}

const DECISION_URL = '/presupuestos/5/versiones/1/decision';
const APPLICATION_URL = '/presupuestos/decisiones/77/aplicacion';

const PENDING_BODY = {
  detail: 'Decisión registrada; aplicación pendiente en MS2',
  decision_id: 77,
  orden_id: 31,
  decision_registrada: true,
  aplicacion_confirmada: false,
  reintento: APPLICATION_URL,
  estado_ms2: null,
  detalle_ms2: null,
};

function fail(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  return Promise.reject(
    new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      null,
      { data, status, statusText: String(status), headers: {}, config },
    ),
  );
}

type Handler = (
  config: InternalAxiosRequestConfig,
) => ReturnType<AxiosAdapter>;

/**
 * Backend simulado con estado: MS2 (orden 31) y MS3 (presupuesto 5).
 * `decision` y `application` permiten definir cada respuesta en orden.
 */
function backend({
  decision = [],
  application = [],
}: {
  decision?: Handler[];
  application?: Handler[];
}) {
  const state: { decided: null | { decision: 'aprobado' | 'rechazado'; motivo: string | null } } = {
    decided: null,
  };
  let decisionCalls = 0;
  let applicationCalls = 0;

  adapter.mockImplementation((config) => {
    const key = `${config.method} ${config.url}`;
    if (key === 'post /clientes/perfil') return ok(config, CLIENT_PROFILE);

    if (key === 'get /ordenes') return ok(config, [CONTRACT_ORDER]);
    if (key === 'get /vehiculos') return ok(config, [CONTRACT_VEHICLE]);
    if (key === 'get /ordenes/31') {
      return ok(config, {
        ...CONTRACT_ORDER,
        estado_codigo: state.decided?.decision === 'aprobado' ? 4 : 3,
      });
    }
    if (key === 'get /presupuestos') {
      return ok(config, { total: 1, desde: 0, limite: 50, presupuestos: [BUDGET_SUMMARY] });
    }
    if (key === 'get /presupuestos/5') {
      return ok(
        config,
        state.decided
          ? decidedBudget(state.decided.decision, state.decided.motivo)
          : { ...BUDGET_SUMMARY, versiones: [SENT_VERSION] },
      );
    }
    if (key === `post ${DECISION_URL}`) {
      const body = JSON.parse(config.data);
      const handler = decision[decisionCalls++];
      const result = handler(config);
      // Solo una respuesta 2xx o el 503 con decision_id registran la decisión.
      return result.then(
        (response) => {
          state.decided = { decision: body.decision, motivo: body.motivo };
          return response;
        },
        (error: AxiosError<{ decision_id?: number }>) => {
          if (error.response?.data?.decision_id) {
            state.decided = { decision: body.decision, motivo: body.motivo };
          }
          throw error;
        },
      );
    }
    if (key === `post ${APPLICATION_URL}`) {
      return application[applicationCalls++](config);
    }

    return fail(config, 404, { detail: `No simulado: ${key}` });
  });
}

function decisionResult(efecto: string, faltantes: unknown[] = []): Handler {
  return (config) =>
    ok(config, {
      presupuesto: decidedBudget(efecto === 'cancelado' ? 'rechazado' : 'aprobado', null),
      efecto_en_orden: efecto,
      repuestos_faltantes: faltantes,
      decision_id: 77,
      aplicacion_en_orden: null,
    });
}

function requestsTo(method: string, url: string) {
  return adapter.mock.calls.filter(
    ([config]) => config.method === method && config.url === url,
  );
}

/**
 * Despacha un clic (como el de accesibilidad) por la ruta real de Pressability
 * del botón con el testID indicado. Permite emitir dos pulsaciones antes de que
 * React vuelva a renderizar, cosa que `fireEvent` (un act() por evento) no puede
 * simular: ambas usan la configuración del último render, con el botón habilitado.
 */
function pressHandlerOf(testID: string): () => void {
  const host = screen.getByTestId(testID);
  const event = {
    nativeEvent: {},
    target: host,
    currentTarget: host,
    stopPropagation: () => {},
  };
  return () => host.props.onClick(event);
}

/** login → panel → detalle de la orden → presupuesto. */
async function openBudgetAsClient() {
  const router = renderRouterWithProviders(routes, { initialUrl: '/login' });
  await router;

  const session = await loginAs('cliente');
  await waitFor(() => expect(screen).toHavePathname('/cliente'));

  await openOrder('/mis-ordenes/31');
  await waitFor(() =>
    expect(screen.getByTestId('order-detail-31')).toBeTruthy(),
  );

  await fireEvent.press(screen.getByRole('button', { name: 'Ver presupuesto' }));

  await waitFor(() =>
    expect(screen.getByTestId('order-budget-decision-form')).toBeTruthy(),
  );
  expect(screen).toHavePathname('/mis-ordenes/31/presupuesto');

  return { router, session };
}

describe('caso de uso: decidir el presupuesto de una orden', () => {
  it('el cliente aprueba el presupuesto tras confirmar y la orden refleja la decisión', async () => {
    backend({
      decision: [
        decisionResult('esperando_repuestos', [
          { repuesto_id: 8, nombre: 'Pastillas de freno', requerido: '2', disponible: 0 },
        ]),
      ],
    });

    const { router, session } = await openBudgetAsClient();

    expect(screen.getByLabelText('Total del presupuesto: $125.000')).toBeTruthy();
    expect(
      screen.getByLabelText('Estado del presupuesto: Esperando decisión'),
    ).toBeTruthy();

    // Sin confirmar no se envía nada.
    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));
    expect(requestsTo('post', DECISION_URL)).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));

    await waitFor(() =>
      expect(
        screen.getByText('Presupuesto aprobado. La orden queda esperando repuestos.'),
      ).toBeTruthy(),
    );
    expect(screen.getByText('Pastillas de freno: se requieren 2, hay 0')).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByLabelText('Estado del presupuesto: Aprobado')).toBeTruthy(),
    );

    const [decision] = requestsTo('post', DECISION_URL);
    expect(JSON.parse(decision[0].data as string)).toEqual({
      decision: 'aprobado',
      motivo: null,
      confirmar_cancelacion: false,
    });
    expect(authorizationOf(decision)).toBe(`Bearer ${session.token}`);

    // De vuelta en la orden, al actualizar se ve el estado aplicado por MS2.
    await act(async () => {
      appRouter.back();
    });
    await waitFor(() => expect(screen).toHavePathname('/mis-ordenes/31'));

    await fireEvent.press(screen.getByRole('button', { name: 'Actualizar' }));

    await waitFor(() =>
      expect(
        screen.getByLabelText('Estado de la orden: Esperando repuestos'),
      ).toBeTruthy(),
    );

    expect(requestsTo('post', DECISION_URL)).toHaveLength(1);
    expect(
      adapter.mock.calls.some(([config]) => config.url?.includes('decisiones-presupuesto')),
    ).toBe(false);
  });

  it('el rechazo exige motivo, advierte la cancelación y puede deshacerse antes de confirmar', async () => {
    backend({ decision: [decisionResult('cancelado')] });

    await openBudgetAsClient();

    await fireEvent.press(screen.getByRole('button', { name: 'Rechazar presupuesto' }));
    expect(screen.getByText('Indica el motivo del rechazo.')).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId('order-budget-reason'), 'Muy caro');
    await fireEvent.press(screen.getByRole('button', { name: 'Rechazar presupuesto' }));
    expect(
      screen.getByText('¿Confirmas que rechazas el presupuesto y cancelas el servicio?'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(requestsTo('post', DECISION_URL)).toHaveLength(0);

    await fireEvent.press(screen.getByRole('button', { name: 'Rechazar presupuesto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar rechazo' }));

    await waitFor(() =>
      expect(
        screen.getByText('Presupuesto rechazado. El servicio de la orden fue cancelado.'),
      ).toBeTruthy(),
    );

    const decisions = requestsTo('post', DECISION_URL);
    expect(decisions).toHaveLength(1);
    expect(JSON.parse(decisions[0][0].data as string)).toEqual({
      decision: 'rechazado',
      motivo: 'Muy caro',
      confirmar_cancelacion: true,
    });
  });

  it('un error del MS3 no se reintenta automáticamente y el cliente puede volver a intentarlo', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    backend({
      decision: [
        (config) => fail(config, 503, { detail: 'MS2 no disponible' }),
        decisionResult('en_reparacion'),
      ],
    });

    await openBudgetAsClient();

    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));

    await waitFor(() =>
      expect(screen.getByText('MS2 no disponible')).toBeTruthy(),
    );
    // Un POST nunca pasa por el reintento automático (retry.ts).
    expect(requestsTo('post', DECISION_URL)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Aprobar presupuesto' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));

    await waitFor(() =>
      expect(
        screen.getByText('Presupuesto aprobado. La orden pasa a reparación.'),
      ).toBeTruthy(),
    );
    expect(requestsTo('post', DECISION_URL)).toHaveLength(2);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('una aplicación pendiente se reintenta sin duplicar la decisión', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    backend({
      decision: [(config) => fail(config, 503, PENDING_BODY)],
      application: [
        (config) => fail(config, 503, PENDING_BODY),
        (config) =>
          ok(config, { decision_id: 77, orden_id: 31, estado_aplicado: 4, historial_id: 300 }),
      ],
    });

    await openBudgetAsClient();

    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));

    await waitFor(() =>
      expect(screen.getByTestId('order-budget-decision-pending')).toBeTruthy(),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar aplicación' }));
    await waitFor(() =>
      expect(requestsTo('post', APPLICATION_URL)).toHaveLength(1),
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Reintentar aplicación' }).props
          .accessibilityState,
      ).toMatchObject({ busy: false }),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar aplicación' }));

    await waitFor(() =>
      expect(screen.getByText('Tu decisión ya se aplicó en la orden.')).toBeTruthy(),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Estado del presupuesto: Aprobado')).toBeTruthy(),
    );

    expect(requestsTo('post', APPLICATION_URL)).toHaveLength(2);
    expect(requestsTo('post', DECISION_URL)).toHaveLength(1);
  });

  it('una decisión registrada no puede volver a enviarse', async () => {
    backend({ decision: [decisionResult('en_reparacion')] });

    await openBudgetAsClient();

    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Estado del presupuesto: Aprobado')).toBeTruthy(),
    );

    // La versión ya decidida no ofrece acciones de decisión.
    expect(screen.queryByTestId('order-budget-decision-form')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Aprobar presupuesto' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Confirmar aprobación' })).toBeNull();

    // Ni al recargar el presupuesto.
    await fireEvent.press(screen.getByTestId('order-budget-refresh'));
    await waitFor(() =>
      expect(requestsTo('get', '/presupuestos/5')).toHaveLength(3),
    );
    expect(screen.queryByTestId('order-budget-decision-form')).toBeNull();
    expect(requestsTo('post', DECISION_URL)).toHaveLength(1);
  });

  it('una doble pulsación de confirmar con la decisión en curso envía una sola decisión', async () => {
    // Respuesta del MS3 controlada: la decisión queda en curso hasta resolverla.
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const approved = decisionResult('en_reparacion');
    backend({ decision: [(config) => gate.then(() => approved(config))] });

    await openBudgetAsClient();

    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));

    // Dos eventos que llegan antes de que React vuelva a renderizar (y por
    // tanto antes de que el botón quede deshabilitado): ambos usan el mismo
    // manejador. La protección no puede depender solo de `disabled`.
    const confirm = pressHandlerOf('order-budget-confirm');
    await act(async () => {
      confirm();
      confirm();
    });

    await waitFor(() => expect(requestsTo('post', DECISION_URL)).toHaveLength(1));
    expect(
      screen.getByRole('button', { name: 'Confirmar aprobación' }).props.accessibilityState,
    ).toMatchObject({ busy: true, disabled: true });

    // Una tercera pulsación sobre el botón ya deshabilitado tampoco envía nada.
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));

    await act(async () => {
      release();
    });

    await waitFor(() =>
      expect(
        screen.getByText('Presupuesto aprobado. La orden pasa a reparación.'),
      ).toBeTruthy(),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Estado del presupuesto: Aprobado')).toBeTruthy(),
    );
    expect(requestsTo('post', DECISION_URL)).toHaveLength(1);
  });

  it('una doble pulsación de reintentar la aplicación envía un solo reintento', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    backend({
      decision: [(config) => fail(config, 503, PENDING_BODY)],
      application: [
        (config) =>
          gate.then(() =>
            ok(config, { decision_id: 77, orden_id: 31, estado_aplicado: 5, historial_id: 300 }),
          ),
      ],
    });

    await openBudgetAsClient();

    await fireEvent.press(screen.getByRole('button', { name: 'Aprobar presupuesto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar aprobación' }));
    await waitFor(() =>
      expect(screen.getByTestId('order-budget-decision-pending')).toBeTruthy(),
    );

    const retry = pressHandlerOf('order-budget-retry-application');
    await act(async () => {
      retry();
      retry();
    });

    await waitFor(() => expect(requestsTo('post', APPLICATION_URL)).toHaveLength(1));

    await act(async () => {
      release();
    });

    await waitFor(() =>
      expect(screen.getByText('Tu decisión ya se aplicó en la orden.')).toBeTruthy(),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('Estado del presupuesto: Aprobado')).toBeTruthy(),
    );
    expect(requestsTo('post', APPLICATION_URL)).toHaveLength(1);
    expect(requestsTo('post', DECISION_URL)).toHaveLength(1);
  });

  it('el presupuesto se recupera con el reintento manual tras agotarse los reintentos automáticos', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    backend({});
    const ms3 = adapter.getMockImplementation()!;
    let budgetTimeouts = 3;
    adapter.mockImplementation((config) =>
      config.url === '/presupuestos' && budgetTimeouts-- > 0
        ? timeout(config)
        : ms3(config),
    );

    const router = renderRouterWithProviders(routes, { initialUrl: '/login' });
    await router;
    await loginAs('cliente');
    await waitFor(() => expect(screen).toHavePathname('/cliente'));

    await openOrder('/mis-ordenes/31');
    await waitFor(() =>
      expect(screen.getByTestId('order-detail-31')).toBeTruthy(),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ver presupuesto' }));

    expect(screen.getByTestId('order-budget-loading')).toBeTruthy();

    // Backoff de los dos reintentos automáticos de GET (1 s + 2 s).
    await act(async () => {
      await jest.advanceTimersByTimeAsync(3000);
    });

    await waitFor(() =>
      expect(
        screen.getByText(
          'Tiempo de espera agotado. El servidor tardó demasiado en responder.',
        ),
      ).toBeTruthy(),
    );
    expect(requestsTo('get', '/presupuestos')).toHaveLength(3);

    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() =>
      expect(screen.getByTestId('order-budget-decision-form')).toBeTruthy(),
    );
    expect(requestsTo('get', '/presupuestos')).toHaveLength(4);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* Vehículos (MS2), repuestos y proveedores (MS3) desde los paneles     */
/* ------------------------------------------------------------------ */

/** Ejemplos de `VehiculoRespuesta`, `PaginaRepuestos` y `ProveedorDetalle`. */
const CONTRACT_VEHICLE = {
  vehiculo_id: 12,
  cliente_id: 4,
  patente: 'ABCD12',
  marca: 'Toyota',
  modelo: 'Corolla',
  anio: 2020,
  kilometraje: 54000,
};

const CONTRACT_PART = {
  repuesto_id: 8,
  nombre: 'Pastillas de freno',
  proveedor_id: 3,
  proveedor_nombre: 'Frenos Chile',
  stock: 1,
  umbral_particular: null,
  umbral_efectivo: 5,
  bajo_umbral: true,
};

function catalogBackend() {
  adapter.mockImplementation((config) => {
    const key = `${config.method} ${config.url}`;
    if (key === 'post /clientes/perfil') return ok(config, CLIENT_PROFILE);

    if (key === 'get /ordenes') return ok(config, [CONTRACT_ORDER]);
    if (key === 'get /vehiculos' || key === 'get /vehiculos/asignados') {
      return ok(config, [CONTRACT_VEHICLE]);
    }
    if (key === 'get /repuestos') {
      return ok(config, {
        total: 1, desde: 0, limite: 50, umbral_general: 5, repuestos: [CONTRACT_PART],
      });
    }
    if (key === 'get /proveedores') {
      return ok(config, {
        total: 1,
        desde: 0,
        limite: 50,
        proveedores: [
          { proveedor_id: 3, nombre: 'Frenos Chile', contacto: 'ventas@frenos.cl', cantidad_repuestos: 1 },
        ],
      });
    }
    if (key === 'get /proveedores/3') {
      return ok(config, {
        proveedor_id: 3,
        nombre: 'Frenos Chile',
        contacto: 'ventas@frenos.cl',
        cantidad_repuestos: 1,
        repuestos: [CONTRACT_PART],
      });
    }

    return fail(config, 404, { detail: `No simulado: ${key}` });
  });
}

async function goBack() {
  await act(async () => {
    appRouter.back();
  });
}

describe('caso de uso: consultar vehículos, repuestos y proveedores', () => {
  it('el administrador recorre vehículos, repuestos y proveedores desde su panel y cierra la sesión', async () => {
    catalogBackend();
    const router = renderRouterWithProviders(routes, { initialUrl: '/login' });
    await router;

    const session = await loginAs('administrador');
    await waitFor(() => expect(screen).toHavePathname('/administrador'));

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver vehículos registrados' }));
    await waitFor(() => expect(screen.getByTestId('vehicle-card-12')).toBeTruthy());
    expect(screen).toHavePathname('/vehiculos');
    await goBack();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver repuestos' }));
    await waitFor(() => expect(screen.getByTestId('spare-part-card-8')).toBeTruthy());
    expect(screen).toHavePathname('/repuestos');
    await goBack();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver proveedores' }));
    await waitFor(() => expect(screen.getByTestId('supplier-card-3')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('supplier-card-3'));
    await waitFor(() => expect(screen.getByTestId('supplier-detail-3')).toBeTruthy());
    expect(screen).toHavePathname('/proveedores/3');
    expect(screen.getByTestId('spare-part-card-8')).toBeTruthy();

    await goBack();
    await waitFor(() => expect(screen).toHavePathname('/proveedores'));
    await goBack();
    await waitFor(() => expect(screen).toHavePathname('/administrador'));

    // Cada consulta pasó por el cliente HTTP real con el token de la sesión.
    expect(adapter.mock.calls.map(([config]) => `${config.method} ${config.url}`)).toEqual([
      'get /ordenes', // Consultas del panel.
      'get /vehiculos',
      'get /ordenes', // Avisos derivados del backend simulado.
      'get /presupuestos',
      'get /repuestos',
      'get /vehiculos', // Listado solicitado al navegar.
      'get /repuestos',
      'get /proveedores',
      'get /proveedores/3',
    ]);
    adapter.mock.calls.forEach((call) =>
      expect(authorizationOf(call)).toBe(`Bearer ${session.token}`),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it.each([
    ['cliente', '/cliente', 'Ver mis vehículos', '/mis-vehiculos', 'get /vehiculos'],
    ['mecanico', '/mecanico', 'Ver vehículos asignados', '/vehiculos-asignados', 'get /vehiculos/asignados'],
  ] as const)(
    'el rol %s consulta sus vehículos desde el panel',
    async (role, home, button, path, request) => {
      catalogBackend();
      const router = renderRouterWithProviders(routes, { initialUrl: '/login' });
      await router;

      await loginAs(role);
      await waitFor(() => expect(screen).toHavePathname(home));

      await fireEvent.press(screen.getByRole('button', { name: button }));
      await waitFor(() => expect(screen.getByTestId('vehicle-card-12')).toBeTruthy());
      expect(screen).toHavePathname(path);
      const expectedCalls =
        role === 'mecanico'
          ? ['get /ordenes', request]
          : ['post /clientes/perfil', 'get /ordenes', 'get /vehiculos', request];

      expect(
        adapter.mock.calls.map(
          ([config]) => `${config.method} ${config.url}`
        )
      ).toEqual(expectedCalls);

      await goBack();
      await waitFor(() => expect(screen).toHavePathname(home));
    },
  );
});
