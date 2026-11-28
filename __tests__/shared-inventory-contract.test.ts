import * as partMapper from '@/mappers/part.mapper';
import * as providerMapper from '@/mappers/provider.mapper';
import { mapSparePartResponse, mapSupplierResponse } from '@/mappers/parts.mapper';
import { partResponsePayloads } from '@/mocks/payloads/part.payload';
import { providerDetailPayloads } from '@/mocks/payloads/provider.payload';
import type { SparePartResponseDto } from '@/dto/parts.dto';

afterEach(() => jest.restoreAllMocks());

it('la proyección SparePart consume la transformación común, sin otra regla de stock/umbral', () => {
  const dto = partResponsePayloads.conStock;
  const mapped = { ...partMapper.mapPartResponse(dto), stock: 27, effectiveThreshold: 9, belowThreshold: true };
  const common = jest.spyOn(partMapper, 'mapPartResponse').mockReturnValueOnce(mapped);
  expect(mapSparePartResponse(dto)).toEqual({
    id: mapped.id, name: mapped.name, supplierId: mapped.providerId, supplierName: mapped.providerName,
    stock: 27, ownThreshold: mapped.customThreshold, effectiveThreshold: 9, belowThreshold: true,
  });
  expect(common).toHaveBeenCalledTimes(1);
});

it('la proyección Supplier consume la transformación común y solo adapta el nombre del conteo', () => {
  const dto = providerDetailPayloads.conRepuestos;
  const mapped = { ...providerMapper.mapProviderResponse(dto), partCount: 17 };
  const common = jest.spyOn(providerMapper, 'mapProviderResponse').mockReturnValueOnce(mapped);
  expect(mapSupplierResponse(dto)).toEqual({ id: mapped.id, name: mapped.name, contact: mapped.contact, partsCount: 17 });
  expect(common).toHaveBeenCalledTimes(1);
});

it.each(['7', 0, NaN, Number.MAX_SAFE_INTEGER + 1])('adaptador de inventario conserva rechazo del ID numérico inválido %s', (id) => {
  const dto = { ...partResponsePayloads.conStock, repuesto_id: id } as unknown as SparePartResponseDto;
  expect(() => mapSparePartResponse(dto)).toThrow('La respuesta del servicio de inventario no es válida.');
});
