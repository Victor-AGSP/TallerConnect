import { useCallback, useEffect, useRef, useState } from 'react';
import { LIST_MAX_ITEMS, type ArrayPage } from '@/services/api/pagination';
import { isCurrentSession, sessionGeneration } from '@/services/api/session-identity';
import { useAuthStore } from '@/stores/authStore';

export interface OffsetListResult<T> {
  items: T[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  refresh: () => Promise<void>;
  loadMore: () => Promise<void>;
}

/**
 * Listado bajo demanda sobre `limite`/`desde`.
 *
 * - El offset avanza por filas recibidas; los duplicados (el offset del backend
 *   no ofrece snapshot) solo se descartan al presentar, por `id`.
 * - Una sola solicitud a la vez: `loadMore` se ignora con otra en curso; una
 *   actualización cancela la página pendiente y vuelve a la primera.
 * - Un cambio de `loadPage` (otro rol o consulta) cancela lo pendiente y
 *   descarta las filas del listado anterior.
 * - Un error conserva lo cargado y el offset, para reintentar la misma página.
 * - Al desmontar se cancela la solicitud y no se actualiza el estado.
 *
 * `loadPage` debe devolver exactamente las filas de la página del servidor
 * (sin filtros locales): una página llena indica que puede haber más.
 */
export function useOffsetList<T extends { id: string }>(
  loadPage: (offset: number, signal: AbortSignal) => Promise<T[] | ArrayPage<T>>,
  pageSize = 100,
): OffsetListResult<T> {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const offset = useRef(0);
  const flight = useRef<AbortController | null>(null);
  const loader = useRef(loadPage);
  const token = useAuthStore((state) => state.token);
  const userId = useAuthStore((state) => state.user?.id);
  const owner = useRef({ token, userId });
  const total = useRef<number | null | undefined>(undefined);
  const visible = useRef<T[]>([]);
  const canLoadMore = useRef(false);

  const run = useCallback(
    async (more: boolean) => {
      if (more && (flight.current || !canLoadMore.current)) return;
      flight.current?.abort();
      const controller = new AbortController();
      flight.current = controller;

      if (loader.current !== loadPage || owner.current.token !== token || owner.current.userId !== userId) {
        loader.current = loadPage;
        owner.current = { token, userId };
        offset.current = 0;
        setItems([]);
        setHasMore(false);
        visible.current = [];
        canLoadMore.current = false;
      }
      if (!more) total.current = undefined;
      const generation = sessionGeneration();
      const from = more ? offset.current : 0;
      setLoading(true);
      setError(null);

      try {
        const page = await loadPage(from, controller.signal);
        if (controller.signal.aborted || flight.current !== controller || !isCurrentSession(generation)) return;
        if (!Array.isArray(page) && (!page || typeof page.hasMore !== 'boolean' ||
          (page.total !== null && (!Number.isSafeInteger(page.total) || page.total < 0)) ||
          !Array.isArray(page.items) || page.nextOffset !== from + page.items.length ||
          (page.total !== null && (page.nextOffset > page.total || page.hasMore !== (page.nextOffset < page.total))))) {
          throw new Error('El servidor devolvió una página incompatible.');
        }
        const rows = Array.isArray(page) ? page : page.items;
        if (!Array.isArray(rows) || rows.length > pageSize) {
          throw new Error('El servidor devolvió una página incompatible.');
        }
        const nextTotal = Array.isArray(page) ? null : page.total;
        if (total.current !== undefined && total.current !== nextTotal) throw new Error('El total cambió entre páginas. Actualiza; no hay snapshot.');
        const current = more ? visible.current : [];
        const merged = mergeById(current, rows);
        if (more && rows.length > 0 && merged.length === current.length) {
          canLoadMore.current = false;
          setHasMore(false);
          throw new Error('El servidor repitió una página sin avance. Actualiza el listado.');
        }
        if (from + rows.length > LIST_MAX_ITEMS) {
          canLoadMore.current = false;
          setHasMore(false);
          throw new Error('Se alcanzó el límite operacional del listado. La carga está incompleta.');
        }
        total.current = nextTotal;
        offset.current = from + rows.length;
        visible.current = merged;
        canLoadMore.current = Array.isArray(page) ? rows.length === pageSize : page.hasMore;
        setItems(merged);
        setHasMore(canLoadMore.current);
      } catch (caught: unknown) {
        if (controller.signal.aborted || flight.current !== controller || !isCurrentSession(generation)) return;
        setError(caught instanceof Error ? caught.message : 'No se pudo completar la carga.');
      } finally {
        if (flight.current === controller) {
          flight.current = null;
          setLoading(false);
        }
      }
    },
    [loadPage, pageSize, token, userId],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => { if (active) void run(false); });
    return () => {
      active = false;
      flight.current?.abort();
      flight.current = null;
    };
  }, [run]);

  const refresh = useCallback(() => run(false), [run]);
  const loadMore = useCallback(() => run(true), [run]);

  return { items, loading, error, hasMore, refresh, loadMore };
}

function mergeById<T extends { id: string }>(current: T[], rows: T[]): T[] {
  const seen = new Set(current.map((item) => item.id));
  const merged = [...current];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    merged.push(row);
  }
  return merged;
}
