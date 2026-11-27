import { useCallback, useEffect, useRef, useState } from 'react';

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
  loadPage: (offset: number, signal: AbortSignal) => Promise<T[]>,
  pageSize = 100,
): OffsetListResult<T> {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const offset = useRef(0);
  const flight = useRef<AbortController | null>(null);
  const loader = useRef(loadPage);

  const run = useCallback(
    async (more: boolean) => {
      if (more && flight.current) return;
      flight.current?.abort();
      const controller = new AbortController();
      flight.current = controller;

      if (loader.current !== loadPage) {
        loader.current = loadPage;
        offset.current = 0;
        setItems([]);
        setHasMore(false);
      }
      const from = more ? offset.current : 0;
      setLoading(true);
      setError(null);

      try {
        const rows = await loadPage(from, controller.signal);
        if (controller.signal.aborted || flight.current !== controller) return;
        if (!Array.isArray(rows) || rows.length > pageSize) {
          throw new Error('El servidor devolvió una página incompatible.');
        }
        offset.current = from + rows.length;
        setItems((current) => mergeById(more ? current : [], rows));
        setHasMore(rows.length === pageSize);
      } catch (caught: unknown) {
        if (controller.signal.aborted || flight.current !== controller) return;
        setError(caught instanceof Error ? caught.message : 'No se pudo completar la carga.');
      } finally {
        if (flight.current === controller) {
          flight.current = null;
          setLoading(false);
        }
      }
    },
    [loadPage, pageSize],
  );

  useEffect(() => {
    void run(false);
    return () => {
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
