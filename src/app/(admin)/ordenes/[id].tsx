import { Fragment, useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { OrderEvidenceList } from '@/components/evidence/OrderEvidenceList';
import { OrderDetailView } from '@/components/orders/OrderDetailView';
import { OrderLifecyclePanel } from '@/components/orders/OrderLifecyclePanel';
import type { WorkOrder } from '@/models/order.model';
import { ordersService } from '@/services/orders.service';

/**
 * Detalle de una orden de trabajo para la administración del taller.
 * Consulta GET /api/ordenes/{id} mediante OrdersService y enlaza a su
 * presupuesto (MS3) y a sus evidencias (MS4).
 */
export default function OrdenScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();

  const loadOrder = useCallback(
    (orderId: string) => ordersService.getOrderById(orderId),
    [],
  );

  const openBudget = useCallback(() => {
    if (id) router.push({ pathname: '/ordenes/[id]/presupuesto' as never, params: { id } });
  }, [id, router]);

  // Evidencias visibles según el alcance que MS4 aplica a este rol.
  const renderSections = useCallback(
    (order: WorkOrder, { refresh }: { refresh: () => Promise<void> }) => (
      <Fragment key={order.id}>
        <OrderLifecyclePanel order={order} role="administrador" onChanged={() => void refresh()} />
        <OrderEvidenceList orderId={order.id} role="administrador" />
      </Fragment>
    ),
    [],
  );

  return (
    <OrderDetailView
      eyebrow="Administración"
      orderId={id}
      loadOrder={loadOrder}
      onOpenBudget={openBudget}
      renderSections={renderSections}
    />
  );
}
