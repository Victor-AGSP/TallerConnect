import { act, cleanup, renderHook, renderWithProviders, screen, waitFor } from '../test-utils';
import { VehicleListScreen } from '@/components/vehicles/VehicleListScreen';
import { useOffsetList } from '@/hooks/useOffsetList';
import { apiClient } from '@/services/api/client';
import { getAllMs2Pages } from '@/services/api/pagination';
import { advanceSession } from '@/services/api/session-identity';

const original = apiClient.defaults.adapter;
afterEach(() => { apiClient.defaults.adapter = original; jest.restoreAllMocks(); cleanup(); });
const rows = (offset: number, length: number) => Array.from({ length }, (_, i) => ({ id: String(offset + i + 1) }));

it('la pantalla de vehículos conserva hasMore del servidor en una página corta', async () => {
  apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: '',
    headers: { 'x-total-count': '120' }, data: [{ vehiculo_id: 12, cliente_id: 4,
      patente: 'QA12', marca: 'Toyota', modelo: 'QA', anio: 2020, kilometraje: 10,
      creado_en: '2026-11-20T00:00:00Z', actualizado_en: '2026-11-20T00:00:00Z' }] });
  await renderWithProviders(<VehicleListScreen role="administrador" />);
  await waitFor(() => expect(screen.getByText('QA12')).toBeTruthy());
  expect(screen.getByTestId('vehicles-load-more')).toBeTruthy();
});

it('un servidor que ignora offset no permite cargar indefinidamente la misma página', async () => {
  const load = jest.fn().mockResolvedValue(rows(0, 2));
  const { result } = await renderHook(() => useOffsetList(load, 2));
  await waitFor(() => expect(result.current.hasMore).toBe(true));
  await act(() => result.current.loadMore());
  expect(result.current.error).toMatch(/sin avance|repitió/);
  expect(result.current.hasMore).toBe(false);
  await act(() => result.current.loadMore());
  expect(load).toHaveBeenCalledTimes(2);
  expect(result.current.items).toHaveLength(2);
});

it('el barrido no acepta como éxito una última página repetida', async () => {
  apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: '',
    headers: { 'x-total-count': '200' }, data: rows(0, 100) });
  await expect(getAllMs2Pages('/ordenes')).rejects.toThrow(/sin avance|repitió/);
});

it('el barrido no mezcla páginas de dos sesiones', async () => {
  let calls = 0;
  apiClient.defaults.adapter = async (config) => {
    calls++;
    advanceSession();
    return { config, status: 200, statusText: '', headers: { 'x-total-count': '200' }, data: rows(config.params.desde, 100) };
  };
  await expect(getAllMs2Pages('/ordenes')).rejects.toThrow();
  expect(calls).toBe(1);
});

it('el presupuesto vence aunque las promesas inmediatas no cedan al temporizador', async () => {
  let clock = 0;
  jest.spyOn(Date, 'now').mockImplementation(() => clock);
  apiClient.defaults.adapter = async (config) => {
    clock += 20;
    return { config, status: 200, statusText: '', headers: { 'x-total-count': '1000' }, data: rows(config.params.desde, 100) };
  };
  await expect(getAllMs2Pages('/ordenes', { budgetMs: 30 })).rejects.toMatchObject({ name: 'ListTooLargeError' });
});

it('un total inferior a las filas recibidas se informa como incompatible', async () => {
  apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: '',
    headers: { 'x-total-count': '1' }, data: rows(0, 2) });
  await expect(getAllMs2Pages('/ordenes')).rejects.toThrow(/total|incompatible/);
});
