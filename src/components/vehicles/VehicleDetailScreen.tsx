import { EMPTY_STATE_COPY } from '@/constants/emptyStates';

import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import {
  Button,
  Card,
  EmptyState,
  ErrorMessage,
  Loading,
} from '@/components/common';
import { AppScreen } from '@/components/layout/AppScreen';
import { CreateOrderForVehicle } from '@/components/orders/OrderAdminTools';
import { VehicleForm } from '@/components/vehicles/VehicleForm';
import { colors, radius, spacing } from '@/constants/theme';
import type { UserRole } from '@/constants/roles';
import type { Vehicle } from '@/models/vehicle.model';
import type { WorkOrder } from '@/models/order.model';
import { vehiclesService } from '@/services/vehicles.service';
import { ordersService } from '@/services/orders.service';
import { safeErrorDiagnostic } from '@/services/api/diagnostics';

interface VehicleDetailScreenProps {
  role: UserRole;
  vehicleId: string;
}

/** Destino de «Volver» cuando no hay historial (enlace directo, arranque en frío o recarga web). */
const VEHICLE_LIST_PATH: Record<UserRole, string> = {
  cliente: '/(cliente)/mis-vehiculos',
  mecanico: '/(mecanico)/vehiculos-asignados',
  administrador: '/(admin)/vehiculos',
};

function getOrderDetailPath(role: UserRole, orderId: string) {
  switch (role) {
    case 'cliente':
      return `/(cliente)/ordenes/${orderId}`;
    case 'mecanico':
      return `/(mecanico)/ordenes/${orderId}`;
    case 'administrador':
      return `/(admin)/ordenes/${orderId}`;
    default:
      return `/(cliente)/ordenes/${orderId}`;
  }
}

function getRoleTitle(role: UserRole): string {
  switch (role) {
    case 'cliente':
      return 'Detalle de mi vehículo';
    case 'mecanico':
    case 'administrador':
      return 'Detalle del vehículo';
    default:
      return 'Detalle del vehículo';
  }
}

function getRoleSubtitle(role: UserRole): string {
  switch (role) {
    case 'cliente':
      return 'Información del vehículo asociado a tu cuenta.';
    case 'mecanico':
      return 'Información del vehículo relacionado con tus órdenes.';
    case 'administrador':
      return 'Información completa del vehículo registrado.';
    default:
      return 'Información del vehículo.';
  }
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Sin información';
  }

  return date.toLocaleDateString('es-CL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getStatusLabel(status: WorkOrder['status']): string {
  const labels: Record<WorkOrder['status'], string> = {
    recibido: 'Recibido',
    esperando_diagnostico: 'Esperando diagnóstico',
    esperando_aprobacion_presupuesto: 'Esperando aprobación de presupuesto',
    esperando_repuestos: 'Esperando repuestos',
    pausado_por_presupuesto_rechazado: 'Presupuesto rechazado',
    control_calidad: 'Control de calidad',
    en_reparacion: 'En reparación',
    listo_para_entrega: 'Listo para entrega',
    entregado: 'Entregado',
    cancelado: 'Cancelado',
  };

  return labels[status] ?? status;
}

export const VEHICLE_ORDERS_ERROR_MESSAGE =
  'No fue posible cargar las órdenes de trabajo asociadas a este vehículo.';

export function VehicleDetailScreen(props: VehicleDetailScreenProps) {
  return <VehicleDetailScreenContent key={props.vehicleId} {...props} />;
}

function VehicleDetailScreenContent({
  role,
  vehicleId,
}: VehicleDetailScreenProps) {
  const router = useRouter();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(VEHICLE_LIST_PATH[role] as never);
  };

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [editing, setEditing] = useState(false);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ordersErrorMessage, setOrdersErrorMessage] = useState<string | null>(
    null,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = useCallback(
    () =>
      vehiclesService
        .getVehicleById(vehicleId)
        .then(async (vehicleResult) => {
          setVehicle(vehicleResult);
          setOrdersErrorMessage(null);
          try {
            const ordersResult = await ordersService.getOrders();
            setOrders(
              ordersResult.filter(
                (order) =>
                  String(order.vehicleId) === String(vehicleResult.id),
              ),
            );
          } catch (ordersError: unknown) {
            console.error(
              '[VehicleDetail] No se pudieron cargar las órdenes:',
              safeErrorDiagnostic(ordersError),
            );
            setOrders([]);
            setOrdersErrorMessage(
              ordersError instanceof Error &&
                ordersError.message.trim().length > 0
                ? ordersError.message
                : VEHICLE_ORDERS_ERROR_MESSAGE,
            );
          }
        })
        .catch((error: unknown) => {
          setErrorMessage(
            error instanceof Error && error.message.trim().length > 0
              ? error.message
              : 'No fue posible cargar el detalle del vehículo.',
          );
        })
        .finally(() => {
          setIsLoading(false);
          setIsRefreshing(false);
        }),
    [vehicleId],
  );

  const reload = (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setErrorMessage(null);
    setOrdersErrorMessage(null);
    void loadData();
  };

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (isLoading) {
    return (
      <AppScreen
        eyebrow="Vehículos"
        title="Detalle"
        subtitle="Cargando información..."
      >
        <Loading
          message="Cargando vehículo..."
          testID="vehicle-detail-loading"
        />
      </AppScreen>
    );
  }

  if (errorMessage || !vehicle) {
    return (
      <AppScreen
        showBack={false}
        eyebrow="Vehículos"
        title="Detalle"
        subtitle={getRoleSubtitle(role)}
      >
        <ErrorMessage
          title="No se pudo cargar el vehículo"
          message={
            errorMessage ??
            'El vehículo solicitado no está disponible.'
          }
          onRetry={() => {
            void reload();
          }}
          retryLabel="Reintentar"
          testID="vehicle-detail-error"
        />

        <Button
          title="Volver a vehículos"
          variant="outline"
          onPress={goBack}
          testID="vehicle-detail-back"
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen
      showBack={false}
      eyebrow="Vehículos"
      title={getRoleTitle(role)}
      subtitle={getRoleSubtitle(role)}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        testID="vehicle-detail"
      >
        <Card style={styles.vehicleCard}>
          <View style={styles.header}>
            <View style={styles.identity}>
              <Text style={styles.label}>PATENTE</Text>
              <Text
                style={styles.plate}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {vehicle.plate?.trim() || 'Sin patente'}
              </Text>
            </View>

            <View style={styles.badge}>
              <Text style={styles.badgeText}>VEHÍCULO</Text>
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

            <InfoItem
              label="Identificador"
              value={String(vehicle.id || 'Sin información')}
            />
          </View>
        </Card>

        {role === 'administrador' ? <CreateOrderForVehicle vehicleId={vehicle.id} /> : null}

        {role === 'cliente' ? (
          editing ? (
            <VehicleForm
              vehicle={vehicle}
              onCancel={() => setEditing(false)}
              onSaved={(updated) => {
                setEditing(false);
                setVehicle(updated);
              }}
            />
          ) : (
            <Button
              testID="vehicle-edit-start"
              title="Editar vehículo"
              variant="outline"
              onPress={() => setEditing(true)}
            />
          )
        ) : null}

        <Button
          title={isRefreshing ? 'Actualizando...' : 'Actualizar datos'}
          loading={isRefreshing}
          variant="outline"
          onPress={() => {
            void reload(true);
          }}
          testID="vehicle-detail-refresh"
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Órdenes de trabajo</Text>

          <Text style={styles.sectionSubtitle}>
            {ordersErrorMessage
              ? 'No se pudieron consultar las órdenes asociadas a este vehículo.'
              : orders.length === 0
                ? 'Este vehículo no registra órdenes de trabajo asociadas.'
                : `${orders.length} ${
                    orders.length === 1
                      ? 'orden asociada'
                      : 'órdenes asociadas'
                  }`}
          </Text>
        </View>

        {ordersErrorMessage ? (
          <ErrorMessage
            title="No se pudieron cargar las órdenes"
            message={ordersErrorMessage}
            onRetry={() => {
              void reload(true);
            }}
            retryLabel="Reintentar órdenes"
            testID="vehicle-detail-orders-error"
          />
        ) : orders.length === 0 ? (
          <EmptyState
            title={EMPTY_STATE_COPY.orders.vehicleOrdersTitle}
            message={EMPTY_STATE_COPY.orders.vehicleOrdersMessage}
            testID="vehicle-detail-orders-empty"
          />
        ) : (
          orders.map((order) => (
            <Card key={order.id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <View style={styles.orderIdentity}>
                  <Text style={styles.orderLabel}>ORDEN DE TRABAJO</Text>
                  <Text
                    style={styles.orderId}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    #{order.id}
                  </Text>
                </View>

                <View style={styles.statusBadge}>
                  <Text
                    style={styles.statusText}
                    numberOfLines={2}
                    ellipsizeMode="tail"
                  >
                    {getStatusLabel(order.status)}
                  </Text>
                </View>
              </View>

              <View style={styles.orderInfo}>
                <InfoItem
                  label="Fecha de creación"
                  value={formatDate(order.createdAt)}
                />

                <InfoItem
                  label="Última actualización"
                  value={formatDate(order.updatedAt)}
                />
              </View>

              <Button
                title="Ver detalle de la orden"
                onPress={() => {
                  router.push(
                    getOrderDetailPath(role, String(order.id)) as never,
                  );
                }}
                testID={`vehicle-order-${order.id}`}
              />
            </Card>
          ))
        )}

        <Button
          title="Volver a vehículos"
          variant="outline"
          onPress={goBack}
          testID="vehicle-detail-back-bottom"
        />
      </ScrollView>
    </AppScreen>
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
      <Text
        style={styles.infoValue}
        numberOfLines={2}
        ellipsizeMode="tail"
      >
        {value || 'Sin información'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  vehicleCard: {
    borderRadius: radius.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  identity: {
    flex: 1,
  },
  label: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  plate: {
    marginTop: spacing.xs,
    color: colors.primary,
    fontSize: 28,
    fontWeight: '900',
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.primarySoft,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: '900',
  },
  divider: {
    height: 1,
    marginVertical: spacing.md,
    backgroundColor: colors.border,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.lg,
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
  sectionHeader: {
    marginTop: spacing.sm,
  },
  sectionTitle: {
    color: colors.primary,
    fontSize: 21,
    fontWeight: '900',
  },
  sectionSubtitle: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: 14,
  },
  orderCard: {
    borderRadius: radius.lg,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  orderIdentity: {
    flex: 1,
  },
  orderLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  orderId: {
    marginTop: spacing.xs,
    color: colors.primary,
    fontSize: 22,
    fontWeight: '900',
  },
  statusBadge: {
    maxWidth: 150,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.infoSoft,
  },
  statusText: {
    color: colors.info,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  orderInfo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.lg,
    rowGap: spacing.md,
  },
});
