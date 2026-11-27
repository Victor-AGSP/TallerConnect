import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';

import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, EmptyState, ErrorMessage, Input, Loading } from '@/components/common';
import { AppScreen } from '@/components/layout/AppScreen';
import { colors, radius, spacing } from '@/constants/theme';
import { useDataQuery } from '@/hooks/useDataQuery';
import type { Part } from '@/models/part.model';
import type { Provider } from '@/models/provider.model';
import {
  INVENTORY_MAX_UNITS,
  INVENTORY_OBSERVATION_MAX_LENGTH,
  stockService,
  type ManualMovementType,
  type StockAlert,
  type StockMovement,
} from '@/services/inventory.service';
import { partsService } from '@/services/parts.service';
import { providersService } from '@/services/providers.service';
import { formatDate } from '@/utils/formatters';
import { useAuthStore } from '@/stores/authStore';
import { movementJournal } from '@/services/movement-journal';
import { sessionGeneration, isCurrentSession } from '@/services/api/session-identity';

/** Límites de `RepuestoCrear` (MS3). */
export const PART_NAME_MAX_LENGTH = 120;

const messageOf = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

const NON_NEGATIVE_INTEGER = /^\d+$/;
/** Stock y umbrales de MS3: entero de 0 a 1.000.000 (sin pérdida de precisión). */
const isUnitCount = (text: string) =>
  NON_NEGATIVE_INTEGER.test(text) && Number(text) <= INVENTORY_MAX_UNITS;
const INTEGER = /^-?\d+$/;

/** Ejecuta una operación con bloqueo síncrono contra pulsaciones repetidas. */
function useGuard() {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (operation: () => Promise<void>, fallback: string) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await operation();
      return true;
    } catch (caught: unknown) {
      setError(messageOf(caught, fallback));
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}

function Feedback({ testID, error, notice }: { testID: string; error: string | null; notice?: string | null }) {
  return (
    <>
      {error ? (
        <Text testID={`${testID}-error`} accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text testID={`${testID}-notice`} accessibilityLiveRegion="polite" style={styles.ok}>
          {notice}
        </Text>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Alta y edición de repuestos (solo Administrador)                     */
/* ------------------------------------------------------------------ */

export interface PartFormProps {
  part?: Part;
  onSaved: (part: Part) => void;
  onCancel: () => void;
  loadProviders?: () => Promise<Provider[]>;
  createPart?: typeof partsService.createPart;
  updatePart?: typeof partsService.updatePart;
}

/**
 * POST /repuestos (proveedor, nombre 1-120, stock inicial >= 0 respaldado
 * por un ingreso, umbral particular opcional) y PATCH /repuestos/{id}
 * (nombre, proveedor, umbral; el stock solo cambia con movimientos).
 * Umbral vacío = umbral general (`umbral_particular: null`).
 */
export function PartForm({
  part,
  onSaved,
  onCancel,
  loadProviders = () => providersService.getProviders(),
  createPart = (data) => partsService.createPart(data),
  updatePart = (id, data) => partsService.updatePart(id, data),
}: PartFormProps) {
  const [name, setName] = useState(part?.name ?? '');
  const [providerId, setProviderId] = useState(part?.providerId ?? '');
  const [initialStock, setInitialStock] = useState('0');
  const [threshold, setThreshold] = useState(part?.customThreshold != null ? String(part.customThreshold) : '');
  const [observation, setObservation] = useState('');
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const { busy, error, setError, run } = useGuard();

  const pickProvider = () =>
    run(async () => setProviders(await loadProviders()), 'No fue posible cargar los proveedores.');

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > PART_NAME_MAX_LENGTH) {
      setError(`El nombre debe tener entre 1 y ${PART_NAME_MAX_LENGTH} caracteres.`);
      return;
    }
    if (!/^[1-9]\d*$/.test(providerId)) {
      setError('Selecciona el proveedor del repuesto.');
      return;
    }
    if (threshold.trim() && !isUnitCount(threshold.trim())) {
      setError('El umbral debe ser un número entero entre 0 y 1.000.000.');
      return;
    }
    const thresholdValue = threshold.trim() ? Number(threshold.trim()) : null;

    if (part) {
      const changes: Parameters<typeof updatePart>[1] = {};
      if (trimmed !== part.name) changes.nombre = trimmed;
      if (providerId !== part.providerId) changes.proveedor_id = Number(providerId);
      if (thresholdValue !== part.customThreshold) changes.umbral_particular = thresholdValue;
      if (Object.keys(changes).length === 0) {
        setError('No hay cambios que guardar.');
        return;
      }
      if (observation.trim().length > INVENTORY_OBSERVATION_MAX_LENGTH) {
        setError(`La observación admite como máximo ${INVENTORY_OBSERVATION_MAX_LENGTH} caracteres.`);
        return;
      }
      if (observation.trim()) changes.observacion = observation.trim();
      void run(async () => onSaved(await updatePart(part.id, changes)), 'No fue posible guardar el repuesto.');
      return;
    }

    if (!isUnitCount(initialStock.trim())) {
      setError('El stock inicial debe ser un número entero entre 0 y 1.000.000.');
      return;
    }
    void run(
      async () =>
        onSaved(
          await createPart({
            proveedor_id: Number(providerId),
            nombre: trimmed,
            stock_inicial: Number(initialStock.trim()),
            ...(thresholdValue !== null ? { umbral_particular: thresholdValue } : {}),
          }),
        ),
      'No fue posible registrar el repuesto.',
    );
  };

  const selected = providers?.find((provider) => provider.id === providerId);

  return (
    <Card testID={part ? 'part-edit-form' : 'part-create-form'}>
      <Text accessibilityRole="header" style={styles.title}>
        {part ? 'Editar repuesto' : 'Registrar repuesto'}
      </Text>
      <View style={styles.fields}>
        <Input testID="part-form-name" label="Nombre" value={name} onChangeText={setName} maxLength={PART_NAME_MAX_LENGTH} editable={!busy} />
        <Text style={styles.muted}>
          Proveedor: {selected?.name ?? (providerId === part?.providerId ? part?.providerName : providerId ? `#${providerId}` : 'sin seleccionar')}
        </Text>
        <Button testID="part-form-pick-provider" title="Elegir proveedor" variant="outline" disabled={busy} onPress={pickProvider} />
        {providers?.map((provider) => (
          <Button
            key={provider.id}
            testID={`part-form-provider-${provider.id}`}
            title={provider.name}
            variant={provider.id === providerId ? 'primary' : 'outline'}
            disabled={busy}
            onPress={() => setProviderId(provider.id)}
          />
        ))}
        {part ? null : (
          <Input testID="part-form-stock" label="Stock inicial" value={initialStock} onChangeText={setInitialStock} keyboardType="number-pad" editable={!busy} />
        )}
        <Input
          testID="part-form-threshold"
          label="Umbral particular (vacío = umbral general)"
          value={threshold}
          onChangeText={setThreshold}
          keyboardType="number-pad"
          editable={!busy}
        />
        {part ? (
          <Input testID="part-form-observation" label="Observación (opcional)" value={observation} onChangeText={setObservation} maxLength={INVENTORY_OBSERVATION_MAX_LENGTH} editable={!busy} />
        ) : null}
      </View>
      <Feedback testID="part-form" error={error} />
      <Button testID="part-form-submit" title={part ? 'Guardar cambios' : 'Registrar repuesto'} loading={busy} onPress={submit} />
      <Button title="Cancelar" variant="outline" disabled={busy} onPress={onCancel} />
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Alertas y umbral general                                             */
/* ------------------------------------------------------------------ */

/** GET /inventario/alertas bajo demanda: el backend calcula el umbral efectivo. */
export function StockAlertsSection({
  loadAlerts = () => stockService.getAlerts(),
  onOpenPart,
}: {
  loadAlerts?: typeof stockService.getAlerts;
  onOpenPart?: (partId: string) => void;
}) {
  const [data, setData] = useState<{ generalThreshold: number | null; alerts: StockAlert[] } | null>(null);
  const { busy, error, run } = useGuard();

  return (
    <Card testID="stock-alerts">
      <Text accessibilityRole="header" style={styles.title}>
        Alertas de stock bajo
      </Text>
      <Button
        testID="stock-alerts-load"
        title={data ? 'Actualizar alertas' : 'Ver alertas'}
        variant="outline"
        loading={busy}
        onPress={() => run(async () => setData(await loadAlerts()), 'No fue posible cargar las alertas.')}
      />
      <Feedback testID="stock-alerts" error={error} />
      {data ? (
        <>
          <Text style={styles.muted}>
            Umbral general: {data.generalThreshold ?? 'sin configurar'}
          </Text>
          {data.alerts.length === 0 ? (
            <Text testID="stock-alerts-empty" style={styles.muted}>
              Ningún repuesto está bajo su umbral.
            </Text>
          ) : (
            data.alerts.map((alert) => (
              <View key={alert.partId} testID={`stock-alert-${alert.partId}`} style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.strong}>{alert.name}</Text>
                  <Text style={styles.warning}>
                    Stock {alert.stock} · umbral {alert.effectiveThreshold} · faltan {alert.missing}
                  </Text>
                </View>
                {onOpenPart ? (
                  <Button title="Gestionar" variant="outline" onPress={() => onOpenPart(alert.partId)} style={styles.small} />
                ) : null}
              </View>
            ))
          )}
        </>
      ) : null}
    </Card>
  );
}

/** GET/PUT /inventario/umbral-general (Administrador). */
export function GeneralThresholdEditor({
  service = stockService,
}: {
  service?: Pick<typeof stockService, 'getGeneralThreshold' | 'setGeneralThreshold'>;
}) {
  const [current, setCurrent] = useState<number | null | undefined>(undefined);
  const [value, setValue] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const { busy, error, setError, run } = useGuard();

  const load = () =>
    run(async () => {
      const threshold = await service.getGeneralThreshold();
      setCurrent(threshold);
      setValue(threshold != null ? String(threshold) : '');
    }, 'No fue posible consultar el umbral general.');

  const save = () => {
    if (!isUnitCount(value.trim())) {
      setError('El umbral general debe ser un entero entre 0 y 1.000.000.');
      return;
    }
    void run(async () => {
      await service.setGeneralThreshold(Number(value.trim()));
      setCurrent(Number(value.trim()));
      setNotice('Umbral general actualizado.');
    }, 'No fue posible actualizar el umbral general.');
  };

  return (
    <Card testID="general-threshold">
      <Text accessibilityRole="header" style={styles.title}>
        Umbral general de stock
      </Text>
      {current === undefined ? (
        <Button testID="general-threshold-load" title="Consultar umbral general" variant="outline" loading={busy} onPress={load} />
      ) : (
        <>
          <Text style={styles.muted}>Vigente: {current ?? 'sin configurar'}</Text>
          <Input testID="general-threshold-value" label="Nuevo umbral general" value={value} onChangeText={setValue} keyboardType="number-pad" editable={!busy} />
          <Button testID="general-threshold-save" title="Guardar umbral" loading={busy} onPress={save} />
        </>
      )}
      <Feedback testID="general-threshold" error={error} notice={notice} />
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Detalle de repuesto: stock, movimientos, edición y eliminación       */
/* ------------------------------------------------------------------ */

const MOVEMENT_LABELS: Record<string, string> = {
  ingreso: 'Ingreso',
  ajuste: 'Ajuste',
  compromiso: 'Compromiso',
  consumo: 'Consumo',
  liberacion: 'Liberación',
};

/**
 * Ingreso o ajuste manual (POST /inventario/movimientos, Administrador). La
 * clave de operación se conserva entre reintentos hasta que el backend
 * confirma, para no aplicar dos veces el mismo movimiento.
 */
export function MovementForm({
  partId,
  onSaved,
  register = (input) => stockService.registerMovement(input),
}: {
  partId: string;
  onSaved: (message: string) => void;
  register?: typeof stockService.registerMovement;
}) {
  const [type, setType] = useState<ManualMovementType>('ingreso');
  const [quantity, setQuantity] = useState('');
  const userId = useAuthStore((state) => state.user?.id);
  const scope = `${userId ?? ''}:${partId}`;
  const [restoredScope, setRestoredScope] = useState('');
  const restoring = restoredScope !== scope;
  const [pending, setPending] = useState(false);
  const { busy, error, setError, run } = useGuard();
  useEffect(() => {
    let active = true;
    const restore = async () => {
      try {
        if (!userId) throw new Error('Inicia sesión antes de registrar stock.');
        const attempt = await movementJournal.load(userId, partId);
        if (!active) return;
        if (attempt && attempt.state !== 'confirmed') {
          setType(attempt.type); setQuantity(String(attempt.quantity)); setPending(true);
          setError('Resultado anterior incierto. Reintenta el mismo movimiento; no se creará una clave nueva.');
        } else { setType('ingreso'); setQuantity(''); setPending(false); }
      } catch (caught) { if (active) setError(messageOf(caught, 'No pudimos recuperar el intento guardado.')); }
      finally { if (active) setRestoredScope(scope); }
    };
    void restore();
    return () => { active = false; };
  }, [userId, partId, scope, setError]);

  const submit = () => {
    const text = quantity.trim();
    if (!INTEGER.test(text) || Number(text) === 0 || Math.abs(Number(text)) > 1_000_000 || (type === 'ingreso' && Number(text) < 0)) {
      setError('La cantidad debe ser un número entero distinto de 0.');
      return;
    }
    if (!userId || restoring) { setError('Espera la recuperación del intento e inicia sesión.'); return; }
    const generation = sessionGeneration();
    setPending(true);
    void run(async () => {
      const result = await movementJournal.execute(userId, { partId, type, quantity: Number(text) }, async (attempt) => {
        if (!isCurrentSession(generation)) throw new Error('La sesión cambió.');
        return register(attempt);
      });
      if (!isCurrentSession(generation)) return;
      setPending(false); setQuantity('');
      onSaved(result.repeated ? 'El movimiento ya estaba registrado.' : 'Movimiento registrado.');
    }, 'No fue posible registrar el movimiento.');
  };

  return (
    <View testID="movement-form" style={styles.box}>
      <Text style={styles.strong}>Registrar movimiento de stock</Text>
      <View style={styles.rowWrap}>
        {(['ingreso', 'ajuste'] as const).map((option) => (
          <Button
            key={option}
            testID={`movement-type-${option}`}
            title={MOVEMENT_LABELS[option]}
            variant={type === option ? 'primary' : 'outline'}
            disabled={busy || restoring || pending}
            onPress={() => {
              setType(option);
            }}
            style={styles.small}
          />
        ))}
      </View>
      <Text style={styles.muted}>
        {type === 'ingreso'
          ? 'Unidades recibidas del proveedor.'
          : 'Corrección del stock físico: usa un número negativo para descontar.'}
      </Text>
      <Input
        testID="movement-quantity"
        label="Cantidad"
        value={quantity}
        onChangeText={(value) => {
          setQuantity(value);
        }}
        keyboardType="numbers-and-punctuation"
        editable={!busy && !restoring && !pending}
      />
      <Feedback testID="movement-form" error={error} />
      <Button testID="movement-submit" title={pending ? 'Reintentar movimiento original' : 'Registrar movimiento'} loading={busy} disabled={restoring || !userId} onPress={submit} />
    </View>
  );
}

function MovementsList({ partId, reloadKey }: { partId: string; reloadKey: number }) {
  const [items, setItems] = useState<StockMovement[] | null>(null);
  const [total, setTotal] = useState(0);
  const [nextOffset, setNextOffset] = useState(0);
  const { busy, error, run } = useGuard();
  const [loadedKey, setLoadedKey] = useState(reloadKey);

  // Un movimiento nuevo invalida el historial mostrado.
  if (loadedKey !== reloadKey) {
    setLoadedKey(reloadKey);
    setItems(null);
  }

  const load = (offset: number) =>
    run(async () => {
      const page = await stockService.getMovements({ partId, offset });
      setTotal(page.total);
      setNextOffset(page.nextOffset);
      setItems((current) => {
        const base = offset === 0 || !current ? [] : current;
        const known = new Set(base.map((m) => m.id));
        return [...base, ...page.items.filter((m) => !known.has(m.id))];
      });
    }, 'No fue posible cargar los movimientos.');

  return (
    <View testID="movements" style={styles.box}>
      <Button testID="movements-load" title={items ? 'Actualizar movimientos' : 'Ver historial de movimientos'} variant="outline" loading={busy && !items} onPress={() => load(0)} />
      <Feedback testID="movements" error={error} />
      {items && items.length === 0 ? <Text style={styles.muted}>Sin movimientos registrados.</Text> : null}
      {items?.map((movement) => (
        <View key={movement.id} testID={`movement-${movement.id}`} style={styles.entry}>
          <Text style={styles.strong}>
            {MOVEMENT_LABELS[movement.type] ?? movement.type}: {movement.quantity > 0 ? `+${movement.quantity}` : movement.quantity}
          </Text>
          <Text style={styles.muted}>
            {formatDate(movement.at)}
            {movement.orderId ? ` · Orden ${movement.orderId}` : ''}
          </Text>
        </View>
      ))}
      {items && nextOffset < total ? (
        <Button testID="movements-more" title="Cargar más movimientos" variant="outline" loading={busy} onPress={() => load(nextOffset)} />
      ) : null}
    </View>
  );
}

/** Gestión de un repuesto del inventario (Administrador). */
export function PartDetailScreen({ partId }: { partId?: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [movementsKey, setMovementsKey] = useState(0);
  const { busy, error, run } = useGuard();

  const query = useMemo(
    () =>
      partId
        ? async () => {
            const [part, stock] = await Promise.all([partsService.getPartById(partId), stockService.getStock(partId)]);
            return { part, stock };
          }
        : null,
    [partId],
  );
  const { data, errorMessage, isLoading, refresh } = useDataQuery(query, 'No fue posible cargar el repuesto.');

  const remove = () =>
    run(async () => {
      await partsService.deletePart(partId as string);
      router.replace('/(admin)/repuestos' as never);
    }, 'No fue posible eliminar el repuesto.');

  return (
    <AppScreen eyebrow="Inventario" title={data ? data.part.name : 'Repuesto'} subtitle="Stock, movimientos y datos del repuesto.">
      {!partId ? (
        <EmptyState testID="part-detail-missing" title="Repuesto no encontrado" message="No se indicó el repuesto." />
      ) : isLoading ? (
        <Loading testID="part-detail-loading" message="Cargando repuesto..." />
      ) : errorMessage || !data ? (
        <ErrorMessage testID="part-detail-error" message={errorMessage ?? 'No fue posible cargar el repuesto.'} onRetry={refresh} />
      ) : (
        <>
          <Card testID={`part-detail-${data.part.id}`}>
            <Text style={styles.strong}>Proveedor: {data.part.providerName}</Text>
            <Text style={styles.muted}>
              Stock físico {data.stock.stock} · comprometido {data.stock.committed} · disponible {data.stock.available}
            </Text>
            <Text style={data.stock.belowThreshold ? styles.warning : styles.muted}>
              Umbral efectivo: {data.stock.effectiveThreshold ?? 'sin configurar'}
              {data.part.customThreshold == null ? ' (general)' : ' (particular)'}
              {data.stock.belowThreshold ? ' · bajo el umbral' : ''}
            </Text>
            {data.stock.commitments.map((c) => (
              <Text key={c.orderId} style={styles.muted}>
                Orden {c.orderId}: {c.committed} comprometidas
              </Text>
            ))}
          </Card>

          {notice ? <Text testID="part-detail-notice" style={styles.ok}>{notice}</Text> : null}

          {editing ? (
            <PartForm
              part={data.part}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                setNotice('Repuesto actualizado.');
                void refresh();
              }}
            />
          ) : (
            <Button testID="part-edit-start" title="Editar repuesto" variant="outline" onPress={() => setEditing(true)} />
          )}

          <MovementForm
            partId={data.part.id}
            onSaved={(message) => {
              setNotice(message);
              setMovementsKey((key) => key + 1);
              void refresh();
            }}
          />
          <MovementsList partId={data.part.id} reloadKey={movementsKey} />

          {confirmDelete ? (
            <View style={styles.box}>
              <Text style={styles.strong}>
                ¿Eliminar «{data.part.name}»? El backend solo lo permite si el repuesto nunca se usó.
              </Text>
              <Button testID="part-delete-confirm" title="Eliminar repuesto" variant="danger" loading={busy} onPress={remove} />
              <Button title="Cancelar" variant="outline" disabled={busy} onPress={() => setConfirmDelete(false)} />
            </View>
          ) : (
            <Button testID="part-delete-start" title="Eliminar repuesto" variant="danger" onPress={() => setConfirmDelete(true)} />
          )}
          <Feedback testID="part-detail" error={error} />
        </>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  fields: { marginTop: spacing.md, gap: spacing.sm },
  muted: { marginTop: spacing.xs, color: colors.textSecondary, fontSize: 13 },
  strong: { color: colors.text, fontSize: 14, fontWeight: '700' },
  warning: { marginTop: spacing.xs, color: colors.warning, fontSize: 13, fontWeight: '700' },
  ok: { marginTop: spacing.sm, color: colors.success, fontSize: 13, fontWeight: '700' },
  error: { marginTop: spacing.sm, color: colors.danger, fontSize: 13, fontWeight: '700' },
  box: { marginTop: spacing.md, gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flex: 1 },
  small: { minHeight: 40, paddingHorizontal: spacing.md },
  entry: { paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
});

/* ------------------------------------------------------------------ */
/* Proveedores (solo Administrador)                                     */
/* ------------------------------------------------------------------ */

export const PROVIDER_NAME_MAX_LENGTH = 120;
export const PROVIDER_CONTACT_MAX_LENGTH = 200;
type DistributorType = 'oficial' | 'generico';

/**
 * POST /proveedores (nombre 1-120, contacto 1-200, tipo opcional) y
 * PATCH /proveedores/{id} con los campos modificados.
 */
export function ProviderForm({
  provider,
  onSaved,
  onCancel,
  createProvider = (data) => providersService.createProvider(data),
  updateProvider = (id, data) => providersService.updateProvider(id, data),
}: {
  provider?: { id: string; name: string; contact: string };
  onSaved: (provider: Provider) => void;
  onCancel: () => void;
  createProvider?: typeof providersService.createProvider;
  updateProvider?: typeof providersService.updateProvider;
}) {
  const [name, setName] = useState(provider?.name ?? '');
  const [contact, setContact] = useState(provider?.contact ?? '');
  const [type, setType] = useState<DistributorType | null>(null);
  const { busy, error, setError, run } = useGuard();

  const submit = () => {
    const n = name.trim();
    const c = contact.trim();
    if (!n || n.length > PROVIDER_NAME_MAX_LENGTH) {
      setError(`El nombre debe tener entre 1 y ${PROVIDER_NAME_MAX_LENGTH} caracteres.`);
      return;
    }
    if (!c || c.length > PROVIDER_CONTACT_MAX_LENGTH) {
      setError(`El contacto debe tener entre 1 y ${PROVIDER_CONTACT_MAX_LENGTH} caracteres.`);
      return;
    }
    if (provider) {
      const changes: Parameters<typeof updateProvider>[1] = {};
      if (n !== provider.name) changes.nombre = n;
      if (c !== provider.contact) changes.contacto = c;
      if (type) changes.tipo_distribuidor = type;
      if (Object.keys(changes).length === 0) {
        setError('No hay cambios que guardar.');
        return;
      }
      void run(async () => onSaved(await updateProvider(provider.id, changes)), 'No fue posible guardar el proveedor.');
      return;
    }
    void run(
      async () => onSaved(await createProvider({ nombre: n, contacto: c, ...(type ? { tipo_distribuidor: type } : {}) })),
      'No fue posible registrar el proveedor.',
    );
  };

  return (
    <Card testID={provider ? 'provider-edit-form' : 'provider-create-form'}>
      <Text accessibilityRole="header" style={styles.title}>
        {provider ? 'Editar proveedor' : 'Registrar proveedor'}
      </Text>
      <View style={styles.fields}>
        <Input testID="provider-form-name" label="Nombre" value={name} onChangeText={setName} maxLength={PROVIDER_NAME_MAX_LENGTH} editable={!busy} />
        <Input testID="provider-form-contact" label="Contacto" value={contact} onChangeText={setContact} maxLength={PROVIDER_CONTACT_MAX_LENGTH} editable={!busy} />
        <Text style={styles.muted}>Tipo de distribuidor{provider ? ' (vacío = sin cambios)' : ' (opcional)'}</Text>
        <View style={styles.rowWrap}>
          {(['oficial', 'generico'] as const).map((option) => (
            <Button
              key={option}
              testID={`provider-form-type-${option}`}
              title={option === 'oficial' ? 'Oficial' : 'Genérico'}
              variant={type === option ? 'primary' : 'outline'}
              disabled={busy}
              onPress={() => setType(type === option ? null : option)}
              style={styles.small}
            />
          ))}
        </View>
      </View>
      <Feedback testID="provider-form" error={error} />
      <Button testID="provider-form-submit" title={provider ? 'Guardar cambios' : 'Registrar proveedor'} loading={busy} onPress={submit} />
      <Button title="Cancelar" variant="outline" disabled={busy} onPress={onCancel} />
    </Card>
  );
}

/** Edición y eliminación de un proveedor (el backend solo elimina sin repuestos). */
export function ProviderActions({
  provider,
  onChanged,
  onDeleted,
  deleteProvider = (id) => providersService.deleteProvider(id),
}: {
  provider: { id: string; name: string; contact: string; partsCount: number };
  onChanged: () => void;
  onDeleted: () => void;
  deleteProvider?: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useGuard();

  return (
    <View testID="provider-actions" style={styles.fields}>
      {editing ? (
        <ProviderForm provider={provider} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); onChanged(); }} />
      ) : (
        <Button testID="provider-edit-start" title="Editar proveedor" variant="outline" onPress={() => setEditing(true)} />
      )}
      {confirmDelete ? (
        <View style={styles.box}>
          <Text style={styles.strong}>
            ¿Eliminar «{provider.name}»?{provider.partsCount > 0 ? ' Tiene repuestos asociados: el backend lo rechazará.' : ''}
          </Text>
          <Button testID="provider-delete-confirm" title="Eliminar proveedor" variant="danger" loading={busy} onPress={() => run(async () => { await deleteProvider(provider.id); onDeleted(); }, 'No fue posible eliminar el proveedor.')} />
          <Button title="Cancelar" variant="outline" disabled={busy} onPress={() => setConfirmDelete(false)} />
        </View>
      ) : (
        <Button testID="provider-delete-start" title="Eliminar proveedor" variant="danger" onPress={() => setConfirmDelete(true)} />
      )}
      <Feedback testID="provider-actions" error={error} />
    </View>
  );
}
