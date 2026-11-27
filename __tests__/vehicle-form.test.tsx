import { act } from '@testing-library/react-native';
import type { InternalAxiosRequestConfig } from 'axios';

import { cleanup, fireEvent, renderWithProviders, resetStores, screen, waitFor } from '../test-utils';
import { VehicleForm, validateVehicleFields } from '@/components/vehicles/VehicleForm';
import type { Vehicle } from '@/models/vehicle.model';
import { apiClient } from '@/services/api/client';
import { vehiclesService } from '@/services/vehicles.service';

const VEHICLE: Vehicle = { id: '12', plate: 'AB1234', brand: 'Kia', model: 'Rio', year: 2020, mileage: 1000, ownerId: '7' };

beforeEach(() => resetStores());
afterEach(cleanup);

describe('validación de VehiculoCrear / VehiculoActualizar', () => {
  const base = { plate: 'AB1234', brand: 'Kia', model: 'Rio', year: '', mileage: '' };
  it('acepta cualquier patente no vacía (el contrato no impone formato)', () => {
    expect(validateVehicleFields({ ...base, plate: 'x-1' }, 'create').errors).toEqual({});
  });
  it.each([
    ['patente vacía', { plate: '  ' }, 'plate'],
    ['marca vacía', { brand: '' }, 'brand'],
    ['modelo de 61 caracteres', { model: 'm'.repeat(61) }, 'model'],
    ['año no entero', { year: '20.5' }, 'year'],
    ['kilometraje no numérico', { mileage: 'mucho' }, 'mileage'],
  ])('rechaza %s', (_c, patch, field) => {
    expect(validateVehicleFields({ ...base, ...patch }, 'create').errors).toHaveProperty(field);
  });
});

describe('registro de vehículo', () => {
  it('envía POST /vehiculos con el cuerpo del contrato', async () => {
    const original = apiClient.defaults.adapter;
    const requests: InternalAxiosRequestConfig[] = [];
    apiClient.defaults.adapter = (config) => {
      requests.push(config);
      return Promise.resolve({
        data: { vehiculo_id: 40, cliente_id: 7, patente: 'ZZ9999', marca: 'Kia', modelo: 'Rio', anio: 2021, kilometraje: null },
        status: 201, statusText: '', headers: {}, config,
      });
    };
    const onSaved = jest.fn();
    try {
      await renderWithProviders(<VehicleForm onSaved={onSaved} />);
      await fireEvent.changeText(screen.getByTestId('vehicle-form-plate'), ' zz9999 ');
      await fireEvent.changeText(screen.getByTestId('vehicle-form-brand'), 'Kia');
      await fireEvent.changeText(screen.getByTestId('vehicle-form-model'), 'Rio');
      await fireEvent.changeText(screen.getByTestId('vehicle-form-year'), '2021');
      await fireEvent.press(screen.getByTestId('vehicle-form-submit'));

      await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: '40' })));
      expect(requests[0].method).toBe('post');
      expect(requests[0].url).toBe('/vehiculos');
      expect(JSON.parse(String(requests[0].data))).toMatchObject({ marca: 'Kia', modelo: 'Rio', anio: 2021 });
    } finally {
      apiClient.defaults.adapter = original;
    }
  });

  it('muestra el 409 de patente duplicada y conserva los datos', async () => {
    const createVehicle = jest.fn().mockRejectedValue(new Error('La patente ya está registrada.'));
    await renderWithProviders(<VehicleForm onSaved={jest.fn()} createVehicle={createVehicle} />);
    await fireEvent.changeText(screen.getByTestId('vehicle-form-plate'), 'AB1234');
    await fireEvent.changeText(screen.getByTestId('vehicle-form-brand'), 'Kia');
    await fireEvent.changeText(screen.getByTestId('vehicle-form-model'), 'Rio');
    await fireEvent.press(screen.getByTestId('vehicle-form-submit'));

    await waitFor(() => expect(screen.getByTestId('vehicle-form-error')).toHaveTextContent('La patente ya está registrada.'));
    expect(screen.getByTestId('vehicle-form-plate').props.value).toBe('AB1234');
  });

  it('no envía si faltan campos obligatorios', async () => {
    const createVehicle = jest.fn();
    await renderWithProviders(<VehicleForm onSaved={jest.fn()} createVehicle={createVehicle} />);
    await fireEvent.press(screen.getByTestId('vehicle-form-submit'));
    expect(createVehicle).not.toHaveBeenCalled();
    expect(screen.getByText('La patente es obligatoria.')).toBeTruthy();
  });

  it('dos pulsaciones seguidas registran un solo vehículo', async () => {
    let resolve: (v: Vehicle) => void = () => {};
    const createVehicle = jest.fn(() => new Promise<Vehicle>((r) => { resolve = r; }));
    await renderWithProviders(<VehicleForm onSaved={jest.fn()} createVehicle={createVehicle} />);
    await fireEvent.changeText(screen.getByTestId('vehicle-form-plate'), 'AB1');
    await fireEvent.changeText(screen.getByTestId('vehicle-form-brand'), 'Kia');
    await fireEvent.changeText(screen.getByTestId('vehicle-form-model'), 'Rio');
    const submit = screen.getByTestId('vehicle-form-submit');
    await act(async () => {
      fireEvent.press(submit);
      fireEvent.press(submit);
    });
    await act(async () => resolve(VEHICLE));
    expect(createVehicle).toHaveBeenCalledTimes(1);
  });
});

describe('edición de vehículo', () => {
  it('envía solo los campos modificados; la patente no es editable', async () => {
    const updateVehicle = jest.fn().mockResolvedValue({ ...VEHICLE, mileage: 5000 });
    const onSaved = jest.fn();
    await renderWithProviders(<VehicleForm vehicle={VEHICLE} onSaved={onSaved} updateVehicle={updateVehicle} />);
    expect(screen.queryByTestId('vehicle-form-plate')).toBeNull();

    await fireEvent.changeText(screen.getByTestId('vehicle-form-mileage'), '5000');
    await fireEvent.press(screen.getByTestId('vehicle-form-submit'));

    await waitFor(() => expect(updateVehicle).toHaveBeenCalledWith('12', { kilometraje: 5000 }));
    expect(onSaved).toHaveBeenCalled();
  });

  it('sin cambios no envía la solicitud', async () => {
    const updateVehicle = jest.fn();
    await renderWithProviders(<VehicleForm vehicle={VEHICLE} onSaved={jest.fn()} updateVehicle={updateVehicle} />);
    await fireEvent.press(screen.getByTestId('vehicle-form-submit'));
    expect(updateVehicle).not.toHaveBeenCalled();
    expect(screen.getByTestId('vehicle-form-error')).toHaveTextContent('No hay cambios que guardar.');
  });

  it('el PATCH real usa /vehiculos/{id}', async () => {
    const spy = jest.spyOn(apiClient, 'patch').mockResolvedValue({
      data: { vehiculo_id: 12, cliente_id: 7, patente: 'AB1234', marca: 'Kia', modelo: 'Rio', anio: 2022, kilometraje: 1000 },
    } as never);
    await vehiclesService.updateVehicle('12', { anio: 2022 });
    expect(spy).toHaveBeenCalledWith('/vehiculos/12', { anio: 2022 });
    spy.mockRestore();
  });
});
