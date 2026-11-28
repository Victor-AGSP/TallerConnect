import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { InventoryScreen } from '@/components/inventory/InventoryScreen';
import { apiClient } from '@/services/api/client';
import { mockUserByRole } from '@/mocks/users.mock';
import { cleanup, fireEvent, renderWithProviders, resetStores, screen, waitFor } from '../test-utils';

// Usa el cálculo real de padding del paquete, con insets sintéticos no nulos.
// Esto reproduce el consumo duplicado; no sustituye una prueba física Android.
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  ...jest.requireActual('react-native-safe-area-context/src/SafeAreaContext'),
  SafeAreaView: jest.requireActual('react-native-safe-area-context/src/SafeAreaView.web').SafeAreaView,
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual('expo-router'),
  useRouter: () => ({ canGoBack: () => false, replace: jest.fn() }),
  useSegments: () => ['(mecanico)', 'inventario'],
  usePathname: () => '/inventario',
}));

const originalAdapter = apiClient.defaults.adapter;
afterEach(() => { cleanup(); apiClient.defaults.adapter = originalAdapter; });

it('inventario aplica el inset superior de 24 px una sola vez, también al cambiar de pestaña', async () => {
  resetStores();
  apiClient.defaults.adapter = async (config) => ({ data: { total: 0, repuestos: [], proveedores: [] }, status: 200, statusText: 'OK', headers: {}, config });
  const rendered = await renderWithProviders(
    <SafeAreaInsetsContext.Provider value={{ top: 24, right: 8, bottom: 16, left: 8 }}>
      <InventoryScreen />
    </SafeAreaInsetsContext.Provider>,
    { initialAuthState: { user: mockUserByRole.mecanico, role: 'mecanico', isAuthenticated: true } },
  );
  await waitFor(() => expect(screen.queryByText('Cargando repuestos...')).toBeNull());
  function insetPadding(node: unknown): number {
    if (Array.isArray(node)) return node.reduce((sum, child) => sum + insetPadding(child), 0);
    if (!node || typeof node !== 'object') return 0;
    const element = node as { props?: { style?: StyleProp<ViewStyle> }; children?: unknown };
    const style = element.props?.style;
    const isInsetView = Array.isArray(style) && style.some((part) => part && typeof part === 'object' && ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].every((key) => key in part));
    const top = isInsetView ? Number(StyleSheet.flatten(style)?.paddingTop ?? 0) : 0;
    return top + insetPadding(element.children);
  }
  expect(insetPadding(rendered.toJSON())).toBe(24);
  await fireEvent.press(screen.getByRole('button', { name: 'Proveedores' }));
  expect(insetPadding(rendered.toJSON())).toBe(24);
});
