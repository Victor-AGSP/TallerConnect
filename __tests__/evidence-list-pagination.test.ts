import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

import type { EvidenceResponseDto } from '@/dto/evidence.dto';
import { evidencesGatewayResponse } from '@/mocks/gateway/evidences.gateway';
import { evidenceNotFoundPayloads } from '@/mocks/payloads/evidence-error.payload';
import { apiClient } from '@/services/api/client';
import { EvidenceServiceError, evidenceService } from '@/services/evidence.service';
import { STORAGE_KEYS, storage } from '@/utils/storage';

/**
 * Paginación de `GET /api/evidencias`. El contrato entrega como máximo `limite` evidencias
 * por página (50 por omisión); `listEvidence` pide las páginas siguientes con `desde` y
 * `limite` mientras una página llegue completa. Se usa el cliente HTTP real y solo se
 * sustituye el adaptador de red de Axios.
 */

const TEMPLATE = evidencesGatewayResponse[1];
const ORDER_ID = String(TEMPLATE.orden_id);
const PAGE_SIZE = 50;

/** Evidencias ficticias de la orden, con identificadores y nombres únicos. */
function evidencias(cantidad: number, inicio = 1): EvidenceResponseDto[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const n = inicio + i;
    return {
      ...TEMPLATE,
      evidencia_id: `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
      nombre_original: `evidencia-${n}.png`,
      creada_en: `2026-03-01T10:00:${String(n % 60).padStart(2, '0')}.000000Z`,
    };
  });
}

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

/** Responde cada solicitud con la siguiente página de la lista, en orden. */
function respondWithPages(...pages: { status?: number; data: unknown }[]) {
  pages.forEach(({ status = 200, data }) => {
    adapter.mockImplementationOnce((config) => respond(config, status, data));
  });
}

/** Parámetros de cada solicitud enviada, en orden. */
function sentParams() {
  return adapter.mock.calls.map(([config]) => {
    expect(config.url).toBe('/evidencias');
    return config.params;
  });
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

describe('listEvidence: paginación del listado de evidencias', () => {
  it('con menos evidencias que una página, envía una sola solicitud solo con orden_id', async () => {
    respondWithPages({ data: evidencias(3) });

    const result = await evidenceService.listEvidence(ORDER_ID);

    expect(result).toHaveLength(3);
    expect(sentParams()).toEqual([{ orden_id: Number(ORDER_ID) }]);
  });

  it('si la primera página llega completa, pide la siguiente con desde y limite', async () => {
    respondWithPages({ data: evidencias(PAGE_SIZE) }, { data: evidencias(20, PAGE_SIZE + 1) });

    const result = await evidenceService.listEvidence(ORDER_ID);

    expect(result).toHaveLength(PAGE_SIZE + 20);
    expect(result.map((item) => item.originalName)).toEqual(
      evidencias(PAGE_SIZE + 20).map((dto) => dto.nombre_original),
    );
    expect(sentParams()).toEqual([
      { orden_id: Number(ORDER_ID) },
      { orden_id: Number(ORDER_ID), desde: PAGE_SIZE, limite: PAGE_SIZE },
    ]);
  });

  it('sigue pidiendo páginas mientras lleguen completas', async () => {
    respondWithPages(
      { data: evidencias(PAGE_SIZE) },
      { data: evidencias(PAGE_SIZE, PAGE_SIZE + 1) },
      { data: evidencias(5, 2 * PAGE_SIZE + 1) },
    );

    const result = await evidenceService.listEvidence(ORDER_ID);

    expect(result).toHaveLength(2 * PAGE_SIZE + 5);
    expect(sentParams()).toEqual([
      { orden_id: Number(ORDER_ID) },
      { orden_id: Number(ORDER_ID), desde: PAGE_SIZE, limite: PAGE_SIZE },
      { orden_id: Number(ORDER_ID), desde: 2 * PAGE_SIZE, limite: PAGE_SIZE },
    ]);
  });

  it('con exactamente una página completa, termina al recibir una página vacía', async () => {
    respondWithPages({ data: evidencias(PAGE_SIZE) }, { data: [] });

    const result = await evidenceService.listEvidence(ORDER_ID);

    expect(result).toHaveLength(PAGE_SIZE);
    expect(sentParams()).toHaveLength(2);
  });

  it('si el servidor repite la misma página, rechaza la respuesta en vez de seguir pidiendo', async () => {
    const pagina = evidencias(PAGE_SIZE);
    respondWithPages({ data: pagina }, { data: pagina });

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({ code: 'EVIDENCE_INVALID_RESPONSE' });
    expect(sentParams()).toHaveLength(2);
  });

  it('una evidencia repetida dentro de la misma página invalida la respuesta', async () => {
    const [primera, segunda] = evidencias(2);
    respondWithPages({ data: [primera, segunda, primera] });

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({ code: 'EVIDENCE_INVALID_RESPONSE' });
    expect(sentParams()).toHaveLength(1);
  });

  it('una evidencia de otra orden en una página posterior invalida la respuesta', async () => {
    const ajena = { ...evidencias(1, PAGE_SIZE + 1)[0], orden_id: TEMPLATE.orden_id + 1 };
    respondWithPages({ data: evidencias(PAGE_SIZE) }, { data: [ajena] });

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({ code: 'EVIDENCE_INVALID_RESPONSE' });
  });

  it('un error en una página posterior se informa y no entrega una lista parcial', async () => {
    respondWithPages(
      { data: evidencias(PAGE_SIZE) },
      { status: 404, data: evidenceNotFoundPayloads.orden },
    );

    const result = await evidenceService.listEvidence(ORDER_ID).catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({ status: 404, code: 'EVIDENCE_HTTP_404' });
  });
});

describe('findUploadedEvidence: comprobación de una subida incierta', () => {
  it('encuentra la evidencia recién subida aunque esté en la segunda página', async () => {
    const [subida] = evidencias(1, PAGE_SIZE + 1);
    respondWithPages({ data: evidencias(PAGE_SIZE) }, { data: [subida] });

    const found = await evidenceService.findUploadedEvidence(
      ORDER_ID,
      { name: subida.nombre_original, size: subida.tamano_bytes },
      Date.parse(subida.creada_en),
    );

    expect(found).toMatchObject({ id: subida.evidencia_id, originalName: subida.nombre_original });
    expect(sentParams()).toHaveLength(2);
  });
});
