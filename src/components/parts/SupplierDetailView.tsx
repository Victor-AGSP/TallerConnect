import { EMPTY_STATE_COPY } from '@/constants/emptyStates';
import { useMemo, type ReactNode } from 'react';

import { StyleSheet, Text } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Loading,
} from '@/components/common';
import { AppScreen } from '@/components/layout/AppScreen';
import { SparePartCard } from '@/components/parts/SparePartCard';
import { useDataQuery } from '@/hooks/useDataQuery';
import { colors, spacing } from '@/constants/theme';
import type { SupplierDetail } from '@/models/parts.model';

export interface SupplierDetailViewProps {
  eyebrow: string;

  /** `false` cuando el contenedor ya muestra «‹ Atrás» (p. ej. inventario con pestañas). */
  showBack?: boolean;
  safeAreaTop?: boolean;

  /** Identificador recibido en la ruta. Puede llegar vacío o ausente. */
  supplierId?: string;

  /**
   * Consulta el detalle al servicio. Debe ser estable entre renderizados
   * porque dispara la carga.
   */
  loadSupplier: (id: string) => Promise<SupplierDetail>;

  /** Acciones sobre el proveedor cargado (edición y eliminación, Administrador). */
  renderActions?: (supplier: SupplierDetail, controls: { refresh: () => Promise<void> }) => ReactNode;
}

const FALLBACK_ERROR = 'No fue posible cargar el proveedor.';

/**
 * Detalle de un proveedor con los repuestos que suministra (MS3).
 */
export function SupplierDetailView({
  eyebrow,
  showBack,
  safeAreaTop,
  supplierId,
  loadSupplier,
  renderActions,
}: SupplierDetailViewProps) {
  const query = useMemo(
    () => (supplierId ? () => loadSupplier(supplierId) : null),
    [loadSupplier, supplierId],
  );

  const { data: supplier, errorMessage, isLoading, isRefreshing, refresh } =
    useDataQuery(query, FALLBACK_ERROR);

  return (
    <AppScreen
      showBack={showBack}
      safeAreaTop={safeAreaTop}
      eyebrow={eyebrow}
      title={supplier ? supplier.name : 'Proveedor'}
      subtitle="Datos de contacto y repuestos suministrados."
    >
      {!supplierId ? (
        <EmptyState
          testID="supplier-detail-missing-id"
          title="Proveedor no encontrado"
          message="No se indicó qué proveedor se quiere consultar."
        />
      ) : isLoading || (isRefreshing && !supplier) ? (
        <Loading testID="supplier-detail-loading" message="Cargando proveedor..." />
      ) : errorMessage ? (
        <ErrorMessage
          testID="supplier-detail-error"
          message={errorMessage}
          onRetry={refresh}
        />
      ) : supplier ? (
        <>
          <Button
            testID="supplier-detail-refresh"
            title="Actualizar"
            variant="outline"
            loading={isRefreshing}
            onPress={refresh}
            style={styles.refreshButton}
          />

          <Card
            testID={`supplier-detail-${supplier.id}`}
            accessible
            accessibilityLabel={`Contacto: ${supplier.contact}`}
          >
            <Text style={styles.label}>CONTACTO</Text>
            <Text style={styles.contact}>{supplier.contact}</Text>
          </Card>

          {renderActions ? renderActions(supplier, { refresh }) : null}

          {supplier.parts.length === 0 ? (
            <EmptyState
              testID="supplier-detail-no-parts"
              title={EMPTY_STATE_COPY.parts.title}
              message="Este proveedor no tiene repuestos registrados."
            />
          ) : (
            supplier.parts.map((part) => (
              <SparePartCard key={part.id} part={part} showSupplier={false} />
            ))
          )}
        </>
      ) : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  refreshButton: {
    alignSelf: 'flex-end',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },

  label: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  contact: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
});
