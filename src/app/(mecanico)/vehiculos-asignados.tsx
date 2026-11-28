import { EMPTY_STATE_COPY } from '@/constants/emptyStates';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { VehicleListView } from '@/components/vehicles/VehicleListView';
import { vehiclesService } from '@/services/vehicles.service';

/**
 * Listado de vehículos asignados al mecánico autenticado.
 * Consulta GET /api/vehiculos/asignados mediante VehiclesService.
 */
export default function VehiculosAsignadosScreen() {
  const router = useRouter();
  const loadVehicles = useCallback(
    () => vehiclesService.getAssignedVehicles(),
    [],
  );

  return (
    <VehicleListView
      eyebrow="Área de trabajo"
      title="Vehículos asignados"
      subtitle="Vehículos sobre los que tienes trabajo asignado."
      emptyMessage={EMPTY_STATE_COPY.vehicles.mechanicMessage}
      onOpenVehicle={(id) => router.push(`/(mecanico)/vehiculos/${id}` as never)}
      loadVehicles={loadVehicles}
    />
  );
}
