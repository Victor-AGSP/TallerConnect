import type { AxiosError, AxiosInstance } from 'axios';
import { safeHttpTarget } from './diagnostics';
export { safeHttpTarget } from './diagnostics';

export function attachHttpTraceInterceptor(client: AxiosInstance): void {
  client.interceptors.response.use(
    (response) => {
      console.info('[HTTP]', (response.config.method ?? 'get').toUpperCase(),
        safeHttpTarget(response.config.baseURL, response.config.url), response.status);
      return response;
    },
    (error: AxiosError) => {
      console.info('[HTTP]', (error.config?.method ?? 'get').toUpperCase(),
        safeHttpTarget(error.config?.baseURL, error.config?.url),
        error.response?.status ?? 'NETWORK_ERROR');
      return Promise.reject(error);
    },
  );
}
