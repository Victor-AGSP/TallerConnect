import { CanceledError } from 'axios';
import { apiClient } from '@/services/api/client';
import { isCurrentSession, sessionGeneration } from './session-identity';

/** MS2/MS1: limite/desde, array y X-Total-Count. Offset no ofrece snapshot. */
export const MS2_PAGE_LIMIT = 100;
/** Solo se conserva para consumidores que elijan expresamente ese presupuesto. */
export const MS2_MAX_PAGES = 50;
/** Límites operacionales: alcanzarlos es un error, nunca un listado completo. */
export const LIST_MAX_PAGES = 1000;
export const LIST_MAX_ITEMS = 100_000;
export class ListTooLargeError extends Error {
  constructor() { super('No se pudo completar el listado dentro del presupuesto de consulta. Usa carga incremental o actualiza.'); this.name = 'ListTooLargeError'; }
}
export interface ArrayPage<T> { items: T[]; total: number | null; nextOffset: number; hasMore: boolean }
export function headerCount(headers: unknown, name: string): number | null {
  const record = headers as { get?: (name: string) => unknown; [name: string]: unknown };
  const raw = record?.get?.(name) ?? record?.[name.toLowerCase()] ?? record?.[name];
  if (raw === undefined || raw === null) return null;
  if (!/^\d+$/.test(String(raw)) || !Number.isSafeInteger(Number(raw))) throw new Error('Total de paginación incompatible.');
  return Number(raw);
}
function rowId(item: unknown): string {
  if (!item || typeof item !== 'object') throw new Error('Registro de página incompatible.');
  const row = item as Record<string, unknown>;
  const value = row.id ?? row.orden_id ?? row.vehiculo_id ?? row.solicitud_id;
  if ((typeof value !== 'string' || !value) && (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0)) throw new Error('Identificador de página incompatible.');
  return String(value);
}
/** Error de formato de página; cada servicio puede aportar su error de dominio. */
export type InvalidPageFactory = (message: string) => Error;

export async function readArrayPage<T>(
  url: string,
  offset = 0,
  limit = MS2_PAGE_LIMIT,
  signal?: AbortSignal,
  invalid: InvalidPageFactory = (message) => new Error(message),
): Promise<ArrayPage<T>> {
  if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Paginación inválida.');
  if (signal?.aborted) throw new CanceledError();
  const response = await apiClient.get<unknown>(url, { params: { limite: limit, desde: offset }, signal });
  if (!Array.isArray(response.data) || response.data.length > limit) throw invalid('Página incompatible: no se mostrará un listado parcial como completo.');
  let total: number | null;
  try {
    response.data.forEach(rowId);
    total = headerCount(response.headers, 'X-Total-Count');
  } catch (error: unknown) {
    throw invalid(error instanceof Error ? error.message : 'Página incompatible.');
  }
  const nextOffset = offset + response.data.length;
  if (total !== null && nextOffset > total) throw invalid('El total es inferior a las filas recibidas. Actualiza el listado.');
  if (total !== null && response.data.length === 0 && offset < total) throw new Error('El listado cambió o llegó una página incompleta. Actualiza.');
  // Con total, manda el total (una página corta no es el fin si quedan filas); sin él, una página llena.
  return { items: response.data as T[], total, nextOffset, hasMore: total !== null ? nextOffset < total : response.data.length === limit };
}

/**
 * Una página de servidor solo admite skip/limit/signal: un filtro local
 * reduciría las filas y el offset dejaría de avanzar por filas recibidas.
 */
export function assertServerPageParams(params: object): void {
  const extra = Object.entries(params).filter(([key, value]) => !['skip', 'limit', 'signal'].includes(key) && value !== undefined);
  if (extra.length) throw new Error('Los filtros locales no se combinan con la paginación del servidor.');
}

export interface AllPagesOptions {
  signal?: AbortSignal;
  maxPages?: number;
  /** Presupuesto total del barrido; al agotarse se informa, no se trunca. */
  budgetMs?: number;
  maxItems?: number;
  invalid?: InvalidPageFactory;
}

export async function getAllMs2Pages<T>(url: string, options: AllPagesOptions = {}): Promise<T[]> {
  const started = Date.now();
  const generation = sessionGeneration();
  const budgetMs = options.budgetMs ?? 30_000;
  const maxPages = options.maxPages ?? LIST_MAX_PAGES;
  const maxItems = options.maxItems ?? LIST_MAX_ITEMS;
  if (!Number.isFinite(budgetMs) || budgetMs <= 0 || !Number.isSafeInteger(maxPages) || maxPages <= 0 || !Number.isSafeInteger(maxItems) || maxItems <= 0) throw new Error('Presupuesto de paginación inválido.');
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options.signal?.aborted) throw new CanceledError();
  options.signal?.addEventListener('abort', abort, { once: true });
  let budgetExhausted = false;
  const timeout = setTimeout(() => { budgetExhausted = true; abort(); }, budgetMs);
  const items: T[] = [];
  const seen = new Set<string>();
  let offset = 0;
  let initialTotal: number | null | undefined;
  try {
    for (let pageNumber = 0; pageNumber < maxPages; pageNumber++) {
      if (!isCurrentSession(generation) || controller.signal.aborted) throw new CanceledError();
      if (Date.now() - started >= budgetMs) throw new ListTooLargeError();
      const page = await readArrayPage<T>(url, offset, MS2_PAGE_LIMIT, controller.signal, options.invalid);
      if (!isCurrentSession(generation) || controller.signal.aborted) throw new CanceledError();
      if (Date.now() - started >= budgetMs || items.length + page.items.length > maxItems) throw new ListTooLargeError();
      if (initialTotal === undefined) initialTotal = page.total;
      else if (page.total !== initialTotal) throw new Error('El total cambió entre páginas. Actualiza el listado; no hay snapshot.');
      let fresh = 0;
      for (const item of page.items) {
        const id = rowId(item);
        if (!seen.has(id)) { seen.add(id); items.push(item); fresh++; }
      }
      if (page.items.length && !fresh) throw new Error('El servidor repitió una página sin avance. Actualiza el listado.');
      if (!page.hasMore) return items;
      offset = page.nextOffset; // Avanza por filas recibidas, nunca por filas únicas.
    }
    throw new ListTooLargeError();
  } catch (error: unknown) {
    // Un presupuesto agotado no es una cancelación del usuario: debe verse.
    if (budgetExhausted && !options.signal?.aborted) throw new ListTooLargeError();
    throw error;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abort);
  }
}
