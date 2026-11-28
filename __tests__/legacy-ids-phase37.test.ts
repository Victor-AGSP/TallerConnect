import { apiClient } from '@/services/api/client';
import { RealOrderAdapter } from '@/services/orders.service';
import { RealVehicleAdapter } from '@/services/vehicles.service';
import { RealPartAdapter } from '@/services/parts.service';
import { RealBudgetAdapter } from '@/services/budgets.service';
import { mapProviderResponse } from '@/mappers/provider.mapper';
import { mapSparePartResponse, mapSupplierResponse } from '@/mappers/parts.mapper';
import { mapPartResponse } from '@/mappers/part.mapper';
import { mapVehicleResponse } from '@/mappers/vehicle.mapper';
import { mapUserResponse } from '@/mappers/auth.mapper';
import { mapBudgetSummaryResponse } from '@/mappers/budget.mapper';
import { mapOrderResponse } from '@/mappers/order.mapper';
import { budgetDetail } from '../test-utils/fixtures/sprint3-budget';
import { vehicleResponsePayloads } from '@/mocks/payloads/vehicle.payload';
import { buildAdminDashboardFromDomain } from '@/services/admin-dashboard.service';

const vehicle = vehicleResponsePayloads.completo;
const part = { repuesto_id: 12, proveedor_id: 2, nombre: 'QA', proveedor_nombre: 'QA', stock: 1,
  umbral_particular: null, umbral_efectivo: 2, bajo_umbral: true };
const order = { orden_id: 31, vehiculo_id: 1, ingreso_id: 18, estado_codigo: 2, mecanico_actual_id: null,
  creado_por_id: 99, creado_en: '2026-11-20T00:00:00Z', actualizado_en: '2026-11-20T00:00:00Z' };
afterEach(() => jest.restoreAllMocks());

it.each(['1e3', 'ot-00124', '01', '+1', ' 1 ', '9007199254740992'])('el alta de orden no transforma %p', async (value) => {
  const post = jest.spyOn(apiClient, 'post').mockRejectedValue(new Error('HTTP no permitido'));
  await expect(new RealOrderAdapter().createOrder({ vehiculo_id: value })).rejects.toThrow();
  expect(post).not.toHaveBeenCalled();
});

it.each(['ot-00124', '1e3', '01', '9007199254740992'])('las rutas reales rechazan %p antes de HTTP', async (value) => {
  const get = jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('HTTP no permitido'));
  await new RealOrderAdapter().getOrderById(value).catch(() => {});
  await new RealVehicleAdapter().getVehicleById(value).catch(() => {});
  await new RealPartAdapter().getPartById(value).catch(() => {});
  expect(get).not.toHaveBeenCalled();
});

it.each([0, -1, Number.MAX_SAFE_INTEGER + 1])('mappers de inventario rechazan ID %p', (id) => {
  expect(() => mapSparePartResponse({ ...part, repuesto_id: id })).toThrow();
  expect(() => mapPartResponse({ ...part, proveedor_id: id })).toThrow();
  expect(() => mapSupplierResponse({ proveedor_id: id, nombre: 'QA', contacto: 'QA', cantidad_repuestos: 0 })).toThrow();
});
it.each(['veh-001', '1e3', '01', ' 1 ', Number.MAX_SAFE_INTEGER + 1, -1, 0])('el mapper de vehículos rechaza %p', (id) => {
  expect(() => mapVehicleResponse({ id, license_plate: 'QA12', brand: 'QA', model: 'QA', year: null, mileage: null, ownerId: 1 } as never)).toThrow();
});
it.each([0, -1, Number.MAX_SAFE_INTEGER + 1])('presupuesto/usuario/orden rechazan ID %p', (id) => {
  expect(() => mapBudgetSummaryResponse({ ...budgetDetail, presupuesto_id: id })).toThrow();
  expect(() => mapUserResponse({ id, email: 'qa@example.invalid', full_name: 'QA', roles: ['cliente'], is_active: true })).toThrow();
  expect(() => mapOrderResponse({ ...order, orden_id: id })).toThrow();
});
// Integración final: el formato anterior exige IDs numéricos y año/kilometraje
// presentes (Leo e33c215, contrato MS2); un ID en texto ya no se acepta.
it('conserva aliases de campos con IDs enteros exactos, sin extraer prefijos', () => {
  expect(mapVehicleResponse({ id: 12, license_plate: 'QA12', brand: 'QA', model: 'QA', year: null, mileage: null, ownerId: 4 })).toMatchObject({ id: '12', ownerId: '4' });
  expect(() => mapVehicleResponse({ id: '12', license_plate: 'QA12', brand: 'QA', model: 'QA', year: null, mileage: null, ownerId: 4 } as never)).toThrow();
  expect(mapSparePartResponse({ ...part, repuesto_id: Number.MAX_SAFE_INTEGER }).id).toBe(String(Number.MAX_SAFE_INTEGER));
});
it('el resumen no asocia un presupuesto prefijado a una orden numérica distinta', () => {
  const result = buildAdminDashboardFromDomain({ vehicles: [mapVehicleResponse(vehicle)], orders: [mapOrderResponse(order)],
    budgets: [{ ...mapBudgetSummaryResponse(budgetDetail), orderId: 'ot-00031' }], parts: [], providers: [], notifications: [] });
  expect(result.pendingApprovalRows[0].vehicle).toBe('Por asignar');
});

it('presupuesto y proveedor validan también sus límites de lectura', async () => {
  const get = jest.spyOn(apiClient, 'get').mockRejectedValue(new Error('HTTP no permitido'));
  await new RealBudgetAdapter().getBudgetVersion('ot-00124', 1).catch(() => {});
  expect(get).not.toHaveBeenCalled();
  expect(() => mapProviderResponse({ proveedor_id: Number.MAX_SAFE_INTEGER + 1, nombre: 'QA', contacto: 'QA', cantidad_repuestos: 0 })).toThrow();
});
it('rechaza aliases de ID contradictorios en la misma respuesta', () => {
  expect(() => mapVehicleResponse({ ...vehicle, id: 999 })).toThrow();
  expect(() => mapVehicleResponse({ ...vehicle, ownerId: 999 })).toThrow();
});
