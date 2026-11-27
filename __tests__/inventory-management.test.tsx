import { act } from '@testing-library/react-native';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

import { cleanup, fireEvent, renderWithProviders, resetStores, screen, waitFor } from '../test-utils';
import {
  MovementForm,
  PartForm,
  ProviderActions,
  ProviderForm,
  StockAlertsSection,
} from '@/components/inventory/PartManagement';
import type { Part } from '@/models/part.model';
import { apiClient } from '@/services/api/client';
import { stockService } from '@/services/inventory.service';
import { partsService } from '@/services/parts.service';
import { useAuthStore } from '@/stores/authStore';
import { mockUserByRole } from '@/mocks/users.mock';
import { storage } from '@/utils/storage';

const PART: Part = {
  id: '12', name: 'Filtro', providerId: '2', providerName: 'Frenos Chile', stock: 4,
  customThreshold: null, effectiveThreshold: 5, belowThreshold: true,
};

const originalAdapter = apiClient.defaults.adapter;
const requests: InternalAxiosRequestConfig[] = [];
let respond: (config: InternalAxiosRequestConfig) => Promise<unknown>;

beforeEach(() => {
  resetStores();
  requests.length = 0;
  apiClient.defaults.adapter = (config) => {
    requests.push(config);
    return respond(config) as never;
  };
});
afterEach(cleanup);
afterAll(() => {
  apiClient.defaults.adapter = originalAdapter;
});

const ok = (config: InternalAxiosRequestConfig, data: unknown) =>
  Promise.resolve({ data, status: 200, statusText: '', headers: {}, config });
const fail = (config: InternalAxiosRequestConfig, status: number) =>
  Promise.reject(new AxiosError(String(status), String(status), config, null, { data: { detail: `HTTP ${status}` }, status, statusText: '', headers: {}, config }));
const bodyOf = (i: number) => JSON.parse(String(requests[i].data));

describe('stockService (MS3 inventario)', () => {
  it('consulta stock, alertas y movimientos con los parámetros del contrato', async () => {
    respond = (config) => {
      if (config.url === '/inventario/stock/12') {
        return ok(config, { repuesto_id: 12, nombre: 'Filtro', proveedor_nombre: 'X', stock: 4, comprometido: 1, disponible: 3, umbral_efectivo: 5, bajo_umbral: true, compromisos: [{ orden_id: 31, comprometido: 1 }] });
      }
      if (config.url === '/inventario/alertas') {
        return ok(config, { umbral_general: 5, total: 1, alertas: [{ repuesto_id: 12, nombre: 'Filtro', proveedor_nombre: 'X', stock: 4, umbral_efectivo: 5, faltan: 1 }] });
      }
      return ok(config, { total: 1, desde: 0, limite: 50, movimientos: [{ movimiento_id: 9, repuesto_id: 12, tipo: 'ingreso', cantidad: 4, orden_id: null, proveedor_id: 2, fecha_hora: '2026-11-20T10:00:00Z', registrado_por_id: 99 }] });
    };

    await expect(stockService.getStock('12')).resolves.toMatchObject({ available: 3, commitments: [{ orderId: '31', committed: 1 }] });
    await expect(stockService.getAlerts()).resolves.toMatchObject({ generalThreshold: 5, alerts: [{ partId: '12', missing: 1 }] });
    await expect(stockService.getMovements({ partId: '12', offset: 50 })).resolves.toMatchObject({ total: 1, items: [{ id: '9', type: 'ingreso' }] });
    expect(requests[2].params).toEqual({ desde: 50, limite: 50, repuesto_id: 12 });
  });

  it('registra un ajuste negativo con clave de operación', async () => {
    respond = (config) => ok(config, { repetido: false });
    await stockService.registerMovement({ partId: '12', type: 'ajuste', quantity: -2, operationKey: 'k-1' });
    expect(requests[0]).toMatchObject({ method: 'post', url: '/inventario/movimientos' });
    expect(bodyOf(0)).toEqual({ clave_operacion: 'k-1', repuesto_id: 12, tipo: 'ajuste', cantidad: -2 });
  });

  it.each([0, 1.5, 1_000_001])('rechaza la cantidad %p sin llamar al backend', async (quantity) => {
    await expect(stockService.registerMovement({ partId: '12', type: 'ingreso', quantity, operationKey: 'k' })).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });

  it('configura el umbral general con PUT', async () => {
    respond = (config) => ok(config, {});
    await stockService.setGeneralThreshold(3, ' revisión ');
    expect(requests[0]).toMatchObject({ method: 'put', url: '/inventario/umbral-general' });
    expect(bodyOf(0)).toEqual({ umbral_general: 3, observacion: 'revisión' });
    await expect(stockService.setGeneralThreshold(-1)).rejects.toThrow();
  });

  it.each([401, 403, 500])('informa el HTTP %i', async (status) => {
    respond = (config) => fail(config, status);
    await expect(stockService.getAlerts()).rejects.toThrow();
  });
});

describe('filtros de servidor en listados de MS3', () => {
  it('repuestos: q y bajo_umbral se envían junto con la paginación', async () => {
    respond = (config) => ok(config, { total: 0, desde: 0, limite: 50, umbral_general: 5, repuestos: [] });
    await partsService.getSpareParts({ offset: 50 }, { query: ' fil ', belowThreshold: true });
    expect(requests[0].params).toEqual({ desde: 50, limite: 50, q: 'fil', bajo_umbral: true });
  });

  it('proveedores: q', async () => {
    respond = (config) => ok(config, { total: 0, desde: 0, limite: 50, proveedores: [] });
    await partsService.getSuppliers(undefined, { query: 'sur' }).catch(() => undefined);
    expect(requests[0].params).toEqual({ q: 'sur' });
  });
});

describe('PartForm', () => {
  const providers = jest.fn().mockResolvedValue([{ id: '2', name: 'Frenos Chile', contact: 'x', partCount: 1 }]);

  it('registra con proveedor elegido, stock inicial y umbral general por defecto', async () => {
    const createPart = jest.fn().mockResolvedValue(PART);
    const onSaved = jest.fn();
    await renderWithProviders(<PartForm onSaved={onSaved} onCancel={jest.fn()} loadProviders={providers} createPart={createPart} />);

    await fireEvent.press(screen.getByTestId('part-form-submit'));
    expect(createPart).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByTestId('part-form-name'), ' Filtro ');
    await fireEvent.press(screen.getByTestId('part-form-pick-provider'));
    await waitFor(() => expect(screen.getByTestId('part-form-provider-2')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('part-form-provider-2'));
    await fireEvent.changeText(screen.getByTestId('part-form-stock'), '4');
    await fireEvent.press(screen.getByTestId('part-form-submit'));

    await waitFor(() => expect(createPart).toHaveBeenCalledWith({ proveedor_id: 2, nombre: 'Filtro', stock_inicial: 4 }));
    expect(onSaved).toHaveBeenCalledWith(PART);
  });

  it('edita solo lo cambiado y vacía el umbral particular con null', async () => {
    const updatePart = jest.fn().mockResolvedValue(PART);
    await renderWithProviders(
      <PartForm part={{ ...PART, customThreshold: 3 }} onSaved={jest.fn()} onCancel={jest.fn()} loadProviders={providers} updatePart={updatePart} />,
    );
    expect(screen.queryByTestId('part-form-stock')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('part-form-threshold'), '');
    await fireEvent.press(screen.getByTestId('part-form-submit'));
    await waitFor(() => expect(updatePart).toHaveBeenCalledWith('12', { umbral_particular: null }));
  });

  it('muestra el error del backend', async () => {
    const updatePart = jest.fn().mockRejectedValue(new Error('Proveedor inexistente'));
    await renderWithProviders(<PartForm part={PART} onSaved={jest.fn()} onCancel={jest.fn()} loadProviders={providers} updatePart={updatePart} />);
    await fireEvent.changeText(screen.getByTestId('part-form-name'), 'Filtro aire');
    await fireEvent.press(screen.getByTestId('part-form-submit'));
    await waitFor(() => expect(screen.getByTestId('part-form-error')).toHaveTextContent('Proveedor inexistente'));
  });
});

describe('MovementForm (idempotencia)', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: mockUserByRole.administrador, isAuthenticated: true });
    const persisted = new Map<string, string>();
    jest.spyOn(storage, 'get').mockImplementation(async (key) => persisted.get(key) ?? null);
    jest.spyOn(storage, 'set').mockImplementation(async (key, value) => { persisted.set(key, value); });
  });
  afterEach(() => jest.restoreAllMocks());
  it('reutiliza la clave al reintentar tras un error y genera otra tras el éxito', async () => {
    const register = jest.fn()
      .mockRejectedValueOnce(new Error('Tiempo de espera agotado'))
      .mockResolvedValueOnce({ repeated: false })
      .mockResolvedValueOnce({ repeated: false });
    const onSaved = jest.fn();
    await renderWithProviders(<MovementForm partId="12" onSaved={onSaved} register={register} />);

    await fireEvent.changeText(screen.getByTestId('movement-quantity'), '5');
    await fireEvent.press(screen.getByTestId('movement-submit'));
    await waitFor(() => expect(screen.getByTestId('movement-form-error')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('movement-submit'));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith('Movimiento registrado.'));

    const [first, retry] = register.mock.calls.map(([input]) => input.operationKey);
    expect(retry).toBe(first);

    await fireEvent.changeText(screen.getByTestId('movement-quantity'), '1');
    await fireEvent.press(screen.getByTestId('movement-submit'));
    await waitFor(() => expect(register).toHaveBeenCalledTimes(3));
    expect(register.mock.calls[2][0].operationKey).not.toBe(first);
  });

  it('dos pulsaciones seguidas envían un solo movimiento', async () => {
    let resolve: (v: { repeated: boolean }) => void = () => {};
    const register = jest.fn(() => new Promise<{ repeated: boolean }>((r) => { resolve = r; }));
    await renderWithProviders(<MovementForm partId="12" onSaved={jest.fn()} register={register} />);
    await fireEvent.changeText(screen.getByTestId('movement-quantity'), '2');
    const submit = screen.getByTestId('movement-submit');
    await act(async () => {
      fireEvent.press(submit);
      fireEvent.press(submit);
    });
    await act(async () => resolve({ repeated: false }));
    expect(register).toHaveBeenCalledTimes(1);
  });

  it('rechaza cantidad 0', async () => {
    const register = jest.fn();
    await renderWithProviders(<MovementForm partId="12" onSaved={jest.fn()} register={register} />);
    await fireEvent.changeText(screen.getByTestId('movement-quantity'), '0');
    await fireEvent.press(screen.getByTestId('movement-submit'));
    expect(register).not.toHaveBeenCalled();
  });
});

describe('alertas de stock', () => {
  it('se cargan bajo demanda desde el backend', async () => {
    const loadAlerts = jest.fn().mockResolvedValue({ generalThreshold: 5, total: 0, alerts: [] });
    await renderWithProviders(<StockAlertsSection loadAlerts={loadAlerts} />);
    expect(loadAlerts).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('stock-alerts-load'));
    await waitFor(() => expect(screen.getByTestId('stock-alerts-empty')).toBeTruthy());
  });
});

describe('proveedores', () => {
  it('registra con nombre, contacto y tipo', async () => {
    const createProvider = jest.fn().mockResolvedValue({ id: '7', name: 'Sur', contact: 'c', partCount: 0 });
    await renderWithProviders(<ProviderForm onSaved={jest.fn()} onCancel={jest.fn()} createProvider={createProvider} />);
    await fireEvent.changeText(screen.getByTestId('provider-form-name'), 'Sur');
    await fireEvent.changeText(screen.getByTestId('provider-form-contact'), 'ventas@sur.cl');
    await fireEvent.press(screen.getByTestId('provider-form-type-oficial'));
    await fireEvent.press(screen.getByTestId('provider-form-submit'));
    await waitFor(() => expect(createProvider).toHaveBeenCalledWith({ nombre: 'Sur', contacto: 'ventas@sur.cl', tipo_distribuidor: 'oficial' }));
  });

  it('confirma antes de eliminar y muestra el 409 de proveedor con repuestos', async () => {
    const deleteProvider = jest.fn().mockRejectedValue(new Error('El proveedor tiene repuestos.'));
    const onDeleted = jest.fn();
    await renderWithProviders(
      <ProviderActions provider={{ id: '2', name: 'Frenos', contact: 'x', partsCount: 1 }} onChanged={jest.fn()} onDeleted={onDeleted} deleteProvider={deleteProvider} />,
    );
    await fireEvent.press(screen.getByTestId('provider-delete-start'));
    expect(deleteProvider).not.toHaveBeenCalled();
    expect(screen.getByText(/Tiene repuestos asociados/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('provider-delete-confirm'));
    await waitFor(() => expect(screen.getByTestId('provider-actions-error')).toHaveTextContent('El proveedor tiene repuestos.'));
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
