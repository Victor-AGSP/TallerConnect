import type { ComponentType, PropsWithChildren, ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react-native';
import {
  renderRouter,
  type MockContextConfig,
  type RenderRouterOptions,
  screen as routerScreen,
} from 'expo-router/testing-library';

import type { AuthState } from '@/stores/authStore';
import { useAuthStore } from '@/stores/authStore';

import { TestProviders } from './TestProviders';

type Provider = ComponentType<PropsWithChildren>;

type SharedRenderOptions = {
  wrapper?: Provider;
  initialAuthState?: Partial<AuthState>;
};

export type RenderWithProvidersOptions = Omit<RenderOptions, 'wrapper'> &
  SharedRenderOptions;

export type RenderRouterWithProvidersOptions = Omit<
  RenderRouterOptions,
  'wrapper'
> & SharedRenderOptions;

let activeRouterRender: Awaited<ReturnType<typeof renderRouter>> | null = null;

export function getCurrentTestPathname(): string | null {
  if (!activeRouterRender ||
      typeof activeRouterRender.getPathname !== 'function') {
    return null;
  }
  return activeRouterRender.getPathname();
}

function composeProviders(wrapper?: Provider): Provider {
  const Wrapper = wrapper;

  return function Providers({ children }: PropsWithChildren) {
    const content = Wrapper ? <Wrapper>{children}</Wrapper> : children;

    return <TestProviders>{content}</TestProviders>;
  };
}

function applyAuthState(initialAuthState?: Partial<AuthState>) {
  if (initialAuthState) {
    useAuthStore.setState(initialAuthState);
  }
}

/** Renders a component with shared test providers and optional auth state. */
export function renderWithProviders(
  ui: ReactElement,
  { wrapper, initialAuthState, ...options }: RenderWithProvidersOptions = {},
) {
  applyAuthState(initialAuthState);

  return render(ui, {
    ...options,
    wrapper: composeProviders(wrapper),
  });
}

/** Renders file-system routes with Expo Router and the shared test providers. */
export async function renderRouterWithProviders(
  routes: MockContextConfig = './src/app',
  {
    wrapper,
    initialAuthState,
    ...options
  }: RenderRouterWithProvidersOptions = {},
) {
  applyAuthState(initialAuthState);

  const result = await renderRouter(routes, {
    ...options,
    wrapper: composeProviders(wrapper),
  });
  activeRouterRender = result;
  return result;
}

/**
 * Segmentos de la ruta actual, con el grupo (`(admin)`, ...) incluido.
 * `screen.getSegments` existe en tiempo de ejecución pero no en los tipos
 * publicados por expo-router/testing-library.
 */
export function getRouteSegments(): string[] {
  return (routerScreen as unknown as { getSegments(): string[] }).getSegments();
}
