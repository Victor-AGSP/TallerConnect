import { EMPTY_STATE_COPY } from '@/constants/emptyStates';
import type { ReactNode } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Loading,
} from '@/components/common';
import { AppScreen } from '@/components/layout/AppScreen';
import { useDataQuery } from '@/hooks/useDataQuery';
import { colors, spacing } from '@/constants/theme';
import type { Vehicle } from '@/models/vehicle.model';
import {
  formatMileage,
  formatPlate,
  formatVehicleYear,
} from '@/utils/formatters';

export interface VehicleListViewProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  emptyMessage: string;

  /**
   * Consulta al servicio de vehículos. Debe ser estable entre renderizados
   * (por ejemplo, memorizada con `useCallback`) porque dispara la carga.
   */
  loadVehicles: () => Promise<Vehicle[]>;
  onOpenVehicle?: (vehicleId: string) => void;

  /** Contenido sobre el listado (p. ej. el registro de vehículos del Cliente). */
  renderHeader?: (controls: { refresh: () => Promise<void> }) => ReactNode;
}

const FALLBACK_ERROR = 'No fue posible cargar los vehículos.';

/**
 * Listado de vehículos conectado a VehiclesService.
 *
 * Centraliza los tres estados de la consulta —carga, resultado vacío y
 * error— para las vistas de cliente, mecánico y administración, que solo
 * se diferencian en el endpoint consultado y en sus textos.
 */
export function VehicleListView({
  eyebrow,
  title,
  subtitle,
  emptyMessage,
  loadVehicles,
  onOpenVehicle,
  renderHeader,
}: VehicleListViewProps) {
  const { data, errorMessage, isLoading, isRefreshing, refresh } =
    useDataQuery(loadVehicles, FALLBACK_ERROR);

  const vehicles = data ?? [];

  return (
    <AppScreen eyebrow={eyebrow} title={title} subtitle={subtitle}>
      {renderHeader ? renderHeader({ refresh }) : null}
      {isLoading ? (
        <Loading
          testID="vehicle-list-loading"
          message="Cargando vehículos..."
        />
      ) : errorMessage ? (
        <ErrorMessage
          testID="vehicle-list-error"
          message={errorMessage}
          onRetry={refresh}
        />
      ) : vehicles.length === 0 ? (
        <EmptyState
          testID="vehicle-list-empty"
          title={EMPTY_STATE_COPY.vehicles.title}
          message={emptyMessage}
          actionLabel="Actualizar"
          onAction={refresh}
        />
      ) : (
        <>
          <Button
            testID="vehicle-list-refresh"
            title="Actualizar"
            variant="outline"
            loading={isRefreshing}
            onPress={refresh}
            style={styles.refreshButton}
          />

          {vehicles.map((vehicle) => (
            <View key={vehicle.id}>
              <VehicleCard vehicle={vehicle} />
              {onOpenVehicle ? (
                <Button
                  title={`Ver detalle del vehículo ${formatPlate(vehicle.plate)}`}
                  onPress={() => onOpenVehicle(vehicle.id)}
                />
              ) : null}
            </View>
          ))}
        </>
      )}
    </AppScreen>
  );
}

function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  const plate = formatPlate(vehicle.plate) || 'Sin patente';
  const year = formatVehicleYear(vehicle.year);
  const mileage = formatMileage(vehicle.mileage);
  const description = [vehicle.brand?.trim(), vehicle.model?.trim()]
    .filter(Boolean)
    .join(' ');

  return (
    <Card
      testID={`vehicle-card-${vehicle.id}`}
      accessible
      accessibilityLabel={`Vehículo ${plate}. ${
        description || 'Marca y modelo no registrados'
      }. Año: ${year}. Kilometraje: ${mileage}`}
    >
      <Text
        style={styles.plate}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {plate}
      </Text>

      {description ? (
        <Text
          style={styles.description}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {description}
        </Text>
      ) : null}

      <View style={styles.specs}>
        <Text style={styles.spec} numberOfLines={1}>
          {year}
        </Text>
        <Text style={styles.specSeparator}>·</Text>
        <Text style={styles.spec} numberOfLines={1}>
          {mileage}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  refreshButton: {
    alignSelf: 'flex-end',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },

  plate: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  description: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },

  specs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },

  spec: {
    color: colors.textSecondary,
    fontSize: 13,
  },

  specSeparator: {
    color: colors.border,
    fontSize: 13,
  },
});
