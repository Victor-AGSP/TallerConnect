import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';

import { StyleSheet, Text, View } from 'react-native';

import { Button, Card } from '@/components/common';
import { getOrderStatusLabel } from '@/constants/orderStatus';
import { colors, spacing } from '@/constants/theme';
import {
  orderLifecycleService,
  type CancellationRequest,
} from '@/services/order-lifecycle.service';
import { formatDate } from '@/utils/formatters';

const messageOf = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

/**
 * Solicitudes de cancelación pendientes (solo Administrador). Se cargan bajo
 * demanda: GET /ordenes/cancelaciones/pendientes; confirmar envía
 * POST /ordenes/{id}/cancelacion/confirmacion (MS2 revalida en MS3 que no
 * exista una aprobación inicial).
 */
export function PendingCancellationsSection({
  actions = orderLifecycleService,
}: {
  actions?: Pick<typeof orderLifecycleService, 'getPendingCancellations' | 'confirmCancellation'>;
}) {
  const [items, setItems] = useState<CancellationRequest[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);
  const nextOffset = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const [hasMore, setHasMore] = useState(false);
  useEffect(() => () => { controller.current?.abort(); }, []);

  const load = async (more = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      controller.current = new AbortController();
      const rows = await actions.getPendingCancellations(more ? nextOffset.current : 0, controller.current.signal);
      if (controller.current.signal.aborted) return;
      nextOffset.current = (more ? nextOffset.current : 0) + rows.length;
      setHasMore(rows.length === 100);
      setItems((current) => Array.from(new Map([...(more ? current ?? [] : []),...rows].map((item) => [item.id,item])).values()));
    } catch (caught: unknown) {
      setError(messageOf(caught, 'No fue posible cargar las cancelaciones pendientes.'));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  const confirm = async (request: CancellationRequest) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    try {
      await actions.confirmCancellation(request.orderId);
      setNotice(`Orden ${request.orderId} cancelada.`);
      setConfirming(null);
      const rows = await actions.getPendingCancellations(0);
      nextOffset.current = rows.length; setHasMore(rows.length === 100); setItems(rows);
    } catch (caught: unknown) {
      setError(messageOf(caught, 'No fue posible confirmar la cancelación.'));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  };

  return (
    <Card testID="pending-cancellations">
      <Text accessibilityRole="header" style={styles.title}>
        Solicitudes de cancelación
      </Text>
      <Button
        testID="pending-cancellations-load"
        title={items ? 'Actualizar solicitudes' : 'Ver solicitudes pendientes'}
        variant="outline"
        loading={loading && !confirming}
        disabled={loading}
        onPress={() => { void load(); }}
      />
      {error ? (
        <Text testID="pending-cancellations-error" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {notice ? <Text style={styles.ok}>{notice}</Text> : null}
      {items && items.length === 0 ? (
        <Text testID="pending-cancellations-empty" style={styles.muted}>
          No hay solicitudes pendientes.
        </Text>
      ) : null}
      {items?.map((request) => (
        <View key={request.id} testID={`pending-cancellation-${request.id}`} style={styles.item}>
          <Text style={styles.strong}>Orden {request.orderId}</Text>
          <Text style={styles.muted}>
            {formatDate(request.requestedAt)}
            {request.statusWhenRequested ? ` · ${getOrderStatusLabel(request.statusWhenRequested)}` : ''}
          </Text>
          <Text style={styles.muted}>Motivo: {request.reason}</Text>
          {confirming === request.id ? (
            <>
              <Text style={styles.strong}>¿Cancelar la orden {request.orderId}? Es un estado terminal.</Text>
              <Button
                testID={`pending-cancellation-confirm-${request.id}`}
                title="Confirmar cancelación"
                variant="danger"
                loading={loading}
                onPress={() => confirm(request)}
              />
              <Button title="Volver" variant="outline" disabled={loading} onPress={() => setConfirming(null)} />
            </>
          ) : (
            <Button
              testID={`pending-cancellation-review-${request.id}`}
              title="Confirmar cancelación"
              variant="outline"
              disabled={loading}
              onPress={() => setConfirming(request.id)}
            />
          )}
        </View>
      ))}
      {hasMore ? <Button title="Cargar más solicitudes" loading={loading} onPress={() => { void load(true); }} /> : null}
    </Card>
  );
}

/**
 * Crear una orden de trabajo para un vehículo (solo Administrador,
 * POST /ordenes). MS2 responde 409 si el vehículo ya tiene una orden activa.
 */
export function CreateOrderForVehicle({
  vehicleId,
  createOrder = orderLifecycleService.createOrder,
}: {
  vehicleId: string;
  createOrder?: (vehicleId: string) => Promise<{ id: string }>;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const submit = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const order = await createOrder(vehicleId);
      setConfirming(false);
      router.push({ pathname: '/(admin)/ordenes/[id]' as never, params: { id: order.id } });
    } catch (caught: unknown) {
      setError(messageOf(caught, 'No fue posible crear la orden de trabajo.'));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <View testID="create-order" style={styles.box}>
      {confirming ? (
        <>
          <Text style={styles.strong}>¿Crear una orden de trabajo para este vehículo? Quedará en estado Recibido.</Text>
          <Button testID="create-order-confirm" title="Crear orden" loading={busy} onPress={submit} />
          <Button title="Cancelar" variant="outline" disabled={busy} onPress={() => setConfirming(false)} />
        </>
      ) : (
        <Button testID="create-order-start" title="Crear orden de trabajo" onPress={() => setConfirming(true)} />
      )}
      {error ? (
        <Text testID="create-order-error" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: spacing.sm },
  muted: { marginTop: spacing.xs, color: colors.textSecondary, fontSize: 13 },
  strong: { color: colors.text, fontSize: 14, fontWeight: '700' },
  item: { gap: spacing.xs, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  box: { marginTop: spacing.md, gap: spacing.sm },
  ok: { marginTop: spacing.sm, color: colors.success, fontSize: 13, fontWeight: '700' },
  error: { marginTop: spacing.sm, color: colors.danger, fontSize: 13, fontWeight: '700' },
});
