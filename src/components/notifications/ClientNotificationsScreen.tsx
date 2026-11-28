import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { AppScreen } from '@/components/layout/AppScreen';
import { Button, Card, EmptyState, ErrorMessage, Loading } from '@/components/common';
import { colors, spacing } from '@/constants/theme';
import { useDataQuery } from '@/hooks/useDataQuery';
import type { WorkshopNotification } from '@/models/notification.model';
import { requireContractId } from '@/services/api/ids';
import { isCurrentSession, sessionGeneration } from '@/services/api/session-identity';
import { notificationsService } from '@/services/notifications.service';
import { useAuthStore } from '@/stores/authStore';

const DISPLAY_PAGE_SIZE = 25;
const UNAVAILABLE = 'La bandeja de notificaciones no está disponible. Intenta más tarde.';

/** Solo destinos ya existentes del Cliente; MS2/MS3 autorizan el recurso. */
export function clientNotificationTarget(notification: WorkshopNotification): string | null {
  const id = (value: string) => requireContractId(value, 'El recurso asociado tiene un identificador incompatible. Actualiza la bandeja.');
  if (notification.orderId !== null) {
    const orderId = id(notification.orderId);
    return notification.budgetId !== null
      ? `/(cliente)/mis-ordenes/${orderId}/presupuesto`
      : `/(cliente)/mis-ordenes/${orderId}`;
  }
  if (notification.vehicleId !== null) return `/(cliente)/vehiculos/${id(notification.vehicleId)}`;
  return null;
}

export function ClientNotificationsScreen() {
  const userId = useAuthStore((state) => state.user?.id);
  const token = useAuthStore((state) => state.token);
  // Remonta datos y operaciones al cambiar la identidad, aun dentro del mismo rol.
  return <ClientInbox key={`${userId ?? ''}:${token ?? ''}`} />;
}

function ClientInbox() {
  const router = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(DISPLAY_PAGE_SIZE);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const flight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const load = useCallback(async () => {
    if (notificationsService.getContractStatus() === 'unavailable_fallback') throw new Error(UNAVAILABLE);
    const [items, unread] = await Promise.all([
      notificationsService.getNotifications({ unreadOnly }),
      notificationsService.getUnreadCount(),
    ]);
    // Los avisos derivados no sustituyen la bandeja personal del contrato MS1.
    if (notificationsService.getContractStatus() === 'unavailable_fallback') throw new Error(UNAVAILABLE);
    return { items, unread };
  }, [unreadOnly]);
  const { data, errorMessage, isLoading, isRefreshing, refresh } = useDataQuery(load, 'No fue posible cargar las notificaciones.');

  const mark = async (id: string | null) => {
    if (flight.current) return;
    flight.current = true;
    const generation = sessionGeneration();
    setBusy(id ?? 'all');
    setError(null);
    try {
      if (id === null) await notificationsService.markAllAsRead();
      else await notificationsService.markAsRead(id);
      // Un 204 no contiene contadores: volver a consultar el estado autoritativo.
      if (mounted.current && isCurrentSession(generation)) await refresh();
    } catch (caught) {
      if (mounted.current && isCurrentSession(generation)) setError(caught instanceof Error ? caught.message : 'No fue posible marcar las notificaciones.');
    } finally {
      flight.current = false;
      if (mounted.current && isCurrentSession(generation)) setBusy(null);
    }
  };

  const open = (notification: WorkshopNotification) => {
    try {
      const target = clientNotificationTarget(notification);
      if (target) router.push(target as never);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No fue posible abrir el recurso asociado.');
    }
  };

  return (
    <AppScreen eyebrow="Portal del cliente" title="Notificaciones" subtitle="Avisos de tu cuenta y sus recursos asociados.">
      <View style={styles.actions}>
        <Button testID="notifications-filter" title={unreadOnly ? 'Ver todas' : 'Solo no leídas'} variant="outline" disabled={busy !== null}
          onPress={() => { setUnreadOnly((current) => !current); setVisibleCount(DISPLAY_PAGE_SIZE); setError(null); }} />
        <Button testID="notifications-refresh" title="Actualizar" variant="outline" loading={isRefreshing} disabled={busy !== null}
          onPress={() => { setError(null); void refresh(); }} />
      </View>
      {isLoading ? <Loading testID="notifications-loading" message="Cargando notificaciones..." /> : errorMessage ? (
        <ErrorMessage testID="notifications-error" message={errorMessage} onRetry={refresh} />
      ) : data ? (
        <>
          <Text testID="notifications-unread">No leídas: {data.unread}</Text>
          <Button testID="notifications-read-all" title="Marcar todas como leídas" variant="outline" disabled={busy !== null || isRefreshing}
            loading={busy === 'all'} onPress={() => { void mark(null); }} />
          {data.items.length === 0 ? (
            <EmptyState testID="notifications-empty" title="Sin notificaciones" message={unreadOnly ? 'No tienes notificaciones pendientes de leer.' : 'Todavía no tienes notificaciones.'} />
          ) : (
            <View testID="notifications-list" style={styles.list}>
              <Text testID="notifications-showing">Mostrando {Math.min(visibleCount, data.items.length)} de {data.items.length}</Text>
              {data.items.slice(0, visibleCount).map((notification) => (
                <Card key={notification.id} testID={`notification-card-${notification.id}`}>
                  <Text accessibilityRole="header" style={styles.title}>{notification.title}</Text>
                  <Text>{notification.message}</Text>
                  <Text>{notification.read ? 'Leída' : 'No leída'}</Text>
                  {notification.requestId ? <Text>Solicitud #{notification.requestId}</Text> : null}
                  <Button testID={`notification-read-${notification.id}`} title={notification.read ? 'Leída' : 'Marcar como leída'} variant="outline"
                    disabled={notification.read || busy !== null || isRefreshing} loading={busy === notification.id} onPress={() => { void mark(notification.id); }} />
                  {notification.orderId !== null || notification.vehicleId !== null ? (
                    <Button testID={`notification-open-${notification.id}`} title="Ver recurso asociado" variant="outline" onPress={() => open(notification)} />
                  ) : null}
                </Card>
              ))}
              {visibleCount < data.items.length ? (
                <Button testID="notifications-load-more" title="Mostrar más notificaciones" onPress={() => setVisibleCount((current) => current + DISPLAY_PAGE_SIZE)} />
              ) : null}
            </View>
          )}
        </>
      ) : null}
      {error ? <Text testID="notifications-action-error" accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  list: { gap: spacing.md },
  title: { color: colors.text, fontWeight: '700', marginBottom: spacing.sm },
  error: { color: colors.danger },
});
