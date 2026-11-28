import { cleanup, renderWithProviders, resetStores, screen } from '../test-utils';
import MisVehiculosScreen from '@/app/(cliente)/mis-vehiculos';
import VehiculosAsignadosScreen from '@/app/(mecanico)/vehiculos-asignados';
import VehiculosScreen from '@/app/(admin)/vehiculos';
import { VehicleListScreen } from '@/components/vehicles/VehicleListScreen';
import { EMPTY_STATE_COPY } from '@/constants/emptyStates';
import { vehiclesService } from '@/services/vehicles.service';

// Cambiar el catálogo debe cambiar la UI efectiva, no solo una constante sin consumidores.
jest.mock('@/constants/emptyStates', () => {
  const { EMPTY_STATE_COPY: copy } = jest.requireActual<typeof import('@/constants/emptyStates')>('@/constants/emptyStates');
  return { EMPTY_STATE_COPY: { ...copy, vehicles: {
    ...copy.vehicles,
    title: 'Vehículos vacíos — catálogo de prueba',
    clientMessage: 'Cliente vacío — catálogo de prueba',
    mechanicMessage: 'Mecánico vacío — catálogo de prueba',
    adminMessage: 'Administrador vacío — catálogo de prueba',
  } } };
});

const cases = [
  { role: 'cliente', Screen: MisVehiculosScreen, method: 'getMyVehicles', message: 'clientMessage', scope: 'mine' },
  { role: 'mecanico', Screen: VehiculosAsignadosScreen, method: 'getAssignedVehicles', message: 'mechanicMessage', scope: 'assigned' },
  { role: 'administrador', Screen: VehiculosScreen, method: 'getVehicles', message: 'adminMessage', scope: undefined },
] as const;

beforeEach(() => resetStores());
afterEach(() => { cleanup(); jest.restoreAllMocks(); });

it.each(cases)('ruta de $role consume título/mensaje compartidos y su propio servicio', async ({ Screen, method, message }) => {
  const query = jest.spyOn(vehiclesService, method).mockResolvedValue([]);
  await renderWithProviders(<Screen />);
  expect(await screen.findByText(EMPTY_STATE_COPY.vehicles.title)).toBeTruthy();
  expect(screen.getByText(EMPTY_STATE_COPY.vehicles[message])).toBeTruthy();
  expect(query).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId('vehicle-list-error')).toBeNull();
});

it.each(cases)('lista paginada de $role usa el mismo catálogo y conserva su alcance', async ({ role, message, scope }) => {
  const query = jest.spyOn(vehiclesService, 'getVehiclesPage').mockResolvedValue({
    items: [], total: 0, hasMore: false, nextOffset: 0,
  });
  await renderWithProviders(<VehicleListScreen role={role} />);
  expect(await screen.findByText(EMPTY_STATE_COPY.vehicles.title)).toBeTruthy();
  expect(screen.getByText(EMPTY_STATE_COPY.vehicles[message])).toBeTruthy();
  const expected = expect.objectContaining({ skip: 0, limit: 100 });
  if (scope) expect(query).toHaveBeenCalledWith(expected, scope);
  else expect(query).toHaveBeenCalledWith(expected);
});

it('un error de consulta permanece separado del estado vacío compartido', async () => {
  jest.spyOn(vehiclesService, 'getVehiclesPage').mockRejectedValue(new Error('Servicio indisponible'));
  await renderWithProviders(<VehicleListScreen role="cliente" />);
  expect(await screen.findByTestId('vehicles-error')).toBeTruthy();
  expect(screen.queryByText(EMPTY_STATE_COPY.vehicles.title)).toBeNull();
  expect(screen.queryByTestId('vehicles-empty')).toBeNull();
});
