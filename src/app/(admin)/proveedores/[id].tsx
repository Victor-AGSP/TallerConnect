import { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ProviderActions } from '@/components/inventory/PartManagement';
import { SupplierDetailView } from '@/components/parts/SupplierDetailView';
import { partsService } from '@/services/parts.service';

/**
 * Detalle de un proveedor con sus repuestos (GET /api/proveedores/{id}),
 * edición (PATCH) y eliminación (DELETE, solo sin repuestos). Administrador.
 */
export default function ProveedorScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();

  const loadSupplier = useCallback(
    (supplierId: string) => partsService.getSupplierById(supplierId),
    [],
  );

  return (
    <SupplierDetailView
      eyebrow="Administración"
      supplierId={id}
      loadSupplier={loadSupplier}
      renderActions={(supplier, { refresh }) => (
        <ProviderActions
          key={supplier.id}
          provider={supplier}
          onChanged={() => void refresh()}
          onDeleted={() => router.replace('/(admin)/proveedores' as never)}
        />
      )}
    />
  );
}
