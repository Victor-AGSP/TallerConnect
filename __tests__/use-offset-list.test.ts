import { act, cleanup, renderHook, waitFor } from '../test-utils';
import { useOffsetList } from '@/hooks/useOffsetList';

/**
 * Listado bajo demanda (limite/desde) usado por órdenes y vehículos.
 * Página de 2 filas para expresar fronteras sin miles de registros.
 */

type Row = { id: string };
const rows = (...ids: number[]): Row[] => ids.map((id) => ({ id: String(id) }));

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => cleanup());

it('avanza por filas recibidas y deduplica solo al presentar', async () => {
  const load = jest.fn<Promise<Row[]>, [number, AbortSignal]>()
    .mockResolvedValueOnce(rows(1, 2))
    // Una inserción desplazó la lista: la página repite la fila 2.
    .mockResolvedValueOnce(rows(2, 3))
    .mockResolvedValueOnce(rows(4));
  const { result } = await renderHook(() => useOffsetList(load, 2));
  await waitFor(() => expect(result.current.items).toHaveLength(2));

  await act(() => result.current.loadMore());
  expect(result.current.items.map((r) => r.id)).toEqual(['1', '2', '3']);
  expect(result.current.hasMore).toBe(true);

  await act(() => result.current.loadMore());
  expect(load.mock.calls.map(([offset]) => offset)).toEqual([0, 2, 4]);
  expect(result.current.items.map((r) => r.id)).toEqual(['1', '2', '3', '4']);
  expect(result.current.hasMore).toBe(false);
});

it('no inicia una segunda página mientras otra está en curso', async () => {
  const page = deferred<Row[]>();
  const load = jest.fn<Promise<Row[]>, [number, AbortSignal]>()
    .mockResolvedValueOnce(rows(1, 2))
    .mockReturnValueOnce(page.promise);
  const { result } = await renderHook(() => useOffsetList(load, 2));
  await waitFor(() => expect(result.current.hasMore).toBe(true));

  await act(async () => {
    void result.current.loadMore();
    void result.current.loadMore();
  });
  expect(load).toHaveBeenCalledTimes(2);
  await act(async () => page.resolve(rows(3)));
  expect(result.current.items).toHaveLength(3);
});

it('una actualización cancela la página pendiente y descarta su respuesta tardía', async () => {
  const late = deferred<Row[]>();
  const load = jest.fn<Promise<Row[]>, [number, AbortSignal]>()
    .mockResolvedValueOnce(rows(1, 2))
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce(rows(1, 2));
  const { result } = await renderHook(() => useOffsetList(load, 2));
  await waitFor(() => expect(result.current.hasMore).toBe(true));

  await act(async () => { void result.current.loadMore(); });
  const pendingSignal = load.mock.calls[1][1];
  await act(() => result.current.refresh());
  expect(pendingSignal.aborted).toBe(true);
  expect(load.mock.calls[2][0]).toBe(0);

  await act(async () => late.resolve(rows(9)));
  expect(result.current.items.map((r) => r.id)).toEqual(['1', '2']);
  expect(result.current.loading).toBe(false);
});

it('un error intermedio conserva lo cargado y reintenta el mismo offset', async () => {
  const load = jest.fn<Promise<Row[]>, [number, AbortSignal]>()
    .mockResolvedValueOnce(rows(1, 2))
    .mockRejectedValueOnce(new Error('El total cambió entre páginas.'))
    .mockResolvedValueOnce(rows(3));
  const { result } = await renderHook(() => useOffsetList(load, 2));
  await waitFor(() => expect(result.current.hasMore).toBe(true));

  await act(() => result.current.loadMore());
  expect(result.current.error).toBe('El total cambió entre páginas.');
  expect(result.current.items).toHaveLength(2);

  await act(() => result.current.loadMore());
  expect(load.mock.calls.map(([offset]) => offset)).toEqual([0, 2, 2]);
  expect(result.current.error).toBeNull();
  expect(result.current.items).toHaveLength(3);
});

it('rechaza una página incompatible sin presentarla como listado', async () => {
  const load = jest.fn<Promise<Row[]>, [number, AbortSignal]>()
    .mockResolvedValueOnce({ items: [] } as unknown as Row[]);
  const { result } = await renderHook(() => useOffsetList(load, 2));
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current.error).toMatch(/incompatible/);
  expect(result.current.items).toEqual([]);
  expect(result.current.hasMore).toBe(false);
});

it('un cambio de consulta cancela la anterior y descarta sus filas', async () => {
  const stale = deferred<Row[]>();
  const next = deferred<Row[]>();
  const first = jest.fn<Promise<Row[]>, [number, AbortSignal]>()
    .mockResolvedValueOnce(rows(1, 2))
    .mockReturnValueOnce(stale.promise);
  const second = jest.fn<Promise<Row[]>, [number, AbortSignal]>().mockReturnValueOnce(next.promise);
  type Load = (offset: number, signal: AbortSignal) => Promise<Row[]>;
  const { result, rerender } = await renderHook(
    ({ load }: { load: Load }) => useOffsetList(load, 2),
    { initialProps: { load: first as Load } },
  );
  await waitFor(() => expect(result.current.hasMore).toBe(true));
  await act(async () => { void result.current.loadMore(); });

  await rerender({ load: second });
  expect(first.mock.calls[1][1].aborted).toBe(true);
  // Mientras carga la nueva consulta no se muestran filas de la anterior.
  expect(result.current.items).toEqual([]);
  expect(result.current.hasMore).toBe(false);
  expect(second.mock.calls[0][0]).toBe(0);

  await act(async () => stale.resolve(rows(3)));
  await act(async () => next.resolve(rows(7)));
  expect(result.current.items.map((r) => r.id)).toEqual(['7']);
});

it('al desmontar cancela la solicitud en curso', async () => {
  const page = deferred<Row[]>();
  const load = jest.fn<Promise<Row[]>, [number, AbortSignal]>().mockReturnValueOnce(page.promise);
  const { unmount } = await renderHook(() => useOffsetList(load, 2));
  await act(async () => unmount());
  expect(load.mock.calls[0][1].aborted).toBe(true);
  await act(async () => page.resolve(rows(1)));
});
