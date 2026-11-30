import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

import { cleanup, fireEvent, renderWithProviders, screen } from '../test-utils';
import { OrderEvidenceList } from '@/components/evidence/OrderEvidenceList';
import type { EvidenceFile } from '@/models/evidence.model';
import { evidencesGatewayResponse } from '@/mocks/gateway/evidences.gateway';
import {
  evidenceForbiddenPayload,
  evidenceInternalErrorPayloads,
  evidenceNotFoundPayloads,
  evidenceServiceUnavailablePayloads,
  evidenceUploadUnavailablePayloads,
} from '@/mocks/payloads/evidence-error.payload';
import {
  EVIDENCE_STORAGE_UNAVAILABLE_DETAIL,
  classifyEvidenceError,
  gatewayErrorBodySchema,
  errorDetailBodySchema,
  type EvidenceFailure,
} from '@/schemas/evidence-error.schema';
import { apiClient } from '@/services/api/client';
import { EvidenceServiceError, evidenceService } from '@/services/evidence.service';
import { STORAGE_KEYS, storage } from '@/utils/storage';

/**
 * Errores HTTP de las rutas de evidencias y respuestas inesperadas: cómo se clasifican en la capa
 * de contratos y qué entrega `evidenceService`. Se usa el cliente HTTP real y solo se sustituye el
 * adaptador de red de Axios; también se preparan el FormData de React Native, el token guardado y
 * los temporizadores.
 */

const ORDER_ID = String(evidencesGatewayResponse[0].orden_id);
const INVALID_RESPONSE_MESSAGE = 'La respuesta del servicio de evidencias no es válida.';

/** Ejemplo `ruta_no_encontrada` del contrato: la Gateway no enruta el camino pedido. */
const ROUTE_NOT_FOUND = {
  detail: 'Ruta no encontrada',
  error: {
    codigo: 'RUTA_NO_ENCONTRADA',
    estado: 404,
    ruta: '/api/evidencias',
    request_id: '00000000-0000-4000-8000-000000000404',
  },
};

const FILE: EvidenceFile = {
  uri: 'file:///cache/ImagePicker/captura.jpg',
  name: 'captura.jpg',
  mimeType: 'image/jpeg',
  size: 2048,
  source: 'camera',
};

type ErrorCase = [string, number, object, EvidenceFailure, string | undefined];

/** Errores que el contrato declara en las consultas de evidencias, con su clasificación. */
const QUERY_ERRORS: ErrorCase[] = [
  ['404 orden no encontrada', 404, evidenceNotFoundPayloads.orden, 'not_found', undefined],
  ['500 error interno de la Gateway', 500, evidenceInternalErrorPayloads.gatewayInterno, 'internal', 'ERROR_INTERNO'],
  ['500 error de un microservicio', 500, evidenceInternalErrorPayloads.microservicio, 'internal', 'ERROR_MICROSERVICIO'],
  ['503 almacenamiento', 503, evidenceServiceUnavailablePayloads.almacenamiento, 'storage', undefined],
  ['503 servicio de órdenes', 503, evidenceServiceUnavailablePayloads.servicioOrdenes, 'unavailable', undefined],
  ['503 Gateway saturada', 503, evidenceServiceUnavailablePayloads.gatewaySaturada, 'unavailable', 'GATEWAY_SATURADA'],
];

const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
const originalAdapter = apiClient.defaults.adapter;

// Jest expone el FormData de Node; la app usa el de React Native, que admite
// archivos por referencia ({ uri, name, type }).
const NodeFormData = globalThis.FormData;
const ReactNativeFormData = jest.requireActual('react-native/Libraries/Network/FormData').default;

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 400) {
    return Promise.reject(
      new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_RESPONSE', config, null, response),
    );
  }
  return Promise.resolve(response);
}

function respondWith(status: number, data: unknown) {
  adapter.mockImplementation((config) => respond(config, status, data));
}

/** Ejecuta una operación dejando correr los reintentos automáticos (1 s y 2 s). */
async function runWithRetries(operation: () => Promise<unknown>): Promise<unknown> {
  jest.useFakeTimers();
  const pending = operation().catch((error: unknown) => error);
  await jest.advanceTimersByTimeAsync(3000);
  return pending;
}

beforeAll(() => {
  globalThis.FormData = ReactNativeFormData;
});

beforeEach(() => {
  adapter.mockReset();
  apiClient.defaults.adapter = adapter;
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest
    .spyOn(storage, 'get')
    .mockImplementation(async (key: string) =>
      key === STORAGE_KEYS.AUTH_TOKEN ? 'token-de-prueba' : null,
    );
});

afterEach(() => {
  cleanup();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

afterAll(() => {
  globalThis.FormData = NodeFormData;
  apiClient.defaults.adapter = originalAdapter;
});

describe('Cuerpos de error del contrato', () => {
  it.each([
    ['403 rol insuficiente', evidenceForbiddenPayload],
    ['404 orden no encontrada', evidenceNotFoundPayloads.orden],
    ['404 evidencia no encontrada', evidenceNotFoundPayloads.evidencia],
    ['503 almacenamiento', evidenceServiceUnavailablePayloads.almacenamiento],
    ['503 servicio de órdenes', evidenceServiceUnavailablePayloads.servicioOrdenes],
    ['503 guardado', evidenceUploadUnavailablePayloads.guardado],
  ])('%s tiene el formato ErrorDetalle ({ detail })', (_, body) => {
    expect(errorDetailBodySchema.safeParse(body).success).toBe(true);
    expect(gatewayErrorBodySchema.safeParse(body).success).toBe(false);
  });

  it.each([
    ['500 error interno de la Gateway', evidenceInternalErrorPayloads.gatewayInterno],
    ['500 error de un microservicio', evidenceInternalErrorPayloads.microservicio],
    ['503 Gateway saturada', evidenceServiceUnavailablePayloads.gatewaySaturada],
    ['404 ruta no encontrada', ROUTE_NOT_FOUND],
  ])('%s tiene el formato de la Gateway (ErrorRespuesta)', (_, body) => {
    expect(gatewayErrorBodySchema.safeParse(body).success).toBe(true);
  });

  it('un 500 con formato ErrorDetalle, que el contrato admite sin publicar ejemplo, es válido', () => {
    expect(errorDetailBodySchema.safeParse({ detail: 'Error interno del servicio' }).success).toBe(true);
  });

  it('el detalle del almacenamiento es el del ejemplo del contrato', () => {
    expect(evidenceServiceUnavailablePayloads.almacenamiento.detail).toBe(
      EVIDENCE_STORAGE_UNAVAILABLE_DETAIL,
    );
  });
});

describe('classifyEvidenceError', () => {
  it.each<[string, number | undefined, unknown, EvidenceFailure, string | undefined]>([
    ['403 rol insuficiente', 403, evidenceForbiddenPayload, 'permission', undefined],
    ['404 orden no encontrada', 404, evidenceNotFoundPayloads.orden, 'not_found', undefined],
    ['404 evidencia no encontrada', 404, evidenceNotFoundPayloads.evidencia, 'not_found', undefined],
    ['404 ruta no encontrada', 404, ROUTE_NOT_FOUND, 'other', 'RUTA_NO_ENCONTRADA'],
    ['404 sin cuerpo', 404, null, 'other', undefined],
    ['404 con cuerpo HTML', 404, '<html>Not Found</html>', 'other', undefined],
    ['404 con un ErrorRespuesta incompleto', 404, { detail: 'Orden no encontrada', error: { codigo: 'X' } }, 'other', undefined],
    ['503 de almacenamiento con un ErrorRespuesta incompleto', 503, { detail: EVIDENCE_STORAGE_UNAVAILABLE_DETAIL, error: {} }, 'unavailable', undefined],
    ['503 almacenamiento', 503, evidenceServiceUnavailablePayloads.almacenamiento, 'storage', undefined],
    ['503 servicio de órdenes', 503, evidenceServiceUnavailablePayloads.servicioOrdenes, 'unavailable', undefined],
    ['503 Gateway saturada', 503, evidenceServiceUnavailablePayloads.gatewaySaturada, 'unavailable', 'GATEWAY_SATURADA'],
    ['503 guardado', 503, evidenceUploadUnavailablePayloads.guardado, 'unavailable', undefined],
    ['500 error interno de la Gateway', 500, evidenceInternalErrorPayloads.gatewayInterno, 'internal', 'ERROR_INTERNO'],
    ['500 error de un microservicio', 500, evidenceInternalErrorPayloads.microservicio, 'internal', 'ERROR_MICROSERVICIO'],
    ['500 con formato ErrorDetalle', 500, { detail: 'Error interno del servicio' }, 'internal', undefined],
    ['500 sin cuerpo', 500, undefined, 'internal', undefined],
    ['502 con cuerpo HTML', 502, '<html>Bad Gateway</html>', 'unavailable', undefined],
    ['504 sin cuerpo', 504, undefined, 'unavailable', undefined],
    ['409 orden cerrada', 409, { detail: 'La orden está entregada o cancelada' }, 'other', undefined],
  ])('%s', (_, status, body, failure, gatewayCode) => {
    expect(classifyEvidenceError(status, body)).toEqual(
      gatewayCode === undefined ? { failure } : { failure, gatewayCode },
    );
  });
});

describe('Listado: ningún error ni respuesta inesperada se convierte en lista vacía', () => {
  it.each(QUERY_ERRORS)('%s', async (_, status, body, failure, gatewayCode) => {
    respondWith(status, body);

    const result = await runWithRetries(() => evidenceService.listEvidence(ORDER_ID));

    expect(Array.isArray(result)).toBe(false);
    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({
      status,
      code: `EVIDENCE_HTTP_${status}`,
      message: (body as { detail: string }).detail,
      failure,
      gatewayCode,
    });
  });

  it('un 403, que el contrato no declara en las consultas, se informa como falta de permiso', async () => {
    respondWith(403, evidenceForbiddenPayload);

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({
      status: 403,
      code: 'EVIDENCE_HTTP_403',
      outcome: 'rejected',
      message: evidenceForbiddenPayload.detail,
      failure: 'permission',
    });
  });

  it('un 500 sin cuerpo JSON se informa como error interno con un mensaje propio', async () => {
    respondWith(500, '<html>Internal Server Error</html>');

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({ status: 500, code: 'EVIDENCE_HTTP_500', failure: 'internal' });
    expect((result as EvidenceServiceError).message.length).toBeGreaterThan(0);
    expect((result as EvidenceServiceError).message).not.toContain('<html>');
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['un objeto vacío', {}],
    ['un objeto que envuelve la lista', { evidencias: [] }],
    ['texto HTML', '<html></html>'],
    ['una lista con una evidencia incompleta', [{ evidencia_id: evidencesGatewayResponse[0].evidencia_id }]],
  ])('un 200 con %s se rechaza como respuesta no válida', async (_, body) => {
    respondWith(200, body);

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({
      code: 'EVIDENCE_INVALID_RESPONSE',
      outcome: 'rejected',
      message: INVALID_RESPONSE_MESSAGE,
    });
    expect((result as EvidenceServiceError).failure).toBeUndefined();
  });
});

describe('Subida: falta de permiso y fallo de almacenamiento', () => {
  it.each<[string, number, object, EvidenceFailure]>([
    ['403 rol insuficiente', 403, evidenceForbiddenPayload, 'permission'],
    ['503 almacenamiento', 503, evidenceUploadUnavailablePayloads.almacenamiento, 'storage'],
    ['503 guardado', 503, evidenceUploadUnavailablePayloads.guardado, 'unavailable'],
  ])('%s', async (_, status, body, failure) => {
    respondWith(status, body);

    const result = await evidenceService
      .uploadEvidence({ orderId: ORDER_ID, file: FILE, context: 'reparacion' })
      .catch((e: unknown) => e);

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({
      status,
      message: (body as { detail: string }).detail,
      failure,
    });
  });
});

describe('Lista de evidencias de la orden: un error nunca se muestra como "Sin evidencias"', () => {
  it.each<[string, number, unknown, string]>([
    ['403', 403, evidenceForbiddenPayload, evidenceForbiddenPayload.detail],
    ['404', 404, evidenceNotFoundPayloads.orden, evidenceNotFoundPayloads.orden.detail],
    ['500', 500, evidenceInternalErrorPayloads.gatewayInterno, evidenceInternalErrorPayloads.gatewayInterno.detail],
    ['200 con una respuesta no válida', 200, { evidencias: [] }, INVALID_RESPONSE_MESSAGE],
  ])('%s: muestra el error', async (_, status, body, message) => {
    respondWith(status, body);
    await renderWithProviders(<OrderEvidenceList orderId={ORDER_ID} role="cliente" />);
    await fireEvent.press(screen.getByTestId('order-evidence-show'));

    expect(await screen.findByTestId('order-evidence-error')).toBeTruthy();
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByTestId('order-evidence-empty')).toBeNull();
  });
});