import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';

import { StyleSheet, View } from 'react-native';

import { Button, Input } from '@/components/common';
import {
  GeneralThresholdEditor,
  PartForm,
  StockAlertsSection,
} from '@/components/inventory/PartManagement';
import { SparePartListView } from '@/components/parts/SparePartListView';
import { spacing } from '@/constants/theme';
import { partsService } from '@/services/parts.service';

/**
 * Inventario de repuestos del taller (Administrador).
 * Consulta GET /api/repuestos (MS3) con búsqueda `q` y filtro `bajo_umbral`
 * del contrato, registra repuestos (POST /api/repuestos) y abre su gestión.
 */
export default function RepuestosScreen() {
  const router = useRouter();
  const [draftQuery, setDraftQuery] = useState('');
  const [filters, setFilters] = useState({ query: '', belowThreshold: false });
  const [creating, setCreating] = useState(false);

  // Los filtros se mantienen al cargar más páginas: ambos usan los mismos.
  const active = filters.query !== '' || filters.belowThreshold;
  const loadSpareParts = useCallback(
    () => (active ? partsService.getSpareParts(undefined, filters) : partsService.getSpareParts()),
    [active, filters],
  );
  const loadMoreSpareParts = useCallback(
    (offset: number) =>
      active ? partsService.getSpareParts({ offset }, filters) : partsService.getSpareParts({ offset }),
    [active, filters],
  );
  const openPart = useCallback(
    (id: string) => router.push({ pathname: '/(admin)/repuestos/[id]' as never, params: { id } }),
    [router],
  );

  return (
    <SparePartListView
      eyebrow="Administración"
      loadSpareParts={loadSpareParts}
      loadMoreSpareParts={loadMoreSpareParts}
      onOpenPart={openPart}
      emptyMessage={
        active
          ? 'Ningún repuesto coincide con la búsqueda o el filtro.'
          : 'Todavía no hay repuestos registrados en el inventario.'
      }
      renderHeader={({ refresh }) => (
        <View style={styles.header}>
          {creating ? (
            <PartForm
              onCancel={() => setCreating(false)}
              onSaved={(part) => {
                setCreating(false);
                void refresh();
                openPart(part.id);
              }}
            />
          ) : (
            <Button testID="part-create-start" title="Registrar repuesto" onPress={() => setCreating(true)} />
          )}
          <Input
            testID="part-search"
            label="Buscar repuesto"
            value={draftQuery}
            onChangeText={setDraftQuery}
            maxLength={120}
            onSubmitEditing={() => setFilters((current) => ({ ...current, query: draftQuery.trim() }))}
          />
          <Button
            testID="part-search-submit"
            title="Buscar"
            variant="outline"
            onPress={() => setFilters((current) => ({ ...current, query: draftQuery.trim() }))}
          />
          <Button
            testID="part-filter-below"
            title={filters.belowThreshold ? 'Mostrar todos' : 'Solo bajo el umbral'}
            variant={filters.belowThreshold ? 'primary' : 'outline'}
            accessibilityState={{ selected: filters.belowThreshold }}
            onPress={() => setFilters((current) => ({ ...current, belowThreshold: !current.belowThreshold }))}
          />
          <StockAlertsSection onOpenPart={openPart} />
          <GeneralThresholdEditor />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginBottom: spacing.md },
});
