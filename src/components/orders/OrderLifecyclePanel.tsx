import { useRef, useState, type ReactNode } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Input } from '@/components/common';
import { getOrderStatusLabel, ORDER_STATUS } from '@/constants/orderStatus';
import type { UserRole } from '@/constants/roles';
import { colors, radius, spacing } from '@/constants/theme';
import type { AvailabilityResult } from '@/models/inventory.model';
import type { WorkOrder } from '@/models/order.model';
import {
  ORDER_REASON_MAX_LENGTH,
  orderLifecycleService,
  type Mechanic,
  type OrderHistoryEntry,
} from '@/services/order-lifecycle.service';
import { useAuthStore } from '@/stores/authStore';
import { formatDate } from '@/utils/formatters';

/** Operaciones del ciclo de vida; inyectables para pruebas. */
export type OrderLifecycleActions = Pick<
  typeof orderLifecycleService,
  | 'getHistory'
  | 'assignMechanic'
  | 'markReady'
  | 'registerDelivery'
  | 'registerReturn'
  | 'requestCancellation'
  | 'getOrderAvailability'
  | 'confirmAvailability'
  | 'listMechanics'
>;

interface OrderLifecyclePanelProps {
  order: WorkOrder;
  role: UserRole;
  /** Se invoca tras una operación persistida para recargar la orden. */
  onChanged: () => void;
  actions?: OrderLifecycleActions;
}

/** Estados previos a la aprobación inicial: el Cliente aún puede pedir cancelar (MS2 lo verifica). */
const CLIENT_CANCELLABLE: string[] = [
  ORDER_STATUS.RECIBIDO,
  ORDER_STATUS.ESPERANDO_DIAGNOSTICO,
  ORDER_STATUS.ESPERANDO_APROBACION_PRESUPUESTO,
];

const TERMINAL: string[] = [ORDER_STATUS.ENTREGADO, ORDER_STATUS.CANCELADO];

const messageOf = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

type Pending =
  | null
  | 'markReady'
  | 'delivery'
  | 'return'
  | 'cancel'
  | 'confirmAvailability';

/**
 * Acciones del ciclo de vida de la orden permitidas al rol según el
 * contrato (ver order-lifecycle.service). El backend sigue autorizando cada
 * operación; aquí solo se ofrecen las que corresponden al estado y al rol.
 */
export function OrderLifecyclePanel({
  order,
  role,
  onChanged,
  actions = orderLifecycleService,
}: OrderLifecyclePanelProps) {
  const userId = useAuthStore((state) => state.user?.id);
  const [confirming, setConfirming] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [mechanics, setMechanics] = useState<Mechanic[] | null>(null);
  const [availability, setAvailability] = useState<AvailabilityResult | null>(null);
  const inFlight = useRef(false);

  const run = async (operation: () => Promise<string | null>, fallback: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const message = await operation();
      if (message !== null) {
        setNotice(message);
        setConfirming(null);
        setText('');
        onChanged();
      }
    } catch (caught: unknown) {
      setError(messageOf(caught, fallback));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const status = order.status;
  const isTerminal = TERMINAL.includes(status);
  const isAssignedMechanic =
    role === 'mecanico' && userId != null && String(order.assignedMechanicId) === String(userId);

  const buttons: ReactNode[] = [];

  if (role === 'administrador' && !isTerminal) {
    buttons.push(
      <Button
        key="assign"
        testID="order-lifecycle-assign"
        title={order.assignedMechanicId ? 'Reasignar mecánico' : 'Asignar mecánico'}
        variant="outline"
        disabled={busy}
        onPress={() =>
          run(async () => {
            setConfirming(null);
            setMechanics(await actions.listMechanics());
            return null;
          }, 'No fue posible cargar los mecánicos.')
        }
      />,
    );
  }

  if (role === 'administrador' && status === ORDER_STATUS.ESPERANDO_REPUESTOS) {
    buttons.push(
      <Button
        key="availability"
        testID="order-lifecycle-check-availability"
        title="Verificar disponibilidad de repuestos"
        variant="outline"
        disabled={busy}
        onPress={() =>
          run(async () => {
            setAvailability(await actions.getOrderAvailability(order.id));
            return null;
          }, 'No fue posible verificar la disponibilidad.')
        }
      />,
      <Button
        key="reserve"
        testID="order-lifecycle-confirm-availability"
        title="Reservar repuestos e iniciar reparación"
        disabled={busy}
        onPress={() => setConfirming('confirmAvailability')}
      />,
    );
  }

  if (role === 'administrador' && status === ORDER_STATUS.LISTO_PARA_ENTREGA) {
    buttons.push(
      <Button
        key="delivery"
        testID="order-lifecycle-delivery"
        title="Registrar entrega del vehículo"
        disabled={busy}
        onPress={() => setConfirming('delivery')}
      />,
    );
  }

  if (role === 'administrador' && status === ORDER_STATUS.CANCELADO) {
    buttons.push(
      <Button
        key="return"
        testID="order-lifecycle-return"
        title="Registrar devolución del vehículo"
        variant="outline"
        disabled={busy}
        onPress={() => setConfirming('return')}
      />,
    );
  }

  if (role === 'mecanico' && status === ORDER_STATUS.EN_REPARACION) {
    buttons.push(
      <Button
        key="ready"
        testID="order-lifecycle-mark-ready"
        title="Marcar como lista para entrega"
        disabled={busy || !isAssignedMechanic}
        onPress={() => setConfirming('markReady')}
      />,
    );
  }

  if (role === 'cliente' && CLIENT_CANCELLABLE.includes(status)) {
    buttons.push(
      <Button
        key="cancel"
        testID="order-lifecycle-request-cancel"
        title="Solicitar cancelación"
        variant="danger"
        disabled={busy}
        onPress={() => setConfirming('cancel')}
      />,
    );
  }

  const confirmations: Record<Exclude<Pending, null>, { question: string; label: string; needsText?: 'required' | 'optional'; execute: () => Promise<string> }> = {
    markReady: {
      question: '¿Confirmas que el trabajo está terminado y la orden queda lista para entrega?',
      label: 'Confirmar',
      needsText: 'optional',
      execute: async () => {
        await actions.markReady(order.id, text);
        return 'La orden quedó lista para entrega.';
      },
    },
    delivery: {
      question: '¿Confirmas la entrega física del vehículo al cliente? La orden quedará Entregada.',
      label: 'Confirmar entrega',
      needsText: 'optional',
      execute: async () => {
        await actions.registerDelivery(order.id, text);
        return 'Entrega registrada.';
      },
    },
    return: {
      question: '¿Confirmas la devolución física del vehículo de esta orden cancelada?',
      label: 'Confirmar devolución',
      execute: async () => {
        await actions.registerReturn(order.id);
        return 'Devolución registrada.';
      },
    },
    cancel: {
      question: 'El taller revisará tu solicitud. La orden no cambia de estado hasta que la confirme.',
      label: 'Enviar solicitud',
      needsText: 'required',
      execute: async () => {
        await actions.requestCancellation(order.id, text);
        return 'Solicitud de cancelación enviada. El taller debe confirmarla.';
      },
    },
    confirmAvailability: {
      question: 'Se reservarán los repuestos del presupuesto aprobado y la orden pasará a En reparación.',
      label: 'Confirmar reserva',
      execute: async () => {
        const result = await actions.confirmAvailability(order.id);
        if (!result?.applied) throw new Error('No se confirmó la aplicación de la reserva. Consulta el estado de la orden.');
        return 'Repuestos reservados. La orden pasa a En reparación.';
      },
    },
  };

  const current = confirming ? confirmations[confirming] : null;

  return (
    <Card testID="order-lifecycle">
      <Text accessibilityRole="header" style={styles.title}>
        Gestión de la orden
      </Text>
      <Text style={styles.muted}>Estado actual: {getOrderStatusLabel(status)}</Text>

      {role === 'mecanico' && status === ORDER_STATUS.EN_REPARACION && !isAssignedMechanic ? (
        <Text style={styles.muted}>Solo el mecánico asignado puede marcar la orden como lista.</Text>
      ) : null}

      {buttons.length === 0 && !isTerminal ? (
        <Text testID="order-lifecycle-no-actions" style={styles.muted}>
          No hay acciones disponibles para tu rol en este estado.
        </Text>
      ) : null}

      <View style={styles.actions}>{buttons}</View>

      {mechanics ? (
        <MechanicPicker
          mechanics={mechanics}
          currentId={order.assignedMechanicId}
          busy={busy}
          onCancel={() => setMechanics(null)}
          onPick={(mechanic, observation) =>
            run(async () => {
              await actions.assignMechanic(order.id, mechanic.id, observation);
              setMechanics(null);
              return `Orden asignada a ${mechanic.name}.`;
            }, 'No fue posible asignar el mecánico.')
          }
        />
      ) : null}

      {availability ? (
        <View testID="order-lifecycle-availability" style={styles.box}>
          <Text style={availability.allAvailable ? styles.ok : styles.warning}>
            {availability.allAvailable
              ? 'Hay stock para todo el alcance aprobado.'
              : 'Aún faltan repuestos para continuar.'}
          </Text>
          {availability.parts.map((part) => (
            <Text key={part.partId} style={styles.muted}>
              {part.name}: requiere {part.required}, disponibles {part.available}
              {part.missing > 0 ? `, faltan ${part.missing}` : ''}
            </Text>
          ))}
        </View>
      ) : null}

      {current ? (
        <View testID="order-lifecycle-confirm" style={styles.box}>
          <Text style={styles.strong}>{current.question}</Text>
          {current.needsText ? (
            <Input
              testID="order-lifecycle-text"
              label={current.needsText === 'required' ? 'Motivo (obligatorio)' : 'Observación (opcional)'}
              value={text}
              onChangeText={setText}
              maxLength={ORDER_REASON_MAX_LENGTH}
              multiline
              editable={!busy}
            />
          ) : null}
          <Button
            testID="order-lifecycle-confirm-submit"
            title={current.label}
            loading={busy}
            onPress={() => {
              if (current.needsText === 'required' && !text.trim()) {
                setError('Indica el motivo.');
                return;
              }
              void run(current.execute, 'No fue posible completar la operación.');
            }}
          />
          <Button
            title="Cancelar"
            variant="outline"
            disabled={busy}
            onPress={() => {
              setConfirming(null);
              setText('');
            }}
          />
        </View>
      ) : null}

      {error ? (
        <Text testID="order-lifecycle-error" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text testID="order-lifecycle-notice" accessibilityLiveRegion="polite" style={styles.ok}>
          {notice}
        </Text>
      ) : null}

      <OrderHistorySection orderId={order.id} loadHistory={actions.getHistory} />
    </Card>
  );
}

function MechanicPicker({
  mechanics,
  currentId,
  busy,
  onPick,
  onCancel,
}: {
  mechanics: Mechanic[];
  currentId: string | null;
  busy: boolean;
  onPick: (mechanic: Mechanic, observation: string) => void;
  onCancel: () => void;
}) {
  const [observation, setObservation] = useState('');

  return (
    <View testID="order-lifecycle-mechanics" style={styles.box}>
      <Text style={styles.strong}>Selecciona el mecánico responsable</Text>
      {mechanics.length === 0 ? (
        <Text style={styles.muted}>No hay mecánicos activos registrados.</Text>
      ) : (
        mechanics.map((mechanic) => (
          <Button
            key={mechanic.id}
            testID={`order-lifecycle-mechanic-${mechanic.id}`}
            title={`${mechanic.name}${String(mechanic.id) === String(currentId) ? ' (actual)' : ''}`}
            variant="outline"
            disabled={busy || String(mechanic.id) === String(currentId)}
            accessibilityLabel={`Asignar a ${mechanic.name}`}
            onPress={() => onPick(mechanic, observation)}
          />
        ))
      )}
      <Input
        testID="order-lifecycle-assign-note"
        label="Observación (opcional)"
        value={observation}
        onChangeText={setObservation}
        maxLength={ORDER_REASON_MAX_LENGTH}
        editable={!busy}
      />
      <Button title="Cerrar" variant="outline" disabled={busy} onPress={onCancel} />
    </View>
  );
}

/** Historial de estados bajo demanda (GET /ordenes/{id}/historial). */
function OrderHistorySection({
  orderId,
  loadHistory,
}: {
  orderId: string;
  loadHistory: (orderId: string) => Promise<OrderHistoryEntry[]>;
}) {
  const [entries, setEntries] = useState<OrderHistoryEntry[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      setEntries(await loadHistory(orderId));
    } catch (caught: unknown) {
      setError(messageOf(caught, 'No fue posible cargar el historial.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.history}>
      <Button
        testID="order-history-show"
        title={entries ? 'Actualizar historial' : 'Ver historial de estados'}
        variant="outline"
        loading={loading}
        onPress={load}
      />
      {error ? (
        <Text testID="order-history-error" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {entries ? (
        entries.length === 0 ? (
          <Text testID="order-history-empty" style={styles.muted}>
            La orden aún no tiene cambios de estado registrados.
          </Text>
        ) : (
          entries.map((entry) => (
            <View key={entry.id} testID={`order-history-${entry.id}`} style={styles.entry}>
              <Text style={styles.strong}>
                {entry.from ? `${getOrderStatusLabel(entry.from)} → ` : ''}
                {entry.to ? getOrderStatusLabel(entry.to) : 'Estado desconocido'}
              </Text>
              <Text style={styles.muted}>
                {formatDate(entry.at)} · {entry.origin === 'sistema' ? 'Sistema' : `Usuario ${entry.actorId ?? '—'}`}
              </Text>
              {entry.observation ? <Text style={styles.muted}>{entry.observation}</Text> : null}
            </View>
          ))
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  muted: { marginTop: spacing.xs, color: colors.textSecondary, fontSize: 13 },
  strong: { color: colors.text, fontSize: 14, fontWeight: '700' },
  actions: { marginTop: spacing.md, gap: spacing.sm },
  box: {
    marginTop: spacing.md,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  history: { marginTop: spacing.lg, gap: spacing.sm },
  entry: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  ok: { marginTop: spacing.sm, color: colors.success, fontSize: 13, fontWeight: '700' },
  warning: { color: colors.warning, fontSize: 13, fontWeight: '700' },
  error: { marginTop: spacing.sm, color: colors.danger, fontSize: 13, fontWeight: '700' },
});
