import { apiClient } from '@/services/api/client';
import {
  BudgetsService,
  RealBudgetAdapter,
  ServiceError,
  budgetsService,
} from '@/services/budgets.service';
import { INVALID_BUDGET_RESPONSE } from '@/mappers/budget.mapper';
import {
  budgetDetailsGatewayResponse,
  budgetsPageGatewayResponse,
} from '@/mocks/gateway/budgets.gateway';

jest.mock('@/services/api/client', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
  },
}));

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;

/**
 * El servicio de presupuestos comprueba cada respuesta del MS3 con su esquema Zod
 * (`budgetDetailResponseDtoSchema`, `budgetPageResponseDtoSchema` y
 * `budgetVersionResponseDtoSchema`) antes de convertirla al modelo. Se simula solo el
 * cliente HTTP; las respuestas parten de las respuestas reales anonimizadas.
 */

const DETAIL = budgetDetailsGatewayResponse[0];
const VERSION = DETAIL.versiones[0];
const ORDER_ID = String(DETAIL.orden_id);

/** Copia profunda para cambiar un campo sin alterar la fixture. */
function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function respond(data: unknown) {
  return { data } as never;
}

const management = new BudgetsService(new RealBudgetAdapter());

beforeEach(() => {
  jest.resetAllMocks();
});

describe('gestión de presupuestos (adaptador HTTP real)', () => {
  it('una respuesta que cumple el contrato se convierte al modelo', async () => {
    mockedApiClient.get.mockResolvedValueOnce(respond(DETAIL));

    const budget = await management.getBudgetById(DETAIL.presupuesto_id);

    expect(budget).toMatchObject({ id: String(DETAIL.presupuesto_id), orderId: ORDER_ID });
    expect(budget.versions).toHaveLength(DETAIL.versiones.length);
  });

  it('un detalle sin presupuesto_id se rechaza en vez de quedar como "undefined"', async () => {
    const { presupuesto_id: _omitido, ...sinId } = copy(DETAIL);
    mockedApiClient.get.mockResolvedValueOnce(respond(sinId));

    const error = await management.getBudgetById(DETAIL.presupuesto_id).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject({ code: 'BUDGET_INVALID_RESPONSE', message: INVALID_BUDGET_RESPONSE });
  });

  it('un detalle sin versiones se rechaza con un error controlado y no con un TypeError', async () => {
    const { versiones: _omitidas, ...sinVersiones } = copy(DETAIL);
    mockedApiClient.get.mockResolvedValueOnce(respond(sinVersiones));

    const error = await management.getBudgetById(DETAIL.presupuesto_id).catch((e: unknown) => e);

    expect(error).not.toBeInstanceOf(TypeError);
    expect(error).toMatchObject({ code: 'BUDGET_INVALID_RESPONSE', message: INVALID_BUDGET_RESPONSE });
  });

  it('una página con un resumen fuera de contrato se rechaza', async () => {
    const pagina = copy(budgetsPageGatewayResponse);
    (pagina.presupuestos[1] as unknown as Record<string, unknown>).orden_id = '201';
    mockedApiClient.get.mockResolvedValueOnce(respond(pagina));

    const error = await management.getBudgetsPage().catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'BUDGET_INVALID_RESPONSE', message: INVALID_BUDGET_RESPONSE });
  });

  it('una versión con un ítem sin cantidad se rechaza', async () => {
    const version = copy(VERSION);
    delete (version.items[0] as unknown as Record<string, unknown>).cantidad;
    mockedApiClient.get.mockResolvedValueOnce(respond(version));

    const error = await management
      .getBudgetVersion(DETAIL.presupuesto_id, VERSION.numero)
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'BUDGET_INVALID_RESPONSE', message: INVALID_BUDGET_RESPONSE });
  });

  it('el resultado de una decisión sin presupuesto se rechaza', async () => {
    mockedApiClient.post.mockResolvedValueOnce(respond({ efecto_en_orden: null }));

    const error = await management
      .submitBudgetDecision(DETAIL.presupuesto_id, VERSION.numero, { decision: 'aprobado' })
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'BUDGET_INVALID_RESPONSE', message: INVALID_BUDGET_RESPONSE });
  });
});

describe('presupuesto de la orden y decisión del cliente', () => {

  it('acepta una página vacía que cumple el contrato MS3', async () => {
    mockedApiClient.get.mockResolvedValueOnce(
      respond({
        presupuestos: [],
        total: 0,
        desde: 0,
        limite: 50,
      }),
    );

    await expect(
      budgetsService.getBudgetForOrder(ORDER_ID),
    ).resolves.toBeNull();

    expect(mockedApiClient.get).toHaveBeenCalledTimes(1);
  });

  it('rechaza una página vacía sin metadatos de paginación', async () => {
    mockedApiClient.get.mockResolvedValueOnce(
      respond({ presupuestos: [], total: 0 }),
    );

    await expect(
      budgetsService.getBudgetForOrder(ORDER_ID),
    ).rejects.toThrow(INVALID_BUDGET_RESPONSE);

    expect(mockedApiClient.get).toHaveBeenCalledTimes(1);
  });

  it('con respuestas que cumplen el contrato, entrega el presupuesto de la orden', async () => {
    mockedApiClient.get
      .mockResolvedValueOnce(respond(budgetsPageGatewayResponse))
      .mockResolvedValueOnce(respond(DETAIL));

    const budget = await budgetsService.getBudgetForOrder(ORDER_ID);

    expect(budget).toMatchObject({ id: String(DETAIL.presupuesto_id), orderId: ORDER_ID });
  });

  it('una página con un campo fuera de contrato se rechaza antes de pedir el detalle', async () => {
    const pagina = copy(budgetsPageGatewayResponse);
    (pagina as unknown as Record<string, unknown>).total = '4';
    mockedApiClient.get.mockResolvedValueOnce(respond(pagina));

    await expect(budgetsService.getBudgetForOrder(ORDER_ID)).rejects.toThrow(INVALID_BUDGET_RESPONSE);
    expect(mockedApiClient.get).toHaveBeenCalledTimes(1);
  });

  it('un ítem con un tipo fuera del contrato se rechaza en vez de mostrarse como mano de obra', async () => {
    const detalle = copy(DETAIL);
    (detalle.versiones[0].items[0] as unknown as Record<string, unknown>).tipo = 'servicio';
    mockedApiClient.get
      .mockResolvedValueOnce(respond(budgetsPageGatewayResponse))
      .mockResolvedValueOnce(respond(detalle));

    await expect(budgetsService.getBudgetForOrder(ORDER_ID)).rejects.toThrow(INVALID_BUDGET_RESPONSE);
  });

  it('el resultado de la decisión con un presupuesto fuera de contrato se rechaza', async () => {
    const detalle = copy(DETAIL);
    const decision = detalle.versiones[0].decision as unknown as Record<string, unknown>;
    decision.fecha_hora = '10-03-2026 04:55';
    mockedApiClient.post.mockResolvedValueOnce(
      respond({ presupuesto: detalle, efecto_en_orden: null, decision_id: 801 }),
    );

    await expect(
      budgetsService.decideBudgetVersion(String(DETAIL.presupuesto_id), VERSION.numero, {
        decision: 'aprobado',
      }),
    ).rejects.toThrow(INVALID_BUDGET_RESPONSE);
  });
});