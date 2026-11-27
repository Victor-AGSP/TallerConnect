import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { apiClient } from '@/services/api/client';
import { attachRetryInterceptor, parseRetryAfter } from '@/services/api/retry';
import { buildBudgetQueryParams } from '@/services/budgets.service';
import { stockService } from '@/services/inventory.service';
import { orderLifecycleService } from '@/services/order-lifecycle.service';
import { RealOrderAdapter } from '@/services/orders.service';
import { buildPartQueryParams } from '@/services/parts.service';

/**
 * Bloque F: CODEX-15 (Retry-After) y CODEX-17 (precisión de identificadores).
 */

const NOW = Date.parse('2026-11-27T12:00:00Z');

describe('parseRetryAfter', () => {
  it.each([
    ['0', 0],
    ['3', 3000],
    ['120', 120_000],
    ['Fri, 27 Nov 2026 12:00:05 GMT', 5000],
    // Una fecha pasada no obliga a esperar.
    ['Fri, 27 Nov 2026 11:59:00 GMT', 0],
  ])('interpreta %p', (value, expected) => {
    expect(parseRetryAfter(value, NOW)).toBe(expected);
  });

  it.each([undefined, null, '', ' ', '-1', '1.5', '3s', 'mañana', '9'.repeat(400)])(
    'ignora el valor inválido %p',
    (value) => {
      expect(parseRetryAfter(value, NOW)).toBeNull();
    },
  );
});

describe('reintento con Retry-After', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function clientReplying(statuses: number[], headers: Record<string, string> = {}, method = 'get') {
    const calls: number[] = [];
    const client = axios.create({
      adapter: async (config: InternalAxiosRequestConfig) => {
        calls.push(Date.now());
        const status = statuses.shift() ?? 200;
        if (status === 200) return { status, statusText: 'OK', headers: {}, data: { ok: true }, config };
        const error = new AxiosError('fallo', 'ERR_BAD_RESPONSE', config, null, {
          status, statusText: '', headers, data: {}, config,
        });
        throw error;
      },
    });
    attachRetryInterceptor(client, { retryDelayMs: 10 });
    const request = method === 'get' ? client.get('/ordenes') : client.post('/ordenes', {});
    return { calls, request };
  }

  it.each([429, 503])('espera los segundos pedidos por el servidor ante %i', async (status) => {
    const { calls, request } = clientReplying([status], { 'retry-after': '3' });
    await jest.advanceTimersByTimeAsync(2999);
    expect(calls).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(request).resolves.toMatchObject({ status: 200 });
    expect(calls[1] - calls[0]).toBe(3000);
  });

  it('respeta una fecha HTTP', async () => {
    const { calls, request } = clientReplying([503], { 'retry-after': 'Fri, 27 Nov 2026 12:00:04 GMT' });
    await jest.advanceTimersByTimeAsync(4000);
    await expect(request).resolves.toMatchObject({ status: 200 });
    expect(calls[1] - calls[0]).toBe(4000);
  });

  it('un valor inválido usa el retroceso local', async () => {
    const { calls, request } = clientReplying([503], { 'retry-after': 'pronto' });
    await jest.advanceTimersByTimeAsync(10);
    await expect(request).resolves.toMatchObject({ status: 200 });
    expect(calls[1] - calls[0]).toBe(10);
  });

  it('una espera superior al límite no se acorta: se informa el error sin reintentar', async () => {
    const { calls, request } = clientReplying([503], { 'retry-after': '600' });
    const settled = expect(request).rejects.toMatchObject({ response: { status: 503 } });
    await jest.advanceTimersByTimeAsync(0);
    await settled;
    expect(calls).toHaveLength(1);
  });

  it('el presupuesto total de espera corta la cadena de reintentos', async () => {
    // 20 s + 20 s excedería el presupuesto de 30 s: solo se permite el primero.
    const { calls, request } = clientReplying([503, 503, 503], { 'retry-after': '20' });
    const settled = expect(request).rejects.toMatchObject({ response: { status: 503 } });
    await jest.advanceTimersByTimeAsync(20_000);
    await settled;
    expect(calls).toHaveLength(2);
  });

  it('no supera dos reintentos aunque el servidor pida esperas cortas', async () => {
    const { calls, request } = clientReplying([503, 503, 503, 503], { 'retry-after': '1' });
    const settled = expect(request).rejects.toMatchObject({ response: { status: 503 } });
    await jest.advanceTimersByTimeAsync(5000);
    await settled;
    expect(calls).toHaveLength(3);
  });

  it('una escritura no se reintenta aunque traiga Retry-After', async () => {
    const { calls, request } = clientReplying([503], { 'retry-after': '1' }, 'post');
    const settled = expect(request).rejects.toMatchObject({ response: { status: 503 } });
    await jest.advanceTimersByTimeAsync(5000);
    await settled;
    expect(calls).toHaveLength(1);
  });

  it('la cancelación durante la espera detiene el reintento', async () => {
    const controller = new AbortController();
    const calls: number[] = [];
    const client = axios.create({
      adapter: async (config) => {
        calls.push(Date.now());
        throw new AxiosError('fallo', 'ERR_BAD_RESPONSE', config, null, {
          status: 503, statusText: '', headers: { 'retry-after': '5' }, data: {}, config,
        });
      },
    });
    attachRetryInterceptor(client, { retryDelayMs: 10 });
    const request = client.get('/ordenes', { signal: controller.signal });
    const settled = expect(request).rejects.toBeTruthy();
    await jest.advanceTimersByTimeAsync(1000);
    controller.abort();
    await jest.advanceTimersByTimeAsync(10_000);
    await settled;
    expect(calls).toHaveLength(1);
  });
});

describe('identificadores sin pérdida de precisión (CODEX-17)', () => {
  const originalAdapter = apiClient.defaults.adapter;
  let urls: string[];
  beforeEach(() => {
    urls = [];
    apiClient.defaults.adapter = async (config) => {
      urls.push(String(config.url));
      return { status: 200, statusText: '', headers: {}, config, data: {} };
    };
  });
  afterEach(() => { apiClient.defaults.adapter = originalAdapter; });

  const unsafe = ['9007199254740992', '9007199254740993', '1'.repeat(30)];

  it('acepta MAX_SAFE_INTEGER sin alterarlo', async () => {
    await stockService.getStock(String(Number.MAX_SAFE_INTEGER)).catch(() => undefined);
    expect(urls[0]).toBe(`/inventario/stock/${Number.MAX_SAFE_INTEGER}`);
  });

  it.each(unsafe)('el stock rechaza %s sin consultar otro repuesto', async (id) => {
    await expect(stockService.getStock(id)).rejects.toThrow();
    expect(urls).toHaveLength(0);
  });

  it.each(unsafe)('la entrega rechaza la orden %s sin enviar la solicitud', async (id) => {
    await expect(orderLifecycleService.registerDelivery(id)).rejects.toThrow();
    expect(urls).toHaveLength(0);
  });

  it.each(unsafe)('la asignación rechaza el mecánico %s antes de construir la solicitud', async (id) => {
    let threw = false;
    try {
      await orderLifecycleService.assignMechanic('31', id).catch(() => undefined);
    } catch {
      threw = true;
    }
    expect(threw).toBe(true);
    expect(urls).toHaveLength(0);
  });

  it('la asignación real no convierte un mecánico inválido en otro valor', async () => {
    await expect(new RealOrderAdapter().assignMechanic('31', { mecanico_id: '9007199254740993' })).rejects.toThrow();
    await expect(new RealOrderAdapter().assignMechanic('31', { mecanico_id: 'mec-7' })).rejects.toThrow();
    expect(urls).toHaveLength(0);
  });

  it.each([['ot-00124'], ['ab12cd3'], ['9007199254740993'], ['0']])(
    'el filtro de presupuestos no extrae dígitos de %p ni lo descarta en silencio',
    (orderId) => {
      expect(() => buildBudgetQueryParams({ orderId })).toThrow();
    },
  );

  it.each([['prov-3'], ['9007199254740993']])('el filtro de repuestos rechaza el proveedor %p', (providerId) => {
    expect(() => buildPartQueryParams({ providerId })).toThrow();
  });

  it('los filtros válidos se conservan exactos', () => {
    expect(buildBudgetQueryParams({ orderId: '124' })).toEqual({ orden_id: 124 });
    expect(buildPartQueryParams({ providerId: String(Number.MAX_SAFE_INTEGER) })).toMatchObject({ proveedor_id: Number.MAX_SAFE_INTEGER });
  });
});
