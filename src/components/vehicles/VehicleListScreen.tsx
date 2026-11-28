import { EMPTY_STATE_COPY } from '@/constants/emptyStates';

import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Button,
  EmptyState,
  ErrorMessage,
  Loading,
  Card,
} from '@/components/common';
import { AppScreen } from '@/components/layout/AppScreen';
import { colors, radius, spacing } from '@/constants/theme';
import type { UserRole } from '@/constants/roles';
import type { Vehicle } from '@/models/vehicle.model';
import type { ArrayPage } from '@/services/api/pagination';
import { useOffsetList } from '@/hooks/useOffsetList';
import { vehiclesService } from '@/services/vehicles.service';

interface VehicleListScreenProps {
  role: UserRole;
}

function getVehiclesByRole(role: UserRole, offset: number, signal: AbortSignal): Promise<ArrayPage<Vehicle>> {
  const params = { skip: offset, limit: 100, signal };
  switch (role) {
    case 'cliente':
      return vehiclesService.getVehiclesPage(params, 'mine');
    case 'mecanico':
      return vehiclesService.getVehiclesPage(params, 'assigned');
    case 'administrador':
      return vehiclesService.getVehiclesPage(params);
    default:
      return Promise.resolve({ items: [], total: 0, hasMore: false, nextOffset: 0 });
  }
}

function getRoleSubtitle(role: UserRole): string {
  switch (role) {
    case 'cliente':
      return 'Vehículos asociados a tu cuenta.';
    case 'mecanico':
      return 'Vehículos relacionados con tus órdenes asignadas.';
    case 'administrador':
      return 'Vehículos registrados en el taller.';
    default:
      return 'Vehículos disponibles.';
  }
}

export function VehicleListScreen({ role }: VehicleListScreenProps) {
  const router = useRouter();
  const loadPage = useCallback((offset: number, signal: AbortSignal) => getVehiclesByRole(role, offset, signal),[role]);
  const { items: vehicles, loading, error: errorMessage, hasMore, refresh, loadMore } = useOffsetList(loadPage);
  const isLoading = loading && vehicles.length === 0;
  const isRefreshing = loading && vehicles.length > 0;
  const loadVehicles = () => refresh();

  const openVehicleDetail = (vehicleId: string) => {
    switch (role) {
      case 'cliente':
        router.push(`/(cliente)/vehiculos/${vehicleId}` as never);
        break;
      case 'mecanico':
        router.push(`/(mecanico)/vehiculos/${vehicleId}` as never);
        break;
      case 'administrador':
        router.push(`/(admin)/vehiculos/${vehicleId}` as never);
        break;
    }
  };

  return (
    <AppScreen
      eyebrow="Vehículos"
      title={role === 'administrador' ? 'Vehículos registrados' : 'Mis vehículos'}
      subtitle={getRoleSubtitle(role)}
    >
      <Text>Listado por páginas; actualiza para incorporar cambios del taller.</Text>
      {isLoading ? (
        <Loading
          message="Cargando vehículos..."
          testID="vehicles-loading"
        />
      ) : errorMessage ? (
        <ErrorMessage
          title="No se pudieron cargar los vehículos"
          message={errorMessage}
          onRetry={() => {
            void loadVehicles();
          }}
          retryLabel="Reintentar"
          testID="vehicles-error"
        />
      ) : vehicles.length === 0 ? (
        <EmptyState
          title={EMPTY_STATE_COPY.vehicles.title}
          message={{ cliente: EMPTY_STATE_COPY.vehicles.clientMessage, mecanico: EMPTY_STATE_COPY.vehicles.mechanicMessage, administrador: EMPTY_STATE_COPY.vehicles.adminMessage }[role]}
          testID="vehicles-empty"
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                void loadVehicles();
              }}
            />
          }
          testID="vehicles-list"
        >
          {vehicles.map((vehicle) => (
            <VehicleCard
              key={vehicle.id}
              vehicle={vehicle}
              onPress={() => openVehicleDetail(String(vehicle.id))}
            />
          ))}
        </ScrollView>
      )}
      {hasMore ? <Button testID="vehicles-load-more" title="Cargar más vehículos" loading={loading} onPress={() => { void loadMore(); }} /> : null}
    </AppScreen>
  );
}

interface VehicleCardProps {
  vehicle: Vehicle;
  onPress: () => void;
}

function VehicleCard({ vehicle, onPress }: VehicleCardProps) {
  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.vehicleIdentity}>
          <Text style={styles.plateLabel}>PATENTE</Text>
          <Text
            style={styles.plate}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {vehicle.plate?.trim() || 'Sin patente'}
          </Text>
        </View>

        <View style={styles.vehicleBadge}>
          <Text style={styles.vehicleBadgeText}>VEHÍCULO</Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.infoGrid}>
        <InfoItem
          label="Marca"
          value={vehicle.brand?.trim() || 'Sin información'}
        />
        <InfoItem
          label="Modelo"
          value={vehicle.model?.trim() || 'Sin información'}
        />
        <InfoItem
          label="Año"
          value={
            vehicle.year !== null && Number.isFinite(vehicle.year)
              ? String(vehicle.year)
              : 'Sin información'
          }
        />
        <InfoItem
          label="Kilometraje"
          value={
            vehicle.mileage !== null && Number.isFinite(vehicle.mileage)
              ? `${vehicle.mileage.toLocaleString('es-CL')} km`
              : 'Sin información'
          }
        />
      </View>

      <View style={styles.buttonContainer}>
        <Button
          title="Ver detalle"
          onPress={onPress}
          testID={`vehicle-detail-${vehicle.id}`}
        />
      </View>
    </Card>
  );
}

interface InfoItemProps {
  label: string;
  value: string;
}

function InfoItem({ label, value }: InfoItemProps) {
  return (
    <View style={styles.infoItem}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  card: {
    borderRadius: radius.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  vehicleIdentity: {
    flex: 1,
  },
  plateLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  plate: {
    marginTop: spacing.xs,
    color: colors.primary,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  vehicleBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.primarySoft,
  },
  vehicleBadgeText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  divider: {
    height: 1,
    marginVertical: spacing.md,
    backgroundColor: colors.border,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  infoItem: {
    width: '50%',
    paddingRight: spacing.sm,
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  infoValue: {
    marginTop: spacing.xs,
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonContainer: {
    marginTop: spacing.md,
  },
});
