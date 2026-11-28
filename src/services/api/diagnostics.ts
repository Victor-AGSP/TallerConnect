/** Datos permitidos para diagnóstico. Nunca copiar un error, config o payload completo. */
export interface SafeErrorDiagnostic {
  type: string;
  code?: string;
  status?: number;
  domain?: string;
  method?: string;
  target?: string;
  isNetworkError?: boolean;
  isTimeout?: boolean;
}

const ERROR_TYPES = new Set([
  'Error', 'AxiosError', 'CanceledError', 'ServiceError', 'StorageError',
  'InvalidOrderResponseError', 'InvalidEvidenceResponseError', 'MediaPermissionError',
]);
const METHODS = new Set(['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'PATCH', 'DELETE']);
const DOMAINS = new Set(['vehicles', 'orders', 'budgets', 'parts', 'providers', 'evidences', 'notifications']);
const TRANSPORT_CODES = new Set([
  'ERR_NETWORK', 'ERR_BAD_RESPONSE', 'ERR_BAD_REQUEST', 'ERR_CANCELED',
  'ECONNABORTED', 'ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN',
  'SERVICE_ERROR', 'STORAGE_ERROR',
]);
const DOMAIN_CODE = /^(?:VEHICLE|ORDER|BUDGET|PART|PROVIDER|EVIDENCE|NOTIFICATION)_(?:SERVICE_ERROR|UNAUTHORIZED|FORBIDDEN|NOT_FOUND|CONFLICT|VALIDATION_ERROR|SERVER_ERROR|TIMEOUT|NETWORK_ERROR|INVALID_RESPONSE|COORDINATION_ERROR|STORAGE_UNAVAILABLE)$/;

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : undefined;
}

/** Elimina query, fragmento y credenciales; también sirve para rutas relativas sin base. */
export function safeHttpTarget(baseURL = '', path = ''): string {
  try {
    if (!baseURL && path.startsWith('/') && !path.startsWith('//')) {
      return path.split(/[?#]/, 1)[0];
    }
    const absolute = /^https?:\/\//i.test(path)
      ? path
      : `${baseURL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
    const url = new URL(absolute);
    if (!['http:', 'https:'].includes(url.protocol)) return '[destino no disponible]';
    return `${url.origin}${url.pathname}`;
  } catch {
    return '[destino no disponible]';
  }
}

/**
 * Lista permitida, sin mensajes libres ni recorrido de objetos anidados.
 * originalError solo aporta metadatos de transporte; permanece privado para recuperación.
 * Los nombres/códigos desconocidos tampoco se imprimen: pueden contener texto sensible.
 */
export function safeErrorDiagnostic(error: unknown): SafeErrorDiagnostic {
  const source = record(error);
  const original = record(source?.originalError);
  const transport = original ?? source;
  const config = record(transport?.config);
  const response = record(transport?.response);
  const result: SafeErrorDiagnostic = {
    type: typeof source?.name === 'string' && ERROR_TYPES.has(source.name)
      ? source.name : transport?.isAxiosError === true ? 'AxiosError' : 'Error',
  };
  const code = source?.code ?? transport?.code;
  if (typeof code === 'string' && (TRANSPORT_CODES.has(code) || DOMAIN_CODE.test(code))) result.code = code;
  const status = source?.status ?? response?.status;
  if (typeof status === 'number' && Number.isInteger(status) && status >= 100 && status <= 599) result.status = status;
  if (typeof source?.domain === 'string' && DOMAINS.has(source.domain)) result.domain = source.domain;
  const method = typeof config?.method === 'string' ? config.method.toUpperCase() : '';
  if (METHODS.has(method)) result.method = method;
  if (typeof config?.url === 'string') {
    result.target = safeHttpTarget(typeof config.baseURL === 'string' ? config.baseURL : '', config.url);
  }
  if (typeof source?.isNetworkError === 'boolean') result.isNetworkError = source.isNetworkError;
  if (typeof source?.isTimeout === 'boolean') result.isTimeout = source.isTimeout;
  return result;
}
