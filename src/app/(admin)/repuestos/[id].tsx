import { useLocalSearchParams } from 'expo-router';

import { PartDetailScreen } from '@/components/inventory/PartManagement';

/** Gestión de un repuesto: stock, movimientos, edición y eliminación (Administrador). */
export default function RepuestoDetalleScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <PartDetailScreen partId={id} />;
}
