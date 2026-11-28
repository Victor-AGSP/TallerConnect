import { EMPTY_STATE_COPY } from '@/constants/emptyStates';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/common';
import { VehicleForm } from '@/components/vehicles/VehicleForm';
import { VehicleListView } from '@/components/vehicles/VehicleListView';
import { vehiclesService } from '@/services/vehicles.service';

/**
 * Listado de vehículos del cliente autenticado.
 * Consulta GET /api/vehiculos mediante VehiclesService.getMyVehicles y
 * permite registrar uno nuevo (POST /api/vehiculos, solo Cliente).
 * El backend determina el alcance del cliente a partir del token.
 */
export default function MisVehiculosScreen() {
  const router = useRouter();
  const [registering, setRegistering] = useState(false);
  const loadVehicles = useCallback(
    () => vehiclesService.getMyVehicles(),
    [],
  );

  return (
    <VehicleListView
      eyebrow="Portal del cliente"
      title="Mis vehículos"
      subtitle="Vehículos registrados a tu nombre en el taller."
      emptyMessage={EMPTY_STATE_COPY.vehicles.clientMessage}
      onOpenVehicle={(id) => router.push(`/(cliente)/vehiculos/${id}` as never)}
      loadVehicles={loadVehicles}
      renderHeader={({ refresh }) =>
        registering ? (
          <VehicleForm
            onCancel={() => setRegistering(false)}
            onSaved={(vehicle) => {
              setRegistering(false);
              void refresh();
              router.push(`/(cliente)/vehiculos/${vehicle.id}` as never);
            }}
          />
        ) : (
          <Button
            testID="vehicle-register-start"
            title="Registrar vehículo"
            onPress={() => setRegistering(true)}
          />
        )
      }
    />
  );
}
