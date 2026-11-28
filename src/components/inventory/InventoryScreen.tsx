
import { useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ENV } from '@/config/env';
import { SparePartListView } from '@/components/parts/SparePartListView';
import { SupplierListView } from '@/components/parts/SupplierListView';
import { SupplierDetailView } from '@/components/parts/SupplierDetailView';
import { partsService } from '@/services/parts.service';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppScreen } from '@/components/layout/AppScreen';
import { BackButton } from '@/components/layout/BackButton';
import { Button, Card, Input } from '@/components/common';
import { colors, radius, spacing } from '@/constants/theme';

import { getParts, getProviders } from '@/services';

type InventoryTab = 'parts' | 'providers';



const loadSpareParts = () => partsService.getSpareParts();
const loadMoreSpareParts = (offset: number) => partsService.getSpareParts({ offset });
const loadSuppliers = () => partsService.getSuppliers();
const loadMoreSuppliers = (offset: number) => partsService.getSuppliers({ offset });
const loadSupplier = (id: string) => partsService.getSupplierById(id);

const formatCLP = (amount: number) =>
  amount.toLocaleString('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  });

export function InventoryScreen() {
  return ENV.USE_DEMO_DATA ? <DemoInventoryScreen /> : <RealInventoryScreen />;
}

function RealInventoryScreen() {
  const [activeTab, setActiveTab] = useState<InventoryTab>('parts');
  const [supplierId, setSupplierId] = useState<string | undefined>();
  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView edges={['top', 'left', 'right']}>
        {/* «‹ Atrás» arriba a la izquierda, sobre las pestañas, como en el resto de pantallas. */}
        <BackButton />
        <View style={styles.tabs}>
          <View style={styles.tabButton}>
            <Button title="Repuestos" variant={activeTab === 'parts' ? 'primary' : 'outline'}
              onPress={() => { setActiveTab('parts'); setSupplierId(undefined); }} />
          </View>
          <View style={styles.tabButton}>
            <Button title="Proveedores" variant={activeTab === 'providers' ? 'primary' : 'outline'}
              onPress={() => { setActiveTab('providers'); setSupplierId(undefined); }} />
          </View>
        </View>
      </SafeAreaView>
      {activeTab === 'parts' ? (
        <SparePartListView showBack={false} safeAreaTop={false} eyebrow="Inventario" loadSpareParts={loadSpareParts} loadMoreSpareParts={loadMoreSpareParts} />
      ) : supplierId ? (
        <SupplierDetailView key={supplierId} showBack={false} safeAreaTop={false} eyebrow="Inventario" supplierId={supplierId} loadSupplier={loadSupplier} />
      ) : (
        <SupplierListView showBack={false} safeAreaTop={false} eyebrow="Inventario" loadSuppliers={loadSuppliers}
          loadMoreSuppliers={loadMoreSuppliers} onSelectSupplier={setSupplierId} />
      )}
    </View>
  );
}

function DemoInventoryScreen() {
  const demoParts = useMemo(() => getParts(), []);
  const demoProviders = useMemo(() => getProviders(), []);
  const [activeTab, setActiveTab] = useState<InventoryTab>('parts');
  const [search, setSearch] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null,
  );

  const normalizedSearch = search.trim().toLocaleLowerCase('es-CL');

  const filteredParts = useMemo(
    () =>
      demoParts.filter((part) =>
        [part.id, part.name, part.providerName].some((value) =>
          value.toLocaleLowerCase('es-CL').includes(normalizedSearch),
        ),
      ),
    [normalizedSearch, demoParts],
  );

  const filteredProviders = useMemo(
    () =>
      demoProviders.filter((provider) =>
        [
          provider.id,
          provider.name,
          provider.contact,
          provider.phone,
        ].some((value) =>
          value.toLocaleLowerCase('es-CL').includes(normalizedSearch),
        ),
      ),
    [normalizedSearch, demoProviders],
  );

  const lowStockCount = demoParts.filter(
    (part) => part.stock <= part.minimumStock,
  ).length;

  const outOfStockCount = demoParts.filter(
    (part) => part.stock === 0,
  ).length;

  const selectedProvider = demoProviders.find(
    (provider) => provider.id === selectedProviderId,
  );

  function changeTab(tab: InventoryTab) {
    setActiveTab(tab);
    setSearch('');
    setSelectedProviderId(null);
  }

  return (
    <AppScreen
      eyebrow="Gestión del taller"
      title="Inventario"
      subtitle="Consulta los repuestos disponibles y la información de sus proveedores."
    >
      <View style={styles.tabs}>
        <View style={styles.tabButton}>
          <Button
            title="Repuestos"
            variant={activeTab === 'parts' ? 'primary' : 'outline'}
            onPress={() => changeTab('parts')}
          />
        </View>

        <View style={styles.tabButton}>
          <Button
            title="Proveedores"
            variant={activeTab === 'providers' ? 'primary' : 'outline'}
            onPress={() => changeTab('providers')}
          />
        </View>
      </View>

      <View style={styles.metrics}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>{demoParts.length}</Text>
          <Text style={styles.metricLabel}>Repuestos</Text>
        </View>

        <View style={styles.metric}>
          <Text style={styles.metricValue}>{demoProviders.length}</Text>
          <Text style={styles.metricLabel}>Proveedores</Text>
        </View>

        <View style={styles.metric}>
          <Text style={[styles.metricValue, styles.warningText]}>
            {lowStockCount}
          </Text>
          <Text style={styles.metricLabel}>Stock bajo</Text>
        </View>
      </View>

      {outOfStockCount > 0 ? (
        <View style={styles.alert}>
          <Text style={styles.alertTitle}>
            Atención: hay repuestos agotados
          </Text>
          <Text style={styles.alertText}>
            {outOfStockCount} repuesto(s) tienen stock igual a cero.
            Revisa el inventario antes de asignarlos a una orden.
          </Text>
        </View>
      ) : null}

      <Input
        label={activeTab === 'parts' ? 'Buscar repuesto' : 'Buscar proveedor'}
        value={search}
        onChangeText={setSearch}
        placeholder={
          activeTab === 'parts'
            ? 'Nombre, código o proveedor'
            : 'Nombre, correo o teléfono'
        }
        returnKeyType="search"
        autoCapitalize="none"
      />

      {activeTab === 'parts' ? (
        <View style={styles.results}>
          <Text style={styles.sectionTitle}>Catálogo de repuestos</Text>

          {filteredParts.length === 0 ? (
            <Card>
              <Text style={styles.emptyTitle}>
                No se encontraron repuestos
              </Text>
              <Text style={styles.muted}>
                Prueba con otro nombre, código o proveedor.
              </Text>
            </Card>
          ) : (
            filteredParts.map((part) => (
              <Card key={part.id} style={styles.resultCard}>
                <View style={styles.cardHeading}>
                  <View style={styles.cardHeadingText}>
                    <Text style={styles.partName}>{part.name}</Text>
                    <Text style={styles.muted}>{part.id}</Text>
                  </View>

                  <StockBadge
                    stock={part.stock}
                    minimumStock={part.minimumStock}
                  />
                </View>

                <View style={styles.separator} />

                <InfoRow label="Proveedor" value={part.providerName} />
                <InfoRow
                  label="Stock disponible"
                  value={`${part.stock} unidades`}
                />
                <InfoRow
                  label="Stock mínimo"
                  value={`${part.minimumStock} unidades`}
                />

                <View style={styles.priceRow}>
                  <Text style={styles.muted}>Precio referencial</Text>
                  <Text style={styles.price}>{formatCLP(part.price)}</Text>
                </View>
              </Card>
            ))
          )}
        </View>
      ) : (
        <View style={styles.results}>
          {selectedProvider ? (
            <>
              <Button
                title="Volver a proveedores"
                variant="outline"
                onPress={() => setSelectedProviderId(null)}
              />

              <Card>
                <Text style={styles.providerName}>
                  {selectedProvider.name}
                </Text>
                <Text style={styles.muted}>{selectedProvider.id}</Text>

                <View style={styles.separator} />

                <InfoRow
                  label="Contacto"
                  value={selectedProvider.contact}
                />
                <InfoRow
                  label="Teléfono"
                  value={selectedProvider.phone}
                />
                <InfoRow
                  label="Repuestos asociados"
                  value={`${selectedProvider.parts.length}`}
                />
              </Card>

              <Text style={styles.sectionTitle}>
                Repuestos del proveedor
              </Text>

              {demoParts
                .filter((part) =>
                  selectedProvider.parts.includes(part.id),
                )
                .map((part) => (
                  <Card key={part.id} style={styles.resultCard}>
                    <Text style={styles.partName}>{part.name}</Text>
                    <Text style={styles.muted}>{part.id}</Text>

                    <View style={styles.priceRow}>
                      <Text style={styles.muted}>
                        Stock: {part.stock} unidades
                      </Text>
                      <Text style={styles.price}>
                        {formatCLP(part.price)}
                      </Text>
                    </View>
                  </Card>
                ))}
            </>
          ) : filteredProviders.length === 0 ? (
            <Card>
              <Text style={styles.emptyTitle}>
                No se encontraron proveedores
              </Text>
              <Text style={styles.muted}>
                Prueba con otro nombre, correo o teléfono.
              </Text>
            </Card>
          ) : (
            filteredProviders.map((provider) => (
              <Card key={provider.id} style={styles.resultCard}>
                <Text style={styles.providerName}>{provider.name}</Text>
                <Text style={styles.muted}>{provider.id}</Text>

                <View style={styles.separator} />

                <InfoRow label="Correo" value={provider.contact} />
                <InfoRow label="Teléfono" value={provider.phone} />
                <InfoRow
                  label="Repuestos asociados"
                  value={`${provider.parts.length}`}
                />

                <Button
                  title="Ver detalle del proveedor"
                  variant="outline"
                  onPress={() => setSelectedProviderId(provider.id)}
                  style={styles.detailButton}
                />
              </Card>
            ))
          )}
        </View>
      )}
    </AppScreen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function StockBadge({
  stock,
  minimumStock,
}: {
  stock: number;
  minimumStock: number;
}) {
  const exhausted = stock === 0;
  const low = stock > 0 && stock <= minimumStock;

  return (
    <View
      style={[
        styles.stockBadge,
        exhausted && styles.stockExhausted,
        low && styles.stockLow,
        !exhausted && !low && styles.stockAvailable,
      ]}
    >
      <Text
        style={[
          styles.stockText,
          exhausted && styles.stockExhaustedText,
          low && styles.stockLowText,
          !exhausted && !low && styles.stockAvailableText,
        ]}
      >
        {exhausted ? 'Agotado' : low ? 'Stock bajo' : 'Disponible'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  tabButton: {
    flexGrow: 1,
    flexBasis: 130,
    minWidth: 0,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metric: {
    flexGrow: 1,
    flexBasis: 95,
    minWidth: 0,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricValue: {
    color: colors.primary,
    fontSize: 23,
    fontWeight: '900',
  },
  metricLabel: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 15,
    flexShrink: 1,
  },
  warningText: {
    color: colors.warning,
  },
  alert: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warning,
    gap: spacing.xs,
  },
  alertTitle: {
    color: colors.text,
    fontWeight: '800',
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
  },
  alertText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  results: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.primary,
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '900',
    flexShrink: 1,
  },
  resultCard: {
    gap: spacing.sm,
  },
  cardHeading: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardHeadingText: {
    flex: 1,
    minWidth: 140,
    gap: spacing.xs,
  },
  partName: {
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    flexShrink: 1,
  },
  providerName: {
    color: colors.primary,
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '900',
    flexShrink: 1,
  },
  muted: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    flexShrink: 1,
  },
  separator: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  infoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  infoLabel: {
    flex: 1,
    minWidth: 100,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  infoValue: {
    flex: 1,
    minWidth: 110,
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  priceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  price: {
    color: colors.primary,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '900',
    flexShrink: 1,
  },
  stockBadge: {
    maxWidth: 105,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  stockText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  stockAvailable: {
    backgroundColor: colors.successSoft,
  },
  stockAvailableText: {
    color: colors.success,
  },
  stockLow: {
    backgroundColor: colors.warningSoft,
  },
  stockLowText: {
    color: colors.warning,
  },
  stockExhausted: {
    backgroundColor: colors.dangerSoft,
  },
  stockExhaustedText: {
    color: colors.danger,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '800',
    marginBottom: spacing.xs,
    flexShrink: 1,
  },
  detailButton: {
    marginTop: spacing.sm,
  },
  demoNote: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
});
