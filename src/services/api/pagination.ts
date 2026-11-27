import { apiClient } from '@/services/api/client';

/**
 * Listados de MS2 (`/vehiculos`, `/vehiculos/asignados`, `/ordenes`) paginan
 * con `limite` (máx. 100, por defecto 50) y `desde`, y responden un arreglo
 * sin total. Sin estos parámetros el backend entrega solo los primeros 50.
 * Las vistas filtran y resumen en el cliente (el contrato no ofrece filtros
 * por estado o búsqueda), por lo que se recorren todas las páginas.
 */
export const MS2_PAGE_LIMIT = 100;

/** Tope defensivo: más allá se informa un error en vez de truncar en silencio. */
export const MS2_MAX_PAGES = 50;

export class ListTooLargeError extends Error {
  constructor() {
    super(
      `El listado supera los ${MS2_PAGE_LIMIT * MS2_MAX_PAGES} registros que la aplicación puede mostrar.`,
    );
    this.name = 'ListTooLargeError';
  }
}

/**
 * Recorre `desde = 0, 100, 200...` hasta recibir una página incompleta. Si una
 * respuesta no es un arreglo se devuelve tal cual para que el mapper informe
 * el formato inválido.
 */
export async function getAllMs2Pages<T>(url: string): Promise<T[] | unknown> {
  const items: T[] = [];

  for (let page = 0; page < MS2_MAX_PAGES; page += 1) {
    const response = await apiClient.get<T[]>(url, {
      params: { limite: MS2_PAGE_LIMIT, desde: page * MS2_PAGE_LIMIT },
    });
    const data: unknown = response.data;
    if (!Array.isArray(data)) return page === 0 ? data : items;

    items.push(...(data as T[]));
    if (data.length < MS2_PAGE_LIMIT) return items;
  }

  throw new ListTooLargeError();
}
