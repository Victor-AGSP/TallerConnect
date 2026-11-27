import { useRef, useState } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Input } from '@/components/common';
import { colors, spacing } from '@/constants/theme';
import type { CreateVehicleRequestDto, UpdateVehicleRequestDto } from '@/dto/vehicle.dto';
import type { Vehicle } from '@/models/vehicle.model';
import { vehiclesService } from '@/services/vehicles.service';

/** Límites de `VehiculoCrear` / `VehiculoActualizar` (MS2). */
export const VEHICLE_TEXT_MAX_LENGTH = 60;

interface Fields {
  plate: string;
  brand: string;
  model: string;
  year: string;
  mileage: string;
}

type FieldErrors = Partial<Record<keyof Fields, string>>;

const INTEGER = /^-?\d+$/;

/** Entero opcional: vacío → null. `undefined` si no es válido. */
function parseOptionalInteger(value: string): number | null | undefined {
  const text = value.trim();
  if (!text) return null;
  // JSON entero sin pérdida: un valor mayor que 2^53 − 1 cambiaría al convertirse.
  return INTEGER.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : undefined;
}

/**
 * Valida según el contrato: patente obligatoria (sin formato impuesto), marca
 * y modelo de 1 a 60 caracteres, año y kilometraje enteros opcionales.
 */
export function validateVehicleFields(fields: Fields, mode: 'create' | 'edit') {
  const errors: FieldErrors = {};
  if (mode === 'create' && !fields.plate.trim()) errors.plate = 'La patente es obligatoria.';
  for (const key of ['brand', 'model'] as const) {
    const text = fields[key].trim();
    if (!text) errors[key] = 'Este campo es obligatorio.';
    else if (text.length > VEHICLE_TEXT_MAX_LENGTH) errors[key] = `Máximo ${VEHICLE_TEXT_MAX_LENGTH} caracteres.`;
  }
  const year = parseOptionalInteger(fields.year);
  const mileage = parseOptionalInteger(fields.mileage);
  if (year === undefined) errors.year = 'El año debe ser un número entero.';
  if (mileage === undefined) errors.mileage = 'El kilometraje debe ser un número entero.';
  return { errors, year: year ?? null, mileage: mileage ?? null };
}

const messageOf = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

interface VehicleFormProps {
  /** Sin vehículo: registro (POST /vehiculos). Con vehículo: edición (PATCH). */
  vehicle?: Vehicle;
  onSaved: (vehicle: Vehicle) => void;
  onCancel?: () => void;
  createVehicle?: (data: CreateVehicleRequestDto) => Promise<Vehicle>;
  updateVehicle?: (id: string, data: UpdateVehicleRequestDto) => Promise<Vehicle>;
}

/**
 * Registro y edición de vehículos del Cliente autenticado (MS2). La patente
 * y el propietario son inmutables: la edición solo envía los campos que
 * cambiaron. El backend rechaza patentes duplicadas (409).
 */
export function VehicleForm({
  vehicle,
  onSaved,
  onCancel,
  createVehicle = (data) => vehiclesService.createVehicle(data),
  updateVehicle = (id, data) => vehiclesService.updateVehicle(id, data),
}: VehicleFormProps) {
  const mode = vehicle ? 'edit' : 'create';
  const initial: Fields = {
    plate: vehicle?.plate ?? '',
    brand: vehicle?.brand ?? '',
    model: vehicle?.model ?? '',
    year: vehicle?.year != null ? String(vehicle.year) : '',
    mileage: vehicle?.mileage != null ? String(vehicle.mileage) : '',
  };
  const [fields, setFields] = useState<Fields>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const set = (key: keyof Fields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async () => {
    if (inFlight.current) return;
    const result = validateVehicleFields(fields, mode);
    if (Object.values(result.errors).some(Boolean)) {
      setErrors(result.errors);
      return;
    }

    let request: () => Promise<Vehicle>;
    if (vehicle) {
      const changes: UpdateVehicleRequestDto = {};
      if (fields.brand.trim() !== (vehicle.brand ?? '')) changes.marca = fields.brand.trim();
      if (fields.model.trim() !== (vehicle.model ?? '')) changes.modelo = fields.model.trim();
      if (result.year !== (vehicle.year ?? null)) changes.anio = result.year;
      if (result.mileage !== (vehicle.mileage ?? null)) changes.kilometraje = result.mileage;
      if (Object.keys(changes).length === 0) {
        setError('No hay cambios que guardar.');
        return;
      }
      request = () => updateVehicle(vehicle.id, changes);
    } else {
      request = () =>
        createVehicle({
          patente: fields.plate.trim(),
          marca: fields.brand.trim(),
          modelo: fields.model.trim(),
          anio: result.year,
          kilometraje: result.mileage,
        });
    }

    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      onSaved(await request());
    } catch (caught: unknown) {
      setError(messageOf(caught, vehicle ? 'No fue posible guardar el vehículo.' : 'No fue posible registrar el vehículo.'));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <Card testID={vehicle ? 'vehicle-edit-form' : 'vehicle-create-form'}>
      <Text accessibilityRole="header" style={styles.title}>
        {vehicle ? 'Editar vehículo' : 'Registrar vehículo'}
      </Text>
      <View style={styles.fields}>
        {vehicle ? (
          <Text style={styles.muted}>Patente {vehicle.plate} (no se puede modificar)</Text>
        ) : (
          <Input testID="vehicle-form-plate" label="Patente" value={fields.plate} onChangeText={set('plate')} autoCapitalize="characters" error={errors.plate} editable={!busy} />
        )}
        <Input testID="vehicle-form-brand" label="Marca" value={fields.brand} onChangeText={set('brand')} maxLength={VEHICLE_TEXT_MAX_LENGTH} error={errors.brand} editable={!busy} />
        <Input testID="vehicle-form-model" label="Modelo" value={fields.model} onChangeText={set('model')} maxLength={VEHICLE_TEXT_MAX_LENGTH} error={errors.model} editable={!busy} />
        <Input testID="vehicle-form-year" label="Año (opcional)" value={fields.year} onChangeText={set('year')} keyboardType="number-pad" error={errors.year} editable={!busy} />
        <Input testID="vehicle-form-mileage" label="Kilometraje (opcional)" value={fields.mileage} onChangeText={set('mileage')} keyboardType="number-pad" error={errors.mileage} editable={!busy} />
      </View>
      {error ? (
        <Text testID="vehicle-form-error" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Button testID="vehicle-form-submit" title={vehicle ? 'Guardar cambios' : 'Registrar vehículo'} loading={busy} onPress={submit} />
      {onCancel ? <Button title="Cancelar" variant="outline" disabled={busy} onPress={onCancel} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  fields: { marginTop: spacing.md, gap: spacing.sm },
  muted: { color: colors.textSecondary, fontSize: 13 },
  error: { marginTop: spacing.sm, color: colors.danger, fontSize: 13, fontWeight: '700' },
});
