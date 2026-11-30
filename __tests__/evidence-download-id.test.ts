import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

import { evidencesGatewayResponse } from '@/mocks/gateway/evidences.gateway';
import { evidenceResponseDtoSchema } from '@/schemas/evidence-dto.schema';
import { apiClient } from '@/services/api/client';
import { EvidenceServiceError, evidenceService } from '@/services/evidence.service';
import { STORAGE_KEYS, storage } from '@/utils/storage';

/**
 * Validación del identificador antes de pedir la URL de descarga
 * (`GET /api/evidencias/{evidencia_id}/descarga`). Se usa el cliente HTTP real
 * y solo se sustituye el adaptador de red de Axios, para comprobar qué
 * solicitudes llegan a salir.
 */

const VALID_ID = evidencesGatewayResponse[0].evidencia_id;

const DOWNLOAD_RESPONSE = {
  url: 'https://almacenamiento.example/evidencias/ordenes/207/clave.png?X-Amz-Expires=300&X-Amz-Signature=firma',
  expira_en: 300,
};

const INVALID_IDS: [string, string][] = [
  ['vacío', ''],
  ['texto que no es UUID', 'no-es-uuid'],
  ['UUID con espacio inicial', ` ${VALID_ID}`],
  ['UUID seguido de otra ruta', `${VALID_ID}/descarga`],
  ['ruta relativa', '../ordenes/207'],
  ['UUID entre llaves', `{${VALID_ID}}`],
  ['UUID sin guiones', VALID_ID.replace(/-/g, '')],
  ['UUID de versión 0 (lo aceptaba la expresión regular anterior)', '00000000-0000-0000-0000-000000000001'],
  ['UUID de versión 9 (lo aceptaba la expresión regular anterior)', '550e8400-e29b-91d4-c716-446655440001'],
];

const adapter = jest.fn<ReturnType<AxiosAdapter>, Parameters<AxiosAdapter>>();
const originalAdapter = apiClient.defaults.adapter;

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 400) {
    return Promise.reject(
      new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, null, response),
    );
  }
  return Promise.resolve(response);
}

beforeEach(() => {
  adapter.mockReset();
  apiClient.defaults.adapter = adapter;
  jest
    .spyOn(storage, 'get')
    .mockImplementation(async (key: string) =>
      key === STORAGE_KEYS.AUTH_TOKEN ? 'token-de-prueba' : null,
    );
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('EvidenceService.getDownloadUrl: identificador de la evidencia', () => {
  it('con un UUID válido pide la URL de descarga una sola vez', async () => {
    adapter.mockImplementation((config) => respond(config, 200, DOWNLOAD_RESPONSE));
    jest.spyOn(Date, 'now').mockReturnValue(1_000_000);

    const link = await evidenceService.getDownloadUrl(VALID_ID);

    expect(adapter).toHaveBeenCalledTimes(1);
    const [config] = adapter.mock.calls[0];
    expect(config.method).toBe('get');
    expect(config.url).toBe(`/evidencias/${VALID_ID}/descarga`);
    expect(link).toEqual({ url: DOWNLOAD_RESPONSE.url, expiresAt: 1_000_000 + 300 * 1000 });
  });

  it('acepta el UUID en mayúsculas', async () => {
    adapter.mockImplementation((config) => respond(config, 200, DOWNLOAD_RESPONSE));

    await evidenceService.getDownloadUrl(VALID_ID.toUpperCase());

    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it.each(INVALID_IDS)('rechaza un identificador %s sin enviar ninguna solicitud', async (_, id) => {
    const error = await evidenceService.getDownloadUrl(id).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(EvidenceServiceError);
    expect(error).toMatchObject({
      code: 'EVIDENCE_INVALID_ID',
      message: 'El identificador de la evidencia no es válido.',
    });
    expect(adapter).not.toHaveBeenCalled();
  });

  it('usa el mismo criterio que evidencia_id en el esquema de la respuesta', () => {
    const idSchema = evidenceResponseDtoSchema.shape.evidencia_id;

    expect(idSchema.safeParse(VALID_ID).success).toBe(true);
    expect(idSchema.safeParse(VALID_ID.toUpperCase()).success).toBe(true);
    INVALID_IDS.forEach(([, id]) => {
      expect([id, idSchema.safeParse(id).success]).toEqual([id, false]);
    });
  });
});