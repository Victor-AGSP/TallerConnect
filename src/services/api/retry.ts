import { AxiosError, AxiosInstance, CanceledError, InternalAxiosRequestConfig, isCancel } from 'axios';
import { ApiRequestConfig, RetryConfig } from './types';
import { safeErrorDiagnostic } from './diagnostics';

/**
 * Métodos HTTP considerados seguros e idempotentes según el estándar RFC 7231 / RFC 9110.
 * Estas operaciones no producen efectos secundarios en el servidor ni alteran el estado.
 */
export const SAFE_HTTP_METHODS = ['get', 'head', 'options'] as const;

/**
 * Parámetros predeterminados para la política de reintentos.
 */
export const DEFAULT_MAX_RETRIES = 2;
export const DEFAULT_RETRY_DELAY_MS = 1000;

/**
 * Verifica si un método HTTP es seguro e idempotente.
 * Retorna true exclusivamente para GET, HEAD y OPTIONS.
 * Retorna false para POST, PUT, DELETE, PATCH.
 */
export function isSafeAndIdempotentMethod(method?: string): boolean {
  if (!method) return false;
  const normalized = method.trim().toLowerCase();
  return SAFE_HTTP_METHODS.includes(normalized as (typeof SAFE_HTTP_METHODS)[number]);
}

/**
 * Determina si un error HTTP o de red califica como recuperable y transitorio:
 * - Timeouts de red (ECONNABORTED o mensaje de timeout).
 * - Fallas de conexión sin respuesta del servidor (errores de red, DNS o socket).
 * - Respuestas de servidor temporalmente no disponible (502 Bad Gateway, 503 Service Unavailable, 504 Gateway Timeout, 429 Rate Limit).
 *
 * Errores de cliente (400, 401, 403, 404, 409, 422) NUNCA se reintentan.
 */
export function isRetryableError(error: AxiosError): boolean {
  // Una cancelación solicitada por el usuario nunca debe volver a disparar la petición.
  if (error.code === 'ERR_CANCELED' || error.name === 'CanceledError' || isCancel(error)) {
    return false;
  }

  // 1. Timeout de la petición
  if (
    error.code === 'ECONNABORTED' ||
    error.message?.toLowerCase().includes('timeout')
  ) {
    return true;
  }

  // 2. Falla de conexión a internet o backend inalcanzable (sin objeto response)
  if (!error.response) {
    return true;
  }

  // 3. Códigos de indisponibilidad temporal del servidor o Gateway
  const status = error.response.status;
  if (
    status === 502 || // Bad Gateway
    status === 503 || // Service Unavailable (ej. servidor reiniciando)
    status === 504 || // Gateway Timeout
    status === 429    // Too Many Requests (Rate limit transitorio)
  ) {
    return true;
  }

  // Errores de cliente o errores internos de aplicación (500) no son recuperables por reintento
  return false;
}

/**
 * Calcula el tiempo de espera con retroceso exponencial (Exponential Backoff):
 * Intento 1: baseDelay * 2^0 = baseDelay (ej. 1000ms)
 * Intento 2: baseDelay * 2^1 = baseDelay * 2 (ej. 2000ms)
 * Intento 3: baseDelay * 2^2 = baseDelay * 4 (ej. 4000ms)
 */
export function calculateBackoffDelay(
  retryCount: number,
  baseDelayMs: number = DEFAULT_RETRY_DELAY_MS
): number {
  const exponent = Math.max(0, retryCount - 1);
  return baseDelayMs * Math.pow(2, exponent);
}

/** Mayor espera individual que la app acepta; si el servidor pide más, se informa el error. */
export const MAX_RETRY_AFTER_MS = 30_000;

/** Plazo de la cadena segura, incluyendo transporte y esperas. */
export const RETRY_BUDGET_MS = 30_000;

/**
 * `Retry-After` (RFC 9110 §10.2.3): segundos enteros no negativos o fecha HTTP.
 * Devuelve milisegundos o `null` si el valor no es válido.
 */
export function parseRetryAfter(value: unknown, now: number = Date.now()): number | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    const seconds = Number(text);
    return Number.isSafeInteger(seconds * 1000) ? seconds * 1000 : null;
  }
  // Solo fechas con zona GMT (IMF-fixdate y formatos obsoletos admitidos).
  if (!/GMT$/.test(text)) return null;
  const at = Date.parse(text);
  return Number.isFinite(at) ? Math.max(0, at - now) : null;
}

function retryAfterOf(error: AxiosError): number | null {
  const headers = error.response?.headers as
    | { get?: (name: string) => unknown; [name: string]: unknown }
    | undefined;
  const raw = headers?.get?.('retry-after') ?? headers?.['retry-after'] ?? headers?.['Retry-After'];
  return parseRetryAfter(raw);
}

/**
 * Promesa de espera para el retroceso entre reintentos; una señal abortada
 * la interrumpe con `CanceledError`.
 */
export function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new CanceledError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new CanceledError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

/**
 * Registra el interceptor de reintentos en una instancia de Axios.
 *
 * POLÍTICA DE SEGURIDAD:
 * - Solo reintenta solicitudes con métodos seguros e idempotentes (GET, HEAD, OPTIONS).
 * - NUNCA reintenta solicitudes POST para evitar duplicidad de registros en la base de datos.
 * - Limita el número de reintentos mediante maxRetries con retroceso exponencial.
 */
export function attachRetryInterceptor(
  client: AxiosInstance,
  defaultOptions?: RetryConfig
): void {
  client.interceptors.request.use((request) => {
    const config = request as InternalAxiosRequestConfig & ApiRequestConfig;
    if (!isSafeAndIdempotentMethod(config.method) || config.retryConfig?.disableRetry) return config;
    config.__retryStartedAt ??= Date.now();
    const remaining = RETRY_BUDGET_MS - (Date.now() - config.__retryStartedAt);
    if (remaining <= 0) throw new AxiosError('Presupuesto temporal de consulta agotado.', 'ETIMEDOUT', config);
    config.timeout = Math.min(config.timeout || RETRY_BUDGET_MS, remaining);
    return config;
  });
  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const config = error.config as (InternalAxiosRequestConfig & ApiRequestConfig) | undefined;

      // Si no hay configuración disponible o el reintento fue desactivado explícitamente
      if (!config || config.retryConfig?.disableRetry) {
        return Promise.reject(error);
      }

      // REGLA 1: Solo reintentar si el método es seguro e idempotente
      if (!isSafeAndIdempotentMethod(config.method)) {
        return Promise.reject(error);
      }

      // REGLA 2: Solo reintentar ante fallos de red transitorios o indisponibilidad de servidor
      if (!isRetryableError(error)) {
        return Promise.reject(error);
      }

      const maxRetries =
        config.retryConfig?.maxRetries ??
        defaultOptions?.maxRetries ??
        DEFAULT_MAX_RETRIES;

      const baseDelay =
        config.retryConfig?.retryDelayMs ??
        defaultOptions?.retryDelayMs ??
        DEFAULT_RETRY_DELAY_MS;

      config.__retryCount = config.__retryCount ?? 0;

      // REGLA 3: No exceder el número máximo de reintentos permitidos
      if (config.__retryCount >= maxRetries) {
        return Promise.reject(error);
      }

      // REGLA 4: Retry-After manda sobre el retroceso local; si pide más de lo
      // aceptable o agota el presupuesto, no se reintenta antes de tiempo.
      const retryAfter = retryAfterOf(error);
      if (retryAfter !== null && retryAfter > MAX_RETRY_AFTER_MS) {
        return Promise.reject(error);
      }
      const delay = Math.max(
        calculateBackoffDelay(config.__retryCount + 1, baseDelay),
        retryAfter ?? 0
      );
      const waited = config.__retryWaitedMs ?? 0;
      const elapsed = config.__retryStartedAt === undefined ? 0 : Date.now() - config.__retryStartedAt;
      if (waited + delay > RETRY_BUDGET_MS || elapsed + delay >= RETRY_BUDGET_MS) {
        return Promise.reject(error);
      }

      config.__retryCount += 1;
      config.__retryWaitedMs = waited + delay;

      console.warn(
        '[Axios Retry] Reintentando operación segura',
        { ...safeErrorDiagnostic(error), retryCount: config.__retryCount, maxRetries, delayMs: delay }
      );

      // REGLA 5: una navegación o sesión que cancela la solicitud corta la espera.
      await sleep(delay, config.signal as AbortSignal | undefined);

      // Re-despachar la solicitud en la instancia del cliente
      return client(config);
    }
  );
}
