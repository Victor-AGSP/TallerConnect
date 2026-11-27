import { Fragment, useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { EvidenceCapturePanel } from '@/components/evidence/EvidenceCapturePanel';
import { OrderEvidenceList } from '@/components/evidence/OrderEvidenceList';
import {
  MechanicUpdatePanel,
  acceptsEvidence,
} from '@/components/orders/MechanicUpdatePanel';
import { OrderDetailView } from '@/components/orders/OrderDetailView';
import { OrderLifecyclePanel } from '@/components/orders/OrderLifecyclePanel';
import type { WorkOrder } from '@/models/order.model';
import { ordersService } from '@/services/orders.service';

/**
 * Detalle de una orden de trabajo asignada al mecánico autenticado.
 * Consulta GET /api/ordenes/{id} mediante OrdersService, registra avances en
 * la bitácora (MS2) y permite adjuntar evidencia fotográfica (MS4) a esa orden.
 */
export default function OrdenAsignadaScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();

  const loadOrder = useCallback(
    (orderId: string) => ordersService.getOrderById(orderId),
    [],
  );

  const openBudget = useCallback(() => {
    if (id) router.push({ pathname: '/(mecanico)/ordenes/[id]/presupuesto' as never, params: { id } });
  }, [id, router]);

  // `key` reinicia formularios, selección y envíos al cambiar de orden.
  const renderSections = useCallback(
    (order: WorkOrder, { refresh }: { refresh: () => Promise<void> }) => (
      <Fragment key={order.id}>
        <OrderLifecyclePanel order={order} role="mecanico" onChanged={() => void refresh()} />
        <MechanicUpdatePanel order={order} />
        {acceptsEvidence(order.status) ? <EvidenceCapturePanel orderId={order.id} /> : null}
        <OrderEvidenceList orderId={order.id} role="mecanico" />
      </Fragment>
    ),
    [],
  );

  return (
    <OrderDetailView
      eyebrow="Área de trabajo"
      orderId={id}
      loadOrder={loadOrder}
      onOpenBudget={openBudget}
      renderSections={renderSections}
    />
  );
}
