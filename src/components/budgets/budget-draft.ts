import type { BudgetItemInputDto } from '@/dto/budget.dto';
import type { BudgetItem, BudgetItemType } from '@/models/budget.model';

/**
 * Borrador local de los ítems de una versión de presupuesto (MS3) y sus
 * validaciones según `ItemEntrada` / `ItemsVersion`:
 * - descripción de 1 a 200 caracteres;
 * - cantidad > 0 con hasta 8 enteros y 2 decimales;
 * - precio unitario >= 0 con hasta 10 enteros y 2 decimales (por defecto 0);
 * - como máximo 100 ítems.
 * Los repuestos vinculados al inventario (`repuesto_id`) se piden en unidades
 * enteras porque la reserva y la disponibilidad las cuentan así
 * (`ItemRequerido.cantidad` y `RepuestoReservado.cantidad` son enteros).
 */
export const BUDGET_MAX_ITEMS = 100;
export const BUDGET_DESCRIPTION_MAX_LENGTH = 200;

export interface DraftItem {
  /** Clave local estable para la lista; no se envía al backend. */
  key: string;
  type: BudgetItemType;
  description: string;
  partId: string | null;
  providerName: string | null;
  quantity: string;
  unitPrice: string;
}

export type DraftErrors = Record<string, string>;

const QUANTITY_PATTERN = /^\d{1,8}(\.\d{1,2})?$/;
const PRICE_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

/** Acepta coma decimal y quita espacios. */
export function normalizeDecimal(value: string): string {
  return value.trim().replace(',', '.');
}

/** Representación compacta de un decimal del MS3 ("2.00" → "2"). */
function compactDecimal(value: string): string {
  const number = Number(value);
  return value.trim() !== '' && Number.isFinite(number) ? String(number) : value;
}

let keySequence = 0;
export function nextDraftKey(): string {
  keySequence += 1;
  return `draft-${keySequence}`;
}

export function toDraftItems(items: BudgetItem[]): DraftItem[] {
  return items.map((item) => ({
    key: `item-${item.id}`,
    type: item.type,
    description: item.description,
    partId: item.partId,
    providerName: item.supplierName ?? item.providerName ?? null,
    quantity: compactDecimal(item.quantity),
    unitPrice: compactDecimal(item.unitPrice),
  }));
}

/** Subtotal de un ítem del borrador, o `null` si sus importes no son válidos. */
export function draftSubtotal(item: DraftItem): number | null {
  const quantity = Number(normalizeDecimal(item.quantity));
  const price = item.unitPrice.trim() === '' ? 0 : Number(normalizeDecimal(item.unitPrice));
  if (!Number.isFinite(quantity) || !Number.isFinite(price)) return null;
  return Math.round(quantity * price * 100) / 100;
}

export function draftTotal(items: DraftItem[]): number {
  return items.reduce((sum, item) => sum + (draftSubtotal(item) ?? 0), 0);
}

/** Clave comparable para saber si el borrador cambió respecto de lo guardado. */
export function draftSignature(items: DraftItem[]): string {
  return JSON.stringify(
    items.map((item) => [
      item.type,
      item.description.trim(),
      item.partId,
      normalizeDecimal(item.quantity),
      normalizeDecimal(item.unitPrice) || '0',
    ]),
  );
}

/**
 * Valida el borrador. Devuelve los errores por ítem (clave local) o el cuerpo
 * listo para `PUT .../items` / `POST /presupuestos`.
 */
export function validateDraft(
  items: DraftItem[],
):
  | { ok: true; payload: BudgetItemInputDto[] }
  | { ok: false; errors: DraftErrors; message: string } {
  const errors: DraftErrors = {};

  if (items.length > BUDGET_MAX_ITEMS) {
    return {
      ok: false,
      errors,
      message: `El presupuesto admite como máximo ${BUDGET_MAX_ITEMS} ítems.`,
    };
  }

  const payload: BudgetItemInputDto[] = [];

  for (const item of items) {
    const description = item.description.trim();
    const quantity = normalizeDecimal(item.quantity);
    const price = normalizeDecimal(item.unitPrice) || '0';

    if (!description || description.length > BUDGET_DESCRIPTION_MAX_LENGTH) {
      errors[item.key] = `La descripción debe tener entre 1 y ${BUDGET_DESCRIPTION_MAX_LENGTH} caracteres.`;
    } else if (!QUANTITY_PATTERN.test(quantity) || Number(quantity) <= 0) {
      errors[item.key] = 'La cantidad debe ser mayor que 0 (hasta 2 decimales).';
    } else if (item.partId && !Number.isInteger(Number(quantity))) {
      errors[item.key] = 'Los repuestos del inventario se indican en unidades enteras.';
    } else if (!PRICE_PATTERN.test(price)) {
      errors[item.key] = 'El precio unitario debe ser un importe válido (hasta 2 decimales).';
    }

    payload.push({
      tipo: item.type,
      descripcion: description,
      cantidad: quantity,
      precio_unitario: price,
      ...(item.type === 'repuesto' && item.partId
        ? { repuesto_id: Number(item.partId) }
        : {}),
    });
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors, message: 'Revisa los ítems marcados antes de guardar.' };
  }
  return { ok: true, payload };
}
