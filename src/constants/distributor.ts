/** Catálogo de TipoDistribuidor de MS3, compartido por repuestos y proveedores. */
export const DISTRIBUTOR_TYPES = ['oficial', 'generico'] as const;
export type DistributorType = (typeof DISTRIBUTOR_TYPES)[number];
