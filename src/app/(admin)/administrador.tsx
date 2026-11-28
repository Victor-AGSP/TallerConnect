import { EMPTY_STATE_COPY } from '@/constants/emptyStates';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EmptyState, ErrorMessage, Loading } from '@/components/common';
import { StatusPill } from '@/components/ui/StatusPill';
import { ORDER_STATUS_LABELS } from '@/constants/orderStatus';
import { ROLES } from '@/constants/roles';
import { colors, radius, spacing } from '@/constants/theme';
import type { WorkshopNotification } from '@/models/notification.model';
import type { WorkOrder } from '@/models/order.model';
import type { Vehicle } from '@/models/vehicle.model';
import { notificationsService } from '@/services/notifications.service';
import { ordersService } from '@/services/orders.service';
import { vehiclesService } from '@/services/vehicles.service';
import { useAuthStore } from '@/stores/authStore';

type DashboardAlertTone = 'warning' | 'info' | 'success';

interface DashboardAlert {
  id: string;
  orderId: string;
  title: string;
  description: string;
  tone: DashboardAlertTone;
  updatedAt: string;
}

export default function AdministradorScreen() {
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);

  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [notifications, setNotifications] = useState<WorkshopNotification[]>(
    [],
  );
  const [notificationsError, setNotificationsError] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [vehiclesError, setVehiclesError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboard = useCallback(() => Promise.allSettled([
    ordersService.getOrders(),
    vehiclesService.getVehicles(),
    notificationsService.getNotifications({ role: ROLES.ADMINISTRADOR }),
  ]).then(([ordersResult, vehiclesResult, notificationsResult]) => {
    if (ordersResult.status === 'fulfilled') {
      setOrders(ordersResult.value);
    } else {
      setOrdersError(
        ordersResult.reason instanceof Error
          ? ordersResult.reason.message
          : 'No fue posible cargar las órdenes.',
      );
    }

    if (vehiclesResult.status === 'fulfilled') {
      setVehicles(vehiclesResult.value);
    } else {
      setVehiclesError(
        vehiclesResult.reason instanceof Error
          ? vehiclesResult.reason.message
          : 'No fue posible cargar los vehículos.',
      );
    }

    if (notificationsResult.status === 'fulfilled') {
      setNotifications(notificationsResult.value);
    } else {
      setNotifications([]);
      setNotificationsError(
        notificationsResult.reason instanceof Error
          ? notificationsResult.reason.message
          : 'No fue posible cargar los avisos.',
      );
    }
  }).finally(() => {
    setIsLoading(false);
    setIsRefreshing(false);
  }), []);

  const reload = (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    setNotificationsError(null);
    setOrdersError(null);
    setVehiclesError(null);

    void loadDashboard();
  };

  useEffect(() => {
    void Promise.resolve().then(() => loadDashboard());
  }, [loadDashboard]);

  const metrics = useMemo(() => {
    const activeOrders = orders.filter(
      (order) =>
        order.status !== 'entregado' && order.status !== 'cancelado',
    );

    const awaitingApproval = orders.filter(
      (order) => order.status === 'esperando_aprobacion_presupuesto',
    );

    const assignedMechanics = new Set(
      activeOrders
        .map((order) => order.assignedMechanicId)
        .filter((id): id is string => id !== null),
    );

    // Una consulta fallida no es un conteo cero: su métrica queda sin valor.
    return {
      vehicles: vehiclesError ? null : vehicles.length,
      activeOrders: ordersError ? null : activeOrders.length,
      awaitingApproval: ordersError ? null : awaitingApproval.length,
      assignedMechanics: ordersError ? null : assignedMechanics.size,
    };
  }, [orders, vehicles, ordersError, vehiclesError]);

  const vehicleById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() -
            new Date(a.updatedAt).getTime(),
        )
        .slice(0, 4),
    [orders],
  );

  // Genera alertas operativas a partir del estado actual de las órdenes.
  const alerts = useMemo<DashboardAlert[]>(() => {
    const nextAlerts: DashboardAlert[] = [];

    orders.forEach((order) => {
      const orderLabel = `OT ${order.id.toUpperCase()}`;

      if (
        !order.assignedMechanicId &&
        order.status !== 'entregado' &&
        order.status !== 'cancelado'
      ) {
        nextAlerts.push({
          id: `${order.id}-sin-mecanico`,
          orderId: order.id,
          title: 'Orden sin mecánico asignado',
          description: `${orderLabel} necesita un mecánico.`,
          tone: 'warning',
          updatedAt: order.updatedAt,
        });
      }

      switch (order.status) {
        case 'esperando_aprobacion_presupuesto':
          nextAlerts.push({
            id: `${order.id}-presupuesto`,
            orderId: order.id,
            title: 'Presupuesto pendiente',
            description: `${orderLabel} espera aprobación del presupuesto.`,
            tone: 'warning',
            updatedAt: order.updatedAt,
          });
          break;

        case 'esperando_repuestos':
          nextAlerts.push({
            id: `${order.id}-repuestos`,
            orderId: order.id,
            title: 'Repuestos pendientes',
            description: `${orderLabel} está esperando repuestos.`,
            tone: 'info',
            updatedAt: order.updatedAt,
          });
          break;

        case 'listo_para_entrega':
          nextAlerts.push({
            id: `${order.id}-entrega`,
            orderId: order.id,
            title: 'Vehículo listo para entrega',
            description: `${orderLabel} puede coordinar su entrega.`,
            tone: 'success',
            updatedAt: order.updatedAt,
          });
          break;
      }
    });

    return nextAlerts
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime(),
      )
      .slice(0, 6);
  }, [orders]);

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Loading testID="admin-dashboard-loading" message="Cargando panel..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void reload(true)}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>TALLERCONNECT</Text>
            <Text accessibilityRole="header" style={styles.title}>Panel del taller</Text>
            <Text style={styles.subtitle}>
              Resumen general del funcionamiento del taller.
            </Text>
          </View>

          <Pressable
            style={styles.logoutButton}
            onPress={() => void handleLogout()}
            accessibilityRole="button"
          >
            <Text style={styles.logoutText}>Cerrar sesión</Text>
          </Pressable>
        </View>

        <Text accessibilityRole="header" style={styles.sectionTitle}>Resumen general</Text>

        <View style={styles.metricsGrid}>
          <MetricCard
            label="Vehículos registrados"
            value={metrics.vehicles}
            accent={colors.info}
          />
          <MetricCard
            label="Órdenes activas"
            value={metrics.activeOrders}
            accent={colors.success}
          />
          <MetricCard
            label="Pendientes de aprobación"
            value={metrics.awaitingApproval}
            accent={colors.warning}
          />
          <MetricCard
            label="Mecánicos asignados"
            value={metrics.assignedMechanics}
            accent={colors.accent}
          />
        </View>

        {vehiclesError ? (
          <ErrorMessage
            title="No se pudieron cargar los vehículos"
            message={vehiclesError}
            onRetry={() => void reload()}
          />
        ) : null}

        {ordersError ? (
          <ErrorMessage
            title="No se pudieron cargar las órdenes"
            message={ordersError}
            onRetry={() => void reload()}
          />
        ) : null}

        {!ordersError ? (
          <View style={styles.alertsSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Alertas del taller</Text>
              <Text style={styles.orderCount}>
                {alerts.length} {alerts.length === 1 ? 'alerta' : 'alertas'}
              </Text>
            </View>

            {alerts.length === 0 ? (
              <View style={styles.noAlertsCard}>
                <Text style={styles.noAlertsTitle}>
                  Todo está al día
                </Text>
                <Text style={styles.noAlertsDescription}>
                  No hay alertas operativas pendientes en este momento.
                </Text>
              </View>
            ) : (
              <View style={styles.alertsList}>
                {alerts.map((alert) => {
                  const toneColor =
                    alert.tone === 'warning'
                      ? colors.warning
                      : alert.tone === 'success'
                        ? colors.success
                        : colors.info;

                  return (
                    <Pressable
                      key={alert.id}
                      style={({ pressed }) => [
                        styles.alertCard,
                        pressed && styles.alertCardPressed,
                      ]}
                      onPress={() =>
                        router.push(`/(admin)/ordenes/${alert.orderId}` as never)
                      }
                      accessibilityRole="button"
                      accessibilityLabel={`${alert.title}. ${alert.description}`}
                    >
                      <View
                        style={[
                          styles.alertIndicator,
                          { backgroundColor: toneColor },
                        ]}
                      />

                      <View style={styles.alertTextContainer}>
                        <Text style={styles.alertTitle}>
                          {alert.title}
                        </Text>
                        <Text style={styles.alertDescription}>
                          {alert.description}
                        </Text>
                      </View>

                      <Text style={styles.alertArrow}>›</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>Accesos rápidos</Text>

        <View style={styles.actions}>
          <ActionCard
            title="Ver vehículos registrados"
            description="Consultar los vehículos registrados"
            icon="🚗"
            onPress={() => router.push('/(admin)/vehiculos' as never)}
          />

          <ActionCard
            title="Inventario"
            description="Revisar repuestos y proveedores"
            icon="📦"
            onPress={() => router.push('/(admin)/inventario' as never)}
          />
          <ActionCard
            title="Ver repuestos"
            description="Consultar el catálogo y sus existencias"
            icon="🔧"
            onPress={() => router.push('/(admin)/repuestos' as never)}
          />
          <ActionCard
            title="Ver proveedores"
            description="Consultar los proveedores registrados"
            icon="🏭"
            onPress={() => router.push('/(admin)/proveedores' as never)}
          />
        </View>

        {notificationsError ? (
          <ErrorMessage
            testID="admin-notifications-error"
            message={notificationsError}
            onRetry={() => reload(true)}
          />
        ) : null}

        {notifications.length > 0 ? (
          <View style={styles.ordersList}>
            <Text style={styles.sectionTitle}>Avisos del taller</Text>
            {notifications.slice(0, 3).map((notice) => (
              <View key={notice.id} style={styles.orderCard}>
                <View style={styles.orderTop}>
                  <Text style={styles.orderId}>{notice.title}</Text>
                  <StatusPill
                    label={notice.read ? 'Leído' : 'Nuevo'}
                    tone={notice.priority === 'critical' ? 'danger' : 'warning'}
                  />
                </View>
                <Text style={styles.vehicleName}>{notice.message}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Órdenes recientes</Text>
          <Text style={styles.orderCount}>
            {ordersError ? 'No disponibles' : `${orders.length} registradas`}
          </Text>
        </View>

        {ordersError ? (
          <EmptyState
            title="Órdenes no disponibles"
            message="No se pudo obtener la información de las órdenes. Intenta nuevamente más tarde."
          />
        ) : recentOrders.length === 0 ? (
          <EmptyState
            title={EMPTY_STATE_COPY.orders.title}
            message="Cuando existan órdenes de trabajo, aparecerán en esta sección."
          />
        ) : (
          <View style={styles.ordersList}>
            {recentOrders.map((order) => {
              const vehicle = vehicleById.get(order.vehicleId);
              const statusLabel =
                ORDER_STATUS_LABELS[order.status] ?? order.status;

              return (
                <Pressable
                  key={order.id}
                  style={({ pressed }) => [
                    styles.orderCard,
                    pressed && styles.orderCardPressed,
                  ]}
                  onPress={() =>
                    router.push(`/(admin)/ordenes/${order.id}` as never)
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Orden OT ${order.id.toUpperCase()}. ${vehicle ? `Patente ${vehicle.plate}` : `Vehículo ${order.vehicleId}`}. Estado: ${statusLabel}`}
                >
                  <View style={styles.orderTop}>
                    <Text style={styles.orderId}>
                      OT {order.id.toUpperCase()}
                    </Text>
                    <Text style={styles.orderDate}>
                      {new Date(order.updatedAt).toLocaleDateString('es-CL')}
                    </Text>
                  </View>

                  <Text style={styles.vehicleName}>
                    {vehicle
                      ? `${vehicle.brand} ${vehicle.model} · ${vehicle.plate}`
                      : `Vehículo ${order.vehicleId}`}
                  </Text>

                  <View style={styles.statusContainer}>
                    <Text style={styles.statusText}>{statusLabel}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <Text style={styles.footer}>
          Desliza hacia abajo para actualizar la información.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

interface MetricCardProps {
  label: string;
  /** `null` cuando la consulta de origen falló: se informa como no disponible. */
  value: number | null;
  accent: string;
}

function MetricCard({ label, value, accent }: MetricCardProps) {
  const display = value === null ? 'No disponible' : String(value);
  return (
    <View accessible accessibilityLabel={`${label}: ${display}`} style={styles.metricCard}>
      <View style={[styles.metricAccent, { backgroundColor: accent }]} />
      <Text style={styles.metricValue}>{value === null ? '—' : value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

interface ActionCardProps {
  title: string;
  description: string;
  icon: string;
  onPress: () => void;
}

function ActionCard({
  title,
  description,
  icon,
  onPress,
}: ActionCardProps) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionCard,
        pressed && styles.actionCardPressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <View style={styles.actionCardTop}>
        <View style={styles.actionIcon}>
          <Text style={styles.actionIconText}>{icon}</Text>
        </View>

        <Text style={styles.actionArrow}>↗</Text>
      </View>

      <Text style={styles.actionTitle}>{title}</Text>

      <Text style={styles.actionDescription}>{description}</Text>

      <Text style={styles.actionLink}>Explorar sección →</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  title: {
    marginTop: spacing.xs,
    color: colors.primary,
    fontSize: 27,
    fontWeight: '900',
  },
  subtitle: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  logoutButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  logoutText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  sectionTitle: {
    color: colors.primary,
    fontSize: 19,
    fontWeight: '900',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  metricCard: {
    width: '47%',
    flexGrow: 1,
    minHeight: 112,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricAccent: {
    width: 30,
    height: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.sm,
  },
  metricValue: {
    color: colors.primary,
    fontSize: 29,
    fontWeight: '900',
  },
  metricLabel: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  actions: {
    gap: spacing.md,
  },
  actionCard: {
    width: '100%',
    minHeight: 160,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-between',
  },
  actionCardPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  actionCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  actionIcon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIconText: {
    fontSize: 23,
  },
  actionArrow: {
    color: colors.accent,
    fontSize: 22,
    fontWeight: '900',
  },
  actionTitle: {
    color: colors.primary,
    fontSize: 17,
    fontWeight: '900',
  },
  actionDescription: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  actionLink: {
    marginTop: spacing.md,
    color: colors.accent,
    fontSize: 12,
    fontWeight: '900',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  orderCount: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  alertsSection: {
    gap: spacing.md,
  },
  alertsList: {
    gap: spacing.sm,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  alertCardPressed: {
    opacity: 0.7,
  },
  alertIndicator: {
    width: 9,
    height: 9,
    borderRadius: radius.pill,
  },
  alertTextContainer: {
    flex: 1,
    gap: spacing.xs,
  },
  alertTitle: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  alertDescription: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  alertArrow: {
    color: colors.textMuted,
    fontSize: 25,
    fontWeight: '700',
  },
  noAlertsCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  noAlertsTitle: {
    color: colors.success,
    fontSize: 15,
    fontWeight: '900',
  },
  noAlertsDescription: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  ordersList: {
    gap: spacing.md,
  },
  orderCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  orderCardPressed: {
    opacity: 0.75,
  },
  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  orderId: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '900',
  },
  orderDate: {
    color: colors.textMuted,
    fontSize: 11,
  },
  vehicleName: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  statusContainer: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  statusText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '800',
  },
  footer: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});
