import { useCallback, useRef, useState } from 'react';

import type { PagedList } from '@/models/parts.model';
import { LIST_MAX_ITEMS } from '@/services/api/pagination';

export interface LoadMoreResult<T> {
  /** Primera página seguida de las páginas posteriores, sin duplicados. */
  items: T[];

  /** Total informado por la última página recibida. */
  total: number;

  /** Quedan registros en el servidor por consultar. */
  hasMore: boolean;

  isLoadingMore: boolean;
  loadMoreError: string | null;

  /** Consulta la página siguiente; se ignora si ya hay una en curso. */
  loadMore: () => Promise<void>;
}

/** Páginas posteriores acumuladas sobre una primera página concreta. */
interface ExtraPages<T> {
  source: PagedList<T> | null;
  extra: T[];
  received: number;
  latestTotal: number | null;
  exhausted: boolean;
  isLoadingMore: boolean;
  loadMoreError: string | null;
}

function emptyPages<T>(source: PagedList<T> | null): ExtraPages<T> {
  return {
    source,
    extra: [],
    received: 0,
    latestTotal: null,
    exhausted: false,
    isLoadingMore: false,
    loadMoreError: null,
  };
}

/**
 * Carga incremental sobre un listado paginado del MS3 (`desde`/`limite`).
 *
 * `firstPage` es la página que entrega `useDataQuery`: cuando cambia (carga
 * inicial, actualización o reintento) se descartan las páginas posteriores,
 * incluida una respuesta que llegue tarde. La siguiente página se pide desde
 * la cantidad de filas recibidas (incluidos duplicados), y los repetidos (el inventario puede
 * cambiar entre consultas) se descartan por `id`.
 */
export function useLoadMore<T extends { id: string }>(
  firstPage: PagedList<T> | null,
  loadPage: ((offset: number) => Promise<PagedList<T>>) | undefined,
  fallbackErrorMessage: string,
): LoadMoreResult<T> {
  const [stored, setStored] = useState<ExtraPages<T>>(() => emptyPages(firstPage));
  // El acumulado solo vale para la primera página con la que se construyó.
  const pages = stored.source === firstPage ? stored : emptyPages(firstPage);

  const inFlightFor = useRef<PagedList<T> | null>(null);

  const items = firstPage ? mergeById(firstPage.items, pages.extra) : [];
  const total = pages.latestTotal ?? firstPage?.total ?? 0;
  const hasMore =
    Boolean(firstPage && loadPage) && !pages.exhausted && (firstPage?.items.length ?? 0) + pages.received < total;

  const loadMore = useCallback(async () => {
    if (!loadPage || !firstPage || !hasMore || inFlightFor.current === firstPage) return;
    const source = firstPage;
    inFlightFor.current = source;

    const known = mergeById(source.items, pages.extra);
    setStored({ ...pages, isLoadingMore: true, loadMoreError: null });

    // Solo se aplica si la primera página sigue siendo la misma.
    const update = (change: (current: ExtraPages<T>) => ExtraPages<T>) =>
      setStored((current) => (current.source === source ? change(current) : current));

    try {
      const page = await loadPage(source.items.length + pages.received);
      if (!Array.isArray(page.items) || !Number.isSafeInteger(page.total) || page.total < 0) throw new Error('Página incompatible.');
      if (!page.items.length && page.total > source.items.length + pages.received) throw new Error('Página incompleta. Actualiza el listado.');
      const knownIds = new Set(known.map((item) => item.id));
      const fresh = page.items.filter((item) => !knownIds.has(item.id));
      if ((page.items.length > 0 && fresh.length === 0) || source.items.length + pages.received + page.items.length > LIST_MAX_ITEMS) {
        update((current) => ({ ...current, exhausted: true }));
        throw new Error(fresh.length === 0 ? 'El servidor repitió una página sin avance. Actualiza el listado.' : 'Se alcanzó el límite operacional. La carga está incompleta.');
      }

      update((current) => ({
        ...current,
        extra: [...current.extra, ...fresh],
        received: current.received + page.items.length,
        latestTotal: page.total,
        // Solo una página vacía agota la consulta; duplicados no alteran offset.
        exhausted: page.items.length === 0,
        isLoadingMore: false,
      }));
    } catch (error: unknown) {
      update((current) => ({
        ...current,
        isLoadingMore: false,
        loadMoreError:
          error instanceof Error && error.message ? error.message : fallbackErrorMessage,
      }));
    } finally {
      if (inFlightFor.current === source) inFlightFor.current = null;
    }
  }, [fallbackErrorMessage, firstPage, hasMore, loadPage, pages]);

  return {
    items,
    total,
    hasMore,
    isLoadingMore: pages.isLoadingMore,
    loadMoreError: pages.loadMoreError,
    loadMore,
  };
}

function mergeById<T extends { id: string }>(first: T[], extra: T[]): T[] {
  const seen = new Set<string>();
  return [...first,...extra].filter((item) => { if (seen.has(item.id)) return false; seen.add(item.id); return true; });
}
