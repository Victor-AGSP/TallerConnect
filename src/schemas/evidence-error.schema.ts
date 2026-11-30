import { z } from 'zod';

/**
 * Cuerpos de error de las rutas de evidencias según el contrato OpenAPI de la API Gateway
 * (`/openapi.json`) y su clasificación en la app.
 */

/** `ErrorDetalle`: cuerpo de error `{ detail }`, con `detail` como texto o como lista (422). */
export const errorDetailBodySchema = z.object({
  detail: z.union([z.string(), z.array(z.record(z.string(), z.unknown()))]),
});

/** `ErrorRespuesta`: cuerpo de los errores que construye la Gateway. */
export const gatewayErrorBodySchema = z.object({
  detail: z.string(),
  error: z.object({
    codigo: z.string().min(1),
    estado: z.number().int(),
    ruta: z.string(),
    request_id: z.string(),
  }),
});

/** `detail` del 503 con que MS4 informa que el almacenamiento de archivos no responde. */
export const EVIDENCE_STORAGE_UNAVAILABLE_DETAIL = 'El almacenamiento de evidencias no está disponible';

/**
 * Qué falló en una respuesta de error de evidencias:
 * - `permission`: el usuario no tiene el rol exigido (403).
 * - `not_found`: la orden o la evidencia no existe o está fuera del alcance del usuario (404 con
 *   un cuerpo `ErrorDetalle`).
 * - `storage`: MS4 no puede usar el almacenamiento de archivos (503).
 * - `unavailable`: otro servicio no disponible o sin respuesta: MS4, MS2, la base de datos o la
 *   Gateway (502, 503 y 504).
 * - `internal`: error interno de la Gateway o de un microservicio (500).
 * - `other`: cualquier otra respuesta de error, incluido un 404 cuyo cuerpo no indica que falte
 *   la orden o la evidencia.
 */
export type EvidenceFailure =
  | 'permission'
  | 'not_found'
  | 'storage'
  | 'unavailable'
  | 'internal'
  | 'other';

export interface EvidenceErrorClassification {
  failure: EvidenceFailure;
  /** `error.codigo` cuando el error lo construyó la Gateway. */
  gatewayCode?: string;
}

/**
 * `detail` de un cuerpo `ErrorDetalle` con `detail` como texto. Un cuerpo que trae `error`
 * tiene la forma de `ErrorRespuesta`, aunque esté incompleto, así que no se toma como
 * `ErrorDetalle`.
 */
function errorDetailText(body: unknown): string | undefined {
  if (typeof body === 'object' && body !== null && 'error' in body) return undefined;
  const parsed = errorDetailBodySchema.safeParse(body);
  return parsed.success && typeof parsed.data.detail === 'string' ? parsed.data.detail : undefined;
}

/** Clasifica una respuesta de error según su código HTTP y su cuerpo. */
export function classifyEvidenceError(
  status: number | undefined,
  body: unknown,
): EvidenceErrorClassification {
  const gateway = gatewayErrorBodySchema.safeParse(body);
  const gatewayCode = gateway.success ? gateway.data.error.codigo : undefined;
  const detail = errorDetailText(body);

  let failure: EvidenceFailure = 'other';
  if (status === 403) failure = 'permission';
  else if (status === 404) failure = detail !== undefined ? 'not_found' : 'other';
  else if (status === 503 && detail === EVIDENCE_STORAGE_UNAVAILABLE_DETAIL) failure = 'storage';
  else if (status === 502 || status === 503 || status === 504) failure = 'unavailable';
  else if (status === 500) failure = 'internal';

  return gatewayCode === undefined ? { failure } : { failure, gatewayCode };
}