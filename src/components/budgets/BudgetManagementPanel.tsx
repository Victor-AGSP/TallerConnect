import { useEffect, useMemo, useRef, useState } from 'react';

import { StyleSheet, Text, View } from 'react-native';

import { Button, Input } from '@/components/common';
import { colors, radius, spacing } from '@/constants/theme';
import type { BudgetItemInputDto } from '@/dto/budget.dto';
import type { Budget, BudgetVersion } from '@/models/budget.model';
import type { AvailabilityResult, PartAvailability, RequiredPart } from '@/models/inventory.model';
import type { Part } from '@/models/part.model';

import {
  BUDGET_MAX_ITEMS,
  type DraftErrors,
  type DraftItem,
  draftSignature,
  draftSubtotal,
  draftTotal,
  nextDraftKey,
  toDraftItems,
  validateDraft,
} from './budget-draft';

/**
 * Operaciones de gestión del presupuesto (MS3). Mecánico y Administrador
 * crean el presupuesto, editan los ítems del borrador y crean versiones;
 * solo el Administrador envía la versión al cliente (`sendVersion`).
 */
export interface BudgetEditActions {
  searchParts: (query: string) => Promise<Part[]>;
  checkAvailability: (items: RequiredPart[], orderId: string) => Promise<AvailabilityResult>;
  createBudget: (orderId: string, items: BudgetItemInputDto[]) => Promise<unknown>;
  replaceItems: (
    budgetId: string,
    versionNumber: number,
    items: BudgetItemInputDto[],
  ) => Promise<unknown>;
  createVersion: (budgetId: string, expectedVersion?: number) => Promise<unknown>;
  sendVersion?: (budgetId: string, versionNumber: number) => Promise<unknown>;
  /** Reintenta aplicar en la orden un envío ya guardado (503 de coordinación). */
  retrySendApplication?: (budgetId: string) => Promise<void>;
  getSendStatus?: (budgetId: string, orderId: string, signal?: AbortSignal) => Promise<'pending' | 'applied' | 'not_sent'>;
}

interface BudgetManagementPanelProps {
  orderId: string;
  budget: Budget | null;
  version: BudgetVersion | undefined;
  actions: BudgetEditActions;
  /** Se invoca tras una operación persistida para recargar el presupuesto. */
  onChanged: (message: string) => void;
}

const formatAmount = (value: number) =>
  `$${value.toLocaleString('es-CL', { maximumFractionDigits: 2 })}`;

const errorText = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

type Busy = null | 'save' | 'version' | 'send' | 'search' | 'stock';

export function BudgetManagementPanel(props: BudgetManagementPanelProps) {
  // La edición y la recuperación pertenecen a una sola orden/presupuesto.
  return <BudgetManagementContent key={`${props.orderId}:${props.budget?.id ?? ''}`} {...props} />;
}

function BudgetManagementContent({
  orderId,
  budget,
  version,
  actions,
  onChanged,
}: BudgetManagementPanelProps) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [sendPending, setSendPending] = useState<string | null>(null);
  // Bloqueo síncrono: dos pulsaciones antes del siguiente render no deben
  // generar dos escrituras (presupuestos o versiones duplicadas).
  const inFlight = useRef(false);
  const firstSent = budget?.versions.some((v) => v.number === 1 && v.sentAt !== null);
  const getSendStatus = actions.getSendStatus;
  useEffect(() => {
    const controller = new AbortController();
    if (budget && firstSent && getSendStatus) {
      void getSendStatus(budget.id, orderId, controller.signal).then((status) => {
        if (!controller.signal.aborted) {
          setSendPending(status === 'pending' ? 'El envío está registrado. Falta aplicar el estado de la orden.' : null);
          setError(null);
        }
      }).catch(() => { if (!controller.signal.aborted) setError('No pudimos confirmar la aplicación del envío. Actualiza para consultar su estado.'); });
    }
    return () => { controller.abort(); };
  }, [budget, firstSent, getSendStatus, orderId]);

  const run = async (kind: Busy, operation: () => Promise<void>, fallback: string) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    setError(null);
    try {
      await operation();
    } catch (caught: unknown) {
      setError(errorText(caught, fallback));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const isDraft = version?.status === 'borrador';

  if (!budget || !version) {
    return editing ? (
      <BudgetItemsEditor
        testID="budget-create-editor"
        title="Nuevo presupuesto"
        orderId={orderId}
        initialItems={[]}
        actions={actions}
        saveLabel="Crear presupuesto"
        onCancel={() => setEditing(false)}
        onSave={async (items) => {
          await actions.createBudget(orderId, items);
          setEditing(false);
          onChanged('Presupuesto creado como borrador.');
        }}
      />
    ) : (
      <View style={styles.panel}>
        <Button
          testID="budget-create"
          title="Crear presupuesto"
          onPress={() => setEditing(true)}
        />
      </View>
    );
  }

  if (isDraft && editing) {
    return (
      <BudgetItemsEditor
        testID="budget-items-editor"
        title={`Ítems de la versión ${version.number} (borrador)`}
        orderId={orderId}
        initialItems={toDraftItems(version.items)}
        actions={actions}
        saveLabel="Guardar ítems"
        onCancel={() => setEditing(false)}
        onSave={async (items) => {
          await actions.replaceItems(budget.id, version.number, items);
          setEditing(false);
          onChanged('Ítems del presupuesto guardados.');
        }}
      />
    );
  }

  const canSend = Boolean(actions.sendVersion) && isDraft && version.items.length > 0;

  return (
    <View testID="budget-management" style={styles.panel}>
      <Text style={styles.label}>GESTIÓN DEL PRESUPUESTO</Text>

      {isDraft ? (
        <Button
          testID="budget-edit-items"
          title="Editar ítems y repuestos"
          variant="outline"
          disabled={busy !== null}
          onPress={() => {
            setConfirmSend(false);
            setEditing(true);
          }}
        />
      ) : (
        <>
          <Text style={styles.muted}>
            {version.status === 'aprobada'
              ? 'La versión aprobada queda vigente hasta que el cliente apruebe la modificación.'
              : 'Las versiones enviadas no se modifican: se crea una nueva versión con sus ítems.'}
          </Text>
          <Button
            testID="budget-new-version"
            title={version.status === 'aprobada' ? 'Proponer modificación' : 'Crear nueva versión'}
            variant="outline"
            loading={busy === 'version'}
            disabled={busy !== null}
            onPress={() =>
              run(
                'version',
                async () => {
                  await actions.createVersion(budget.id, version.number);
                  onChanged('Borrador disponible. Comprueba su contenido antes de editar; la identidad global del intento depende de MS3.');
                },
                'No fue posible crear una nueva versión del presupuesto.',
              )
            }
          />
        </>
      )}

      {canSend && actions.sendVersion ? (
        confirmSend ? (
          <View style={styles.confirm}>
            <Text style={styles.strong}>
              ¿Enviar la versión {version.number} al cliente? Una vez enviada no se puede editar.
            </Text>
            <Button
              testID="budget-send-confirm"
              title="Confirmar envío"
              loading={busy === 'send'}
              disabled={busy !== null && busy !== 'send'}
              onPress={() =>
                run(
                  'send',
                  async () => {
                    try {
                      await actions.sendVersion?.(budget.id, version.number);
                    } catch (caught: unknown) {
                      if (caught instanceof Error && caught.name === 'SendApplicationPendingError') {
                        setConfirmSend(false);
                        setSendPending(caught.message);
                        return;
                      }
                      throw caught;
                    }
                    setConfirmSend(false);
                    onChanged('Presupuesto enviado al cliente.');
                  },
                  'No fue posible enviar el presupuesto.',
                )
              }
            />
            <Button
              title="Cancelar envío"
              variant="outline"
              disabled={busy === 'send'}
              onPress={() => setConfirmSend(false)}
            />
          </View>
        ) : (
          <Button
            testID="budget-send"
            title="Enviar al cliente"
            disabled={busy !== null}
            onPress={() => setConfirmSend(true)}
          />
        )
      ) : null}

      {sendPending && actions.retrySendApplication ? (
        <View testID="budget-send-pending" style={styles.confirm}>
          <Text style={styles.strong}>{sendPending}</Text>
          <Button
            testID="budget-send-retry"
            title="Reintentar aplicación"
            variant="outline"
            loading={busy === 'send'}
            onPress={() =>
              run(
                'send',
                async () => {
                  try {
                    await actions.retrySendApplication?.(budget.id);
                  } catch (caught: unknown) {
                    if (caught instanceof Error && caught.name === 'SendApplicationPendingError') {
                      setSendPending(caught.message);
                      return;
                    }
                    throw caught;
                  }
                  setSendPending(null);
                  onChanged('Envío aplicado: la orden espera la aprobación del cliente.');
                },
                'No fue posible aplicar el envío en la orden.',
              )
            }
          />
        </View>
      ) : null}

      {error ? (
        <Text testID="budget-management-error" accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

interface BudgetItemsEditorProps {
  testID: string;
  title: string;
  orderId: string;
  initialItems: DraftItem[];
  actions: BudgetEditActions;
  saveLabel: string;
  onSave: (items: BudgetItemInputDto[]) => Promise<void>;
  onCancel: () => void;
}

function BudgetItemsEditor({
  testID,
  title,
  orderId,
  initialItems,
  actions,
  saveLabel,
  onSave,
  onCancel,
}: BudgetItemsEditorProps) {
  const [items, setItems] = useState<DraftItem[]>(initialItems);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Part[] | null>(null);
  const [labour, setLabour] = useState('');
  const [availability, setAvailability] = useState<Record<string, PartAvailability>>({});
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const inFlight = useRef(false);
  const savedSignature = useMemo(() => draftSignature(initialItems), [initialItems]);

  const dirty = draftSignature(items) !== savedSignature;
  const total = draftTotal(items);
  const full = items.length >= BUDGET_MAX_ITEMS;

  const guard = async (kind: Busy, operation: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    try {
      await operation();
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const updateItem = (key: string, patch: Partial<DraftItem>) => {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
    if (patch.quantity !== undefined) {
      setAvailability({});
    }
  };

  const removeItem = (key: string) => {
    setItems((current) => current.filter((item) => item.key !== key));
    setAvailability({});
  };

  const search = () =>
    guard('search', async () => {
      setMessage(null);
      try {
        setResults(await actions.searchParts(query.trim()));
      } catch (caught: unknown) {
        setResults(null);
        setMessage(errorText(caught, 'No fue posible buscar repuestos.'));
      }
    });

  const addPart = (part: Part) => {
    if (items.some((item) => item.partId === part.id)) {
      setMessage(`«${part.name}» ya está en el presupuesto: ajusta su cantidad.`);
      return;
    }
    if (full) {
      setMessage(`El presupuesto admite como máximo ${BUDGET_MAX_ITEMS} ítems.`);
      return;
    }
    setMessage(null);
    setItems((current) => [
      ...current,
      {
        key: nextDraftKey(),
        type: 'repuesto',
        description: part.name,
        partId: part.id,
        providerName: part.providerName || null,
        quantity: '1',
        unitPrice: '',
      },
    ]);
  };

  const addLabour = () => {
    const description = labour.trim();
    if (!description) {
      setMessage('Describe el trabajo de mano de obra.');
      return;
    }
    if (full) {
      setMessage(`El presupuesto admite como máximo ${BUDGET_MAX_ITEMS} ítems.`);
      return;
    }
    setMessage(null);
    setLabour('');
    setItems((current) => [
      ...current,
      {
        key: nextDraftKey(),
        type: 'mano_de_obra',
        description,
        partId: null,
        providerName: null,
        quantity: '1',
        unitPrice: '',
      },
    ]);
  };

  const linkedParts = items.filter((item) => item.partId);

  const checkStock = () =>
    guard('stock', async () => {
      setMessage(null);
      const required: RequiredPart[] = [];
      for (const item of linkedParts) {
        const quantity = Number(item.quantity.replace(',', '.'));
        if (!Number.isInteger(quantity) || quantity < 1) {
          setMessage('Indica cantidades enteras positivas para verificar el stock.');
          return;
        }
        required.push({ partId: item.partId as string, quantity });
      }
      try {
        const result = await actions.checkAvailability(required, orderId);
        setAvailability(Object.fromEntries(result.parts.map((part) => [part.partId, part])));
        setMessage(
          result.allAvailable
            ? 'Hay stock suficiente para todos los repuestos.'
            : 'Algunos repuestos no tienen stock suficiente: la orden podría quedar esperando repuestos.',
        );
      } catch (caught: unknown) {
        setMessage(errorText(caught, 'No fue posible verificar el stock de los repuestos.'));
      }
    });

  const save = () =>
    guard('save', async () => {
      const result = validateDraft(items);
      if (!result.ok) {
        setErrors(result.errors);
        setMessage(result.message);
        return;
      }
      setErrors({});
      setMessage(null);
      try {
        await onSave(result.payload);
      } catch (caught: unknown) {
        setMessage(errorText(caught, 'No fue posible guardar el presupuesto.'));
      }
    });

  const cancel = () => {
    if (dirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onCancel();
  };

  const working = busy !== null;

  return (
    <View testID={testID} style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>

      {items.length === 0 ? (
        <Text style={styles.muted}>Todavía no hay ítems. Agrega repuestos o mano de obra.</Text>
      ) : (
        items.map((item) => {
          const subtotal = draftSubtotal(item);
          const stock = item.partId ? availability[item.partId] : undefined;
          return (
            <View key={item.key} testID={`budget-draft-${item.key}`} style={styles.item}>
              <Text style={styles.strong}>{item.description}</Text>
              <Text style={styles.muted}>
                {item.type === 'repuesto' ? 'Repuesto' : 'Mano de obra'}
                {item.providerName ? ` · ${item.providerName}` : ''}
              </Text>
              <View style={styles.row}>
                <Input
                  testID={`budget-draft-quantity-${item.key}`}
                  label="Cantidad"
                  value={item.quantity}
                  onChangeText={(quantity) => updateItem(item.key, { quantity })}
                  keyboardType="decimal-pad"
                  editable={!working}
                  containerStyle={styles.field}
                />
                <Input
                  testID={`budget-draft-price-${item.key}`}
                  label="Precio unitario"
                  value={item.unitPrice}
                  placeholder="0"
                  onChangeText={(unitPrice) => updateItem(item.key, { unitPrice })}
                  keyboardType="decimal-pad"
                  editable={!working}
                  containerStyle={styles.field}
                />
              </View>
              <Text style={styles.strong}>
                Subtotal: {subtotal === null ? '—' : formatAmount(subtotal)}
              </Text>
              {stock ? (
                <Text
                  testID={`budget-draft-stock-${item.key}`}
                  style={stock.enough ? styles.ok : styles.warning}
                >
                  {stock.enough
                    ? `Stock suficiente (${stock.available} disponibles)`
                    : `Faltan ${stock.missing} (disponibles: ${stock.available})`}
                </Text>
              ) : null}
              {errors[item.key] ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {errors[item.key]}
                </Text>
              ) : null}
              <Button
                testID={`budget-draft-remove-${item.key}`}
                title="Quitar"
                variant="outline"
                disabled={working}
                accessibilityLabel={`Quitar ${item.description}`}
                onPress={() => removeItem(item.key)}
                style={styles.small}
              />
            </View>
          );
        })
      )}

      <Text testID="budget-draft-total" style={styles.total}>
        Total estimado: {formatAmount(total)}
      </Text>

      <View style={styles.section}>
        <Text style={styles.label}>AGREGAR REPUESTO</Text>
        <Input
          testID="budget-part-query"
          label="Buscar en el inventario"
          value={query}
          placeholder="Nombre del repuesto"
          onChangeText={setQuery}
          onSubmitEditing={search}
          maxLength={120}
          editable={!working}
        />
        <Button
          testID="budget-part-search"
          title="Buscar repuestos"
          variant="outline"
          loading={busy === 'search'}
          disabled={working}
          onPress={search}
        />
        {results ? (
          results.length === 0 ? (
            <Text style={styles.muted}>No se encontraron repuestos.</Text>
          ) : (
            results.slice(0, 20).map((part) => (
              <View key={part.id} testID={`budget-part-result-${part.id}`} style={styles.result}>
                <View style={styles.resultText}>
                  <Text style={styles.strong}>{part.name}</Text>
                  <Text style={part.stock > 0 ? styles.muted : styles.warning}>
                    {part.providerName ? `${part.providerName} · ` : ''}
                    {part.stock > 0 ? `Stock: ${part.stock}` : 'Sin stock'}
                  </Text>
                </View>
                <Button
                  testID={`budget-part-add-${part.id}`}
                  title="Agregar"
                  disabled={working}
                  accessibilityLabel={`Agregar ${part.name}`}
                  onPress={() => addPart(part)}
                  style={styles.small}
                />
              </View>
            ))
          )
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>AGREGAR MANO DE OBRA</Text>
        <Input
          testID="budget-labour-description"
          label="Descripción del trabajo"
          value={labour}
          onChangeText={setLabour}
          maxLength={200}
          editable={!working}
        />
        <Button
          testID="budget-labour-add"
          title="Agregar mano de obra"
          variant="outline"
          disabled={working}
          onPress={addLabour}
        />
      </View>

      {message ? (
        <Text testID="budget-editor-message" accessibilityLiveRegion="polite" style={styles.message}>
          {message}
        </Text>
      ) : null}

      {linkedParts.length > 0 ? (
        <Button
          testID="budget-check-stock"
          title="Verificar stock"
          variant="outline"
          loading={busy === 'stock'}
          disabled={working}
          onPress={checkStock}
        />
      ) : null}

      <Button
        testID="budget-save"
        title={saveLabel}
        loading={busy === 'save'}
        disabled={working || (!dirty && initialItems.length > 0)}
        onPress={save}
      />

      {confirmDiscard ? (
        <Text style={styles.warning}>Hay cambios sin guardar. Pulsa otra vez para descartarlos.</Text>
      ) : null}
      <Button
        testID="budget-cancel"
        title={confirmDiscard ? 'Descartar cambios' : 'Cancelar'}
        variant={confirmDiscard ? 'danger' : 'outline'}
        disabled={working}
        onPress={cancel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },

  section: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },

  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },

  label: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },

  muted: {
    color: colors.textSecondary,
    fontSize: 13,
  },

  strong: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },

  total: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: 18,
    fontWeight: '900',
  },

  item: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },

  field: {
    flexGrow: 1,
    flexBasis: 120,
  },

  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },

  resultText: {
    flex: 1,
  },

  small: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
  },

  confirm: {
    gap: spacing.sm,
  },

  message: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },

  ok: {
    color: colors.success,
    fontSize: 13,
    fontWeight: '700',
  },

  warning: {
    color: colors.warning,
    fontSize: 13,
    fontWeight: '700',
  },

  error: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '700',
  },
});
