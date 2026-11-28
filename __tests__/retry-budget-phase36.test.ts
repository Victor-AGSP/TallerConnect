import { AxiosError, create } from 'axios';
import { attachRetryInterceptor } from '@/services/api/retry';

afterEach(() => jest.restoreAllMocks());

it('cuenta el transporte y la espera dentro del plazo global', async () => {
  let clock = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  const calls: number[] = [];
  const client = create({ timeout: 15000, adapter: async (config) => {
    calls.push(clock); clock += 29_500;
    throw new AxiosError('503', 'ERR_BAD_RESPONSE', config, null, { status: 503, statusText: '', headers: {}, data: {}, config });
  } });
  attachRetryInterceptor(client);
  await expect(client.get('/ordenes')).rejects.toMatchObject({ response: { status: 503 } });
  expect(calls).toHaveLength(1);
});

it('reduce el timeout del reenvío al tiempo restante', async () => {
  let clock = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const timeouts: (number | undefined)[] = [];
  const client = create({ timeout: 15000, adapter: async (config) => {
    timeouts.push(config.timeout);
    if (timeouts.length > 1) return { config, status: 200, statusText: '', headers: {}, data: {} };
    clock += 25_000;
    throw new AxiosError('503', 'ERR_BAD_RESPONSE', config, null, { status: 503, statusText: '', headers: {}, data: {}, config });
  } });
  attachRetryInterceptor(client, { retryDelayMs: 1 });
  await expect(client.get('/ordenes')).resolves.toMatchObject({ status: 200 });
  expect(timeouts[1]).toBeLessThanOrEqual(5000);
});
