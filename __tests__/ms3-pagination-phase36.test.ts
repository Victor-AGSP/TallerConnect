import { act, cleanup, renderHook } from '../test-utils';
import { useLoadMore } from '@/hooks/useLoadMore';

afterEach(cleanup);
it('una página repetida de MS3 no se anuncia como listado completo', async () => {
  const page = { items: [{ id: '1' }, { id: '2' }], total: 4 };
  const load = jest.fn().mockResolvedValue(page);
  const { result } = await renderHook(() => useLoadMore(page, load, 'Error QA'));
  await act(() => result.current.loadMore());
  expect(result.current.loadMoreError).toMatch(/sin avance|repitió/);
  expect(result.current.items).toHaveLength(2);
  expect(result.current.hasMore).toBe(false);
  await act(() => result.current.loadMore());
  expect(load).toHaveBeenCalledTimes(1);
});
