/**
 * Nombres públicos de inventario para los mismos DTO contractuales de MS3.
 * Se mantienen los imports existentes sin volver a definir sus campos/reglas.
 */
export type {
  PartResponseDto as SparePartResponseDto,
  PartPageResponseDto as SparePartsPageDto,
} from './part.dto';

export type {
  ProviderResponseDto as SupplierResponseDto,
  ProviderDetailResponseDto as SupplierDetailResponseDto,
  ProviderPageResponseDto as SuppliersPageDto,
} from './provider.dto';
