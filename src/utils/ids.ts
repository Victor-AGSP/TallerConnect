/** Identificador entero positivo escrito como texto (ej. "15"), como lo exigen los contratos. */
const POSITIVE_ID_PATTERN = /^[1-9]\d*$/;

/**
 * Convierte un identificador recibido como texto en el entero positivo que
 * exige el contrato. Devuelve `null` si no lo es: cada servicio decide qué
 * error lanzar.
 */
export function parsePositiveId(id: string): number | null {
  return POSITIVE_ID_PATTERN.test(id) ? Number(id) : null;
}