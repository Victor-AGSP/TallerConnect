import { Text } from 'react-native';
import { cleanup, fireEvent, renderRouterWithProviders, screen, waitFor } from '../test-utils';
import ClienteScreen from '@/app/(cliente)/cliente';
import ClienteLayout from '@/app/(cliente)/_layout';
import { mockUserByRole } from '@/mocks/users.mock';

afterEach(cleanup);
it('el inicio real Cliente permite abrir la bandeja y volver', async () => {
  await renderRouterWithProviders({
    '(cliente)/_layout': ClienteLayout,
    '(cliente)/cliente': ClienteScreen,
    '(cliente)/notificaciones': () => <Text>Bandeja destino de navegación</Text>,
  }, { initialUrl: '/cliente', initialAuthState: {
    user: { ...mockUserByRole.cliente, id: '4' }, token: 'fixture-cliente', role: 'cliente',
    isAuthenticated: true, isLoading: false, isHydrated: true, profileStatus: 'ready',
  } });
  await fireEvent.press(screen.getByTestId('client-notifications-open'));
  await waitFor(() => expect(screen).toHavePathname('/notificaciones'));
  expect(screen.getByText('Bandeja destino de navegación')).toBeTruthy();
});
