import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';

import { StyleSheet, View } from 'react-native';

import { Button, Input } from '@/components/common';
import { ProviderForm } from '@/components/inventory/PartManagement';
import { SupplierListView } from '@/components/parts/SupplierListView';
import { spacing } from '@/constants/theme';
import { partsService } from '@/services/parts.service';

/**
 * Proveedores de repuestos (Administrador). GET /api/proveedores con
 * búsqueda `q`; alta con POST /api/proveedores.
 */
export default function ProveedoresScreen() {
  const router = useRouter();
  const [draftQuery, setDraftQuery] = useState('');
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  // Sin búsqueda se mantiene la llamada original; con búsqueda, en todas las páginas.
  const loadSuppliers = useCallback(
    () => (query ? partsService.getSuppliers(undefined, { query }) : partsService.getSuppliers()),
    [query],
  );
  const loadMoreSuppliers = useCallback(
    (offset: number) =>
      query ? partsService.getSuppliers({ offset }, { query }) : partsService.getSuppliers({ offset }),
    [query],
  );

  const openSupplier = useCallback(
    (supplierId: string) => router.push(`/(admin)/proveedores/${supplierId}` as never),
    [router],
  );

  return (
    <SupplierListView
      eyebrow="Administración"
      loadSuppliers={loadSuppliers}
      loadMoreSuppliers={loadMoreSuppliers}
      onSelectSupplier={openSupplier}
      renderHeader={({ refresh }) => (
        <View style={styles.header}>
          {creating ? (
            <ProviderForm
              onCancel={() => setCreating(false)}
              onSaved={(provider) => {
                setCreating(false);
                void refresh();
                openSupplier(provider.id);
              }}
            />
          ) : (
            <Button testID="provider-create-start" title="Registrar proveedor" onPress={() => setCreating(true)} />
          )}
          <Input
            testID="provider-search"
            label="Buscar proveedor"
            value={draftQuery}
            onChangeText={setDraftQuery}
            maxLength={120}
            onSubmitEditing={() => setQuery(draftQuery.trim())}
          />
          <Button testID="provider-search-submit" title="Buscar" variant="outline" onPress={() => setQuery(draftQuery.trim())} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginBottom: spacing.md },
});
