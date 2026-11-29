import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';

import { cleanup, fireEvent, renderWithProviders, screen } from '../test-utils';
import { OrderEvidenceList } from '@/components/evidence/OrderEvidenceList';
import type { UserRole } from '@/constants/roles';
import {
  evidencesClientGatewayResponse,
  evidencesGatewayResponse,
} from '@/mocks/gateway/evidences.gateway';
import { evidenceNotFoundPayloads } from '@/mocks/payloads/evidence-error.payload';
import { evidenceEmptyListPayload } from '@/mocks/payloads/evidence.payload';
import { apiClient } from '@/services/api/client';
import { EvidenceServiceError, evidenceService } from '@/services/evidence.service';
import { STORAGE_KEYS, storage } from '@/utils/storage';

/**
 * Lista vacía frente a falta de permiso en las evidencias de una orden.
 *
 * Según el contrato de MS4, una orden sin evidencias responde 200 con una lista vacía; una orden
 * o una evidencia fuera del alcance del usuario responde 404, igual que una inexistente, y al
 * cliente no le llegan las evidencias no visibles para él. Se usa el cliente HTTP real y solo se
 * sustituye el adaptador de red de Axios.
 */

const ORDER_ID = String(evidencesGatewayResponse[0].orden_id);
// Órdenes ficticias, usadas solo en estas pruebas.
const EMPTY_ORDER_ID = '208';
const INACCESSIBLE_ORDER_ID = '209';
const PRIVATE_EVIDENCE = evidencesGatewayResponse.find((evidence) => !evidence.visible_cliente)!;
const NONEXISTENT_EVIDENCE_ID = '00000000-0000-4000-8000-000000000000';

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

function respondWith(status: number, data: unknown) {
  adapter.mockImplementation((config) => respond(config, status, data));
}

/** Comprueba que se pidió una sola vez el listado de la orden indicada. */
function expectListRequestFor(orderId: string) {
  expect(adapter).toHaveBeenCalledTimes(1);
  const [config] = adapter.mock.calls[0];
  expect(config.url).toBe('/evidencias');
  expect(config.params).toEqual({ orden_id: Number(orderId) });
}

async function showEvidence(role: UserRole, orderId: string = ORDER_ID) {
  await renderWithProviders(<OrderEvidenceList orderId={orderId} role={role} />);
  await fireEvent.press(screen.getByTestId('order-evidence-show'));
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
  cleanup();
  jest.restoreAllMocks();
});

afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('Fixtures de lista vacía y de evidencia no visible al cliente', () => {
  it('la lista vacía es la respuesta 200 sin evidencias', () => {
    expect(evidenceEmptyListPayload).toEqual([]);
  });

  it('la vista del cliente es la del mecánico sin la evidencia no visible', () => {
    expect(PRIVATE_EVIDENCE.visible_cliente).toBe(false);
    expect(evidencesClientGatewayResponse).toEqual(
      evidencesGatewayResponse.filter((evidence) => evidence !== PRIVATE_EVIDENCE),
    );
    expect(evidencesClientGatewayResponse.length).toBeGreaterThan(0);
  });
});

describe('EvidenceService: ausencia real frente a falta de permiso', () => {
  it('una orden sin evidencias entrega una lista vacía, sin error', async () => {
    respondWith(200, evidenceEmptyListPayload);

    await expect(evidenceService.listEvidence(EMPTY_ORDER_ID)).resolves.toEqual([]);
    expectListRequestFor(EMPTY_ORDER_ID);
  });

  it('una orden sin acceso entrega un error 404, no una lista vacía', async () => {
    respondWith(404, evidenceNotFoundPayloads.orden);

    const result = await evidenceService
      .listEvidence(INACCESSIBLE_ORDER_ID)
      .catch((e: unknown) => e);

    expect(result).toBeInstanceOf(EvidenceServiceError);
    expect(result).toMatchObject({
      status: 404,
      code: 'EVIDENCE_HTTP_404',
      outcome: 'rejected',
      message: 'Orden no encontrada',
    });
    expectListRequestFor(INACCESSIBLE_ORDER_ID);
  });

  it('la descarga de una evidencia no visible y la de una inexistente entregan el mismo error', async () => {
    respondWith(404, evidenceNotFoundPayloads.evidencia);

    const privateError = await evidenceService
      .getDownloadUrl(PRIVATE_EVIDENCE.evidencia_id)
      .catch((e: unknown) => e);
    const missingError = await evidenceService
      .getDownloadUrl(NONEXISTENT_EVIDENCE_ID)
      .catch((e: unknown) => e);

    expect(privateError).toBeInstanceOf(EvidenceServiceError);
    expect(privateError).toMatchObject({
      status: 404,
      code: 'EVIDENCE_HTTP_404',
      outcome: 'rejected',
      message: 'Evidencia no encontrada',
    });
    expect(missingError).toMatchObject({
      status: (privateError as EvidenceServiceError).status,
      code: (privateError as EvidenceServiceError).code,
      outcome: (privateError as EvidenceServiceError).outcome,
      message: (privateError as EvidenceServiceError).message,
    });
    expect(adapter).toHaveBeenCalledTimes(2);
  });
});

describe('Lista de evidencias de la orden: ausencia real frente a falta de permiso', () => {
  it('cliente con una orden sin evidencias: muestra "Sin evidencias" y ningún error', async () => {
    respondWith(200, evidenceEmptyListPayload);
    await showEvidence('cliente', EMPTY_ORDER_ID);

    expect(await screen.findByTestId('order-evidence-empty')).toBeTruthy();
    expect(screen.queryByTestId('order-evidence-error')).toBeNull();
    expectListRequestFor(EMPTY_ORDER_ID);
  });

  it('cliente sin acceso a la orden: muestra el error y no "Sin evidencias"', async () => {
    respondWith(404, evidenceNotFoundPayloads.orden);
    await showEvidence('cliente', INACCESSIBLE_ORDER_ID);

    expect(await screen.findByTestId('order-evidence-error')).toBeTruthy();
    expect(screen.getByText('Orden no encontrada')).toBeTruthy();
    expect(screen.queryByTestId('order-evidence-empty')).toBeNull();
    expectListRequestFor(INACCESSIBLE_ORDER_ID);
  });

  it('cliente dueño: ve las evidencias que le entrega MS4, sin la no visible ni datos internos', async () => {
    respondWith(200, evidencesClientGatewayResponse);
    await showEvidence('cliente');

    for (const evidence of evidencesClientGatewayResponse) {
      expect(await screen.findByTestId(`order-evidence-${evidence.evidencia_id}`)).toBeTruthy();
    }
    expect(screen.queryByTestId(`order-evidence-${PRIVATE_EVIDENCE.evidencia_id}`)).toBeNull();
    expect(screen.queryByText(/Visible para el cliente/)).toBeNull();
    expect(screen.queryByTestId('order-evidence-empty')).toBeNull();
  });

  it('cliente dueño: si la respuesta incluyera la evidencia no visible, no se muestra', async () => {
    respondWith(200, evidencesGatewayResponse);
    await showEvidence('cliente');

    for (const evidence of evidencesClientGatewayResponse) {
      expect(await screen.findByTestId(`order-evidence-${evidence.evidencia_id}`)).toBeTruthy();
    }
    expect(screen.queryByTestId(`order-evidence-${PRIVATE_EVIDENCE.evidencia_id}`)).toBeNull();
  });

  it('mecánico: ve también la evidencia no visible para el cliente, marcada como tal', async () => {
    respondWith(200, evidencesGatewayResponse);
    await showEvidence('mecanico');

    for (const evidence of evidencesGatewayResponse) {
      expect(await screen.findByTestId(`order-evidence-${evidence.evidencia_id}`)).toBeTruthy();
    }
    expect(screen.getAllByText(/^Visible para el cliente: No/)).toHaveLength(1);
  });
});
