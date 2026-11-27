import { cleanup, fireEvent, renderWithProviders, screen, waitFor } from '../test-utils';
import { GeneralThresholdEditor, PartForm } from '@/components/inventory/PartManagement';
import { validateVehicleFields } from '@/components/vehicles/VehicleForm';
import type { Part } from '@/models/part.model';
import { apiClient } from '@/services/api/client';
import { stockService } from '@/services/inventory.service';

/**
 * Bloque G: formularios contra los esquemas de MS2/MS3 (backend 9e4df54).
 * - RepuestoCrear/RepuestoActualizar: stock_inicial y umbral_particular 0–1.000.000,
 *   observacion 1–500.
 * - UmbralGeneralEntrada: umbral_general 0–1.000.000, observacion 1–500.
 * - VehiculoCrear/VehiculoActualizar: anio y kilometraje enteros JSON.
 */

const PART: Part = {
  id: '12', name: 'Filtro', providerId: '2', providerName: 'Frenos Chile', stock: 4,
  customThreshold: null, effectiveThreshold: 5, belowThreshold: true,
};
const providers = jest.fn().mockResolvedValue([{ id: '2', name: 'Frenos Chile', contact: 'x', partCount: 1 }]);

afterEach(() => cleanup());

async function fillNewPart(stock: string, threshold = '') {
  await fireEvent.changeText(screen.getByTestId('part-form-name'), 'Filtro');
  await fireEvent.press(screen.getByTestId('part-form-pick-provider'));
  await waitFor(() => expect(screen.getByTestId('part-form-provider-2')).toBeTruthy());
  await fireEvent.press(screen.getByTestId('part-form-provider-2'));
  await fireEvent.changeText(screen.getByTestId('part-form-stock'), stock);
  if (threshold) await fireEvent.changeText(screen.getByTestId('part-form-threshold'), threshold);
  await fireEvent.press(screen.getByTestId('part-form-submit'));
}

describe('PartForm según RepuestoCrear/RepuestoActualizar', () => {
  it('acepta los máximos publicados', async () => {
    const createPart = jest.fn().mockResolvedValue(PART);
    await renderWithProviders(<PartForm onSaved={jest.fn()} onCancel={jest.fn()} loadProviders={providers} createPart={createPart} />);
    await fillNewPart('1000000', '1000000');
    await waitFor(() => expect(createPart).toHaveBeenCalledWith({
      proveedor_id: 2, nombre: 'Filtro', stock_inicial: 1_000_000, umbral_particular: 1_000_000,
    }));
  });

  it.each([['1000001', ''], ['4', '1000001'], ['99999999999999999999', '']])(
    'rechaza stock %p / umbral %p fuera del contrato sin enviar',
    async (stock, threshold) => {
      const createPart = jest.fn().mockResolvedValue(PART);
      await renderWithProviders(<PartForm onSaved={jest.fn()} onCancel={jest.fn()} loadProviders={providers} createPart={createPart} />);
      await fillNewPart(stock, threshold);
      await waitFor(() => expect(screen.getByTestId('part-form-error')).toHaveTextContent(/1\.000\.000/));
      expect(createPart).not.toHaveBeenCalled();
    },
  );

  it('rechaza una observación de más de 500 caracteres', async () => {
    const updatePart = jest.fn().mockResolvedValue(PART);
    await renderWithProviders(<PartForm part={PART} onSaved={jest.fn()} onCancel={jest.fn()} loadProviders={providers} updatePart={updatePart} />);
    await fireEvent.changeText(screen.getByTestId('part-form-threshold'), '3');
    await fireEvent.changeText(screen.getByTestId('part-form-observation'), 'x'.repeat(501));
    await fireEvent.press(screen.getByTestId('part-form-submit'));
    await waitFor(() => expect(screen.getByTestId('part-form-error')).toHaveTextContent(/500/));
    expect(updatePart).not.toHaveBeenCalled();
  });

  it('acepta una observación de 500 caracteres', async () => {
    const updatePart = jest.fn().mockResolvedValue(PART);
    await renderWithProviders(<PartForm part={PART} onSaved={jest.fn()} onCancel={jest.fn()} loadProviders={providers} updatePart={updatePart} />);
    await fireEvent.changeText(screen.getByTestId('part-form-threshold'), '3');
    await fireEvent.changeText(screen.getByTestId('part-form-observation'), 'x'.repeat(500));
    await fireEvent.press(screen.getByTestId('part-form-submit'));
    await waitFor(() => expect(updatePart).toHaveBeenCalledWith('12', { umbral_particular: 3, observacion: 'x'.repeat(500) }));
  });
});

describe('umbral general según UmbralGeneralEntrada', () => {
  it('el servicio rechaza valores fuera de 0–1.000.000 y observaciones de más de 500 sin enviar', async () => {
    const put = jest.spyOn(apiClient, 'put').mockResolvedValue({ status: 200, data: {} });
    await expect(stockService.setGeneralThreshold(1_000_001)).rejects.toThrow(/1\.000\.000/);
    await expect(stockService.setGeneralThreshold(3, 'x'.repeat(501))).rejects.toThrow(/500/);
    expect(put).not.toHaveBeenCalled();
    await stockService.setGeneralThreshold(1_000_000, 'x'.repeat(500));
    expect(put).toHaveBeenCalledWith('/inventario/umbral-general', { umbral_general: 1_000_000, observacion: 'x'.repeat(500) });
    put.mockRestore();
  });

  it('el editor no envía un umbral superior al máximo', async () => {
    const service = {
      getGeneralThreshold: jest.fn().mockResolvedValue(5),
      setGeneralThreshold: jest.fn().mockResolvedValue(undefined),
    };
    await renderWithProviders(<GeneralThresholdEditor service={service} />);
    await fireEvent.press(screen.getByTestId('general-threshold-load'));
    await waitFor(() => expect(screen.getByTestId('general-threshold-value')).toBeTruthy());
    await fireEvent.changeText(screen.getByTestId('general-threshold-value'), '1000001');
    await fireEvent.press(screen.getByTestId('general-threshold-save'));
    await waitFor(() => expect(screen.getByText(/1\.000\.000/)).toBeTruthy());
    expect(service.setGeneralThreshold).not.toHaveBeenCalled();
  });
});

describe('VehicleForm: año y kilometraje', () => {
  const base = { plate: 'AB-CD-12', brand: 'Toyota', model: 'Yaris', year: '', mileage: '' };

  it('rechaza enteros que no se representan sin pérdida', () => {
    const { errors } = validateVehicleFields({ ...base, year: '99999999999999999999', mileage: '9007199254740993' }, 'create');
    expect(errors.year).toBeTruthy();
    expect(errors.mileage).toBeTruthy();
  });

  it('conserva los valores válidos', () => {
    expect(validateVehicleFields({ ...base, year: '2020', mileage: '120000' }, 'create')).toEqual({ errors: {}, year: 2020, mileage: 120000 });
  });
});
