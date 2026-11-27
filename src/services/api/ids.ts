/**
 * Identificadores de los contratos MS1–MS4: enteros positivos que caben sin
 * pérdida en `Number` (≤ 2^53 − 1). No se extraen dígitos ni se redondea: un
 * valor fuera de rango se rechaza antes de construir la solicitud (CODEX-17).
 */
export function parseContractId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function requireContractId(value: unknown, message: string): number {
  const parsed = parseContractId(value);
  if (parsed === null) throw new Error(message);
  return parsed;
}
