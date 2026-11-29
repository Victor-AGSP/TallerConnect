import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

import { evidencesGatewayResponse } from '@/mocks/gateway/evidences.gateway';
import {
  evidenceServiceUnavailablePayloads,
  evidenceUploadUnavailablePayloads,
} from '@/mocks/payloads/evidence-error.payload';
import { apiClient } from '@/services/api/client';
import { EvidenceServiceError, evidenceService } from '@/services/evidence.service';
import type { EvidenceFile } from '@/models/evidence.model';
import { STORAGE_KEYS, storage } from '@/utils/storage';

/**
 * Respuesta 503 de las rutas de evidencias y el error que entrega `evidenceService`.
 * Se usa el cliente HTTP real (token, reintentos y normalización de errores). Se sustituye
 * el adaptador de red de Axios y se preparan las dependencias del entorno de prueba: FormData,
 * token guardado y temporizadores.
 */

const EVIDENCE = evidencesGatewayResponse[0];
const ORDER_ID = String(EVIDENCE.orden_id);

const FILE: EvidenceFile = {
  uri: 'file:///cache/ImagePicker/captura.jpg',
  name: 'captura.jpg',
  mimeType: 'image/jpeg',
  size: 2048,
  source: 'camera',
};

const CASES = Object.entries(evidenceServiceUnavailablePayloads);
const UPLOAD_CASES = Object.entries(evidenceUploadUnavailablePayloads);

const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
const originalAdapter = apiClient.defaults.adapter;

// Jest expone el FormData de Node; la app usa el de React Native, que admite
// archivos por referencia ({ uri, name, type }).
const NodeFormData = globalThis.FormData;
const ReactNativeFormData = jest.requireActual('react-native/Libraries/Network/FormData').default;

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  const response = { data, status, statusText: String(status), headers: {}, config };
  return Promise.reject(
    new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_RESPONSE', config, null, response),
  );
}

/** Comprueba que todas las solicitudes enviadas son el mismo GET (la original y sus reintentos). */
function expectSameGetRequests(): void {
  const requests = adapter.mock.calls.map(([config]) => [config.method, config.url, config.params]);
  expect(requests[0][0]).toBe('get');
  requests.forEach((request) => expect(request).toEqual(requests[0]));
}

/** Ejecuta una consulta dejando correr los reintentos automáticos (1 s y 2 s). */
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
  jest.useRealTimers();
  jest.restoreAllMocks();
});

afterAll(() => {
  globalThis.FormData = NodeFormData;
  apiClient.defaults.adapter = originalAdapter;
});

describe('Respuesta 503 de evidencias', () => {
  it.each(CASES)(
    '%s en el listado: tres intentos y error reintentable con el detalle del servidor',
    async (_, payload) => {
      adapter.mockImplementation((config) => respond(config, 503, payload));

      const error = await runWithRetries(() => evidenceService.listEvidence(ORDER_ID));

      expect(adapter).toHaveBeenCalledTimes(3);
      expectSameGetRequests();
      expect(error).toBeInstanceOf(EvidenceServiceError);
      expect(error).toMatchObject({
        status: 503,
        code: 'EVIDENCE_HTTP_503',
        outcome: 'retryable',
        message: payload.detail,
      });
    },
  );

  it.each(CASES)(
    '%s en la descarga: tres intentos y error reintentable con el detalle del servidor',
    async (_, payload) => {
      adapter.mockImplementation((config) => respond(config, 503, payload));

      const error = await runWithRetries(() =>
        evidenceService.getDownloadUrl(EVIDENCE.evidencia_id),
      );

      expect(adapter).toHaveBeenCalledTimes(3);
      expectSameGetRequests();
      expect(error).toBeInstanceOf(EvidenceServiceError);
      expect(error).toMatchObject({
        status: 503,
        code: 'EVIDENCE_HTTP_503',
        outcome: 'retryable',
        message: payload.detail,
      });
    },
  );

  it.each(UPLOAD_CASES)(
    '%s en la subida: un solo intento y error reintentable con el detalle del servidor',
    async (_, payload) => {
      adapter.mockImplementation((config) => respond(config, 503, payload));

      const error = await evidenceService
        .uploadEvidence({ orderId: ORDER_ID, file: FILE, context: 'reparacion' })
        .catch((e: unknown) => e);

      expect(adapter).toHaveBeenCalledTimes(1);
      expect(error).toBeInstanceOf(EvidenceServiceError);
      expect(error).toMatchObject({
        status: 503,
        code: 'EVIDENCE_HTTP_503',
        outcome: 'retryable',
        message: payload.detail,
      });
    },
  );
});