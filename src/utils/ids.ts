import { parseContractId } from '@/services/api/ids';

const POSITIVE_ID_PATTERN = /^[1-9]\d*$/;

/**
 * Compatibilidad con consumidores de Develop.
 * Delega la validacion contractual al helper canonico.
 */
export function parsePositiveId(id: string): number | null {
  if (!POSITIVE_ID_PATTERN.test(id)) {
    return null;
  }

  const parsed = parseContractId(id);

  return parsed !== null &&
    Number.isSafeInteger(parsed) &&
    parsed > 0
    ? parsed
    : null;
}
