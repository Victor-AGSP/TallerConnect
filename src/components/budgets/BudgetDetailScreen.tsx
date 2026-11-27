
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ENV } from '@/config/env';
import { OrderBudgetView } from '@/components/orders/OrderBudgetView';
import { budgetsService } from '@/services/budgets.service';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppScreen } from '@/components/layout/AppScreen';
import { Button, Card, EmptyState } from '@/components/common';
import { colors, radius, spacing } from '@/constants/theme';
import {
  calculateBudgetTotal,
  getBudgetById,
} from '@/services';

const formatCLP = (amount: number) =>
  amount.toLocaleString('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  });

const loadRealBudget = (orderId: string) => budgetsService.getBudgetForOrder(orderId);

export function BudgetDetailScreen() {
  return ENV.USE_DEMO_DATA ? <DemoBudgetDetailScreen /> : <RealBudgetDetailScreen />;
}

function RealBudgetDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  return (
    <OrderBudgetView
      eyebrow="Portal del cliente"
      orderId={Array.isArray(id) ? id[0] : id}
      loadBudget={loadRealBudget}
    />
  );
}

function DemoBudgetDetailScreen() {
  const router = useRouter();

  const budget = getBudgetById('OT-00124');
  if (!budget) {
    return (
      <AppScreen
        eyebrow="Demostración"
        title="Detalle del presupuesto"
        subtitle="Consulta de presupuesto de demostración."
      >
        <EmptyState
          testID="demo-budget-empty"
          title="Sin presupuesto"
          message="La orden todavía no tiene un presupuesto disponible."
          actionLabel="Volver al inicio"
          onAction={() => router.replace('/(cliente)/cliente')}
        />
      </AppScreen>
    );
  }
  const budgetItems = budget?.items ?? [];
  const total = budget ? calculateBudgetTotal(budget) : 0;

  return (
    <AppScreen
      eyebrow="Portal del cliente"
      title="Detalle del presupuesto"
      subtitle="Revisa los trabajos y repuestos considerados para tu vehículo."
    >
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={styles.label}>ORDEN DE TRABAJO</Text>
            <Text style={styles.orderNumber}>
              {budget?.orderNumber ?? 'Sin orden'}
            </Text>
          </View>

          <View style={styles.status}>
            <Text style={styles.statusText}>
              {budget?.status ?? 'Sin estado'}
            </Text>
          </View>
        </View>

        <View style={styles.separator} />

        <InfoRow
          label="Fecha"
          value={budget?.date ?? 'No disponible'}
        />
        <InfoRow
          label="Versión"
          value={String(budget?.version ?? '—')}
        />
        <InfoRow
          label="Vehículo"
          value={budget?.vehiclePlate ?? 'No disponible'}
        />
      </Card>

      <Text style={styles.sectionTitle}>Detalle de los trabajos</Text>

      {budgetItems.length > 0 ? (
        budgetItems.map((item) => (
          <Card key={item.id} style={styles.itemCard}>
            <Text style={styles.itemName}>{item.name}</Text>

            <View style={styles.itemRow}>
              <Text style={styles.muted}>
                {item.quantity} × {formatCLP(item.price)}
              </Text>
              <Text style={styles.itemTotal}>
                {formatCLP(item.quantity * item.price)}
              </Text>
            </View>
          </Card>
        ))
      ) : (
        <Card style={styles.itemCard}>
          <Text style={styles.muted}>
            No hay trabajos disponibles para este presupuesto.
          </Text>
        </Card>
      )}

      <Card style={styles.totalCard}>
        <Text style={styles.label}>TOTAL DEL PRESUPUESTO</Text>
        <Text style={styles.total}>{formatCLP(total)}</Text>
        <Text style={styles.note}>
          Información de demostración obtenida desde BudgetService.
          Los datos todavía no se guardan ni se consultan en el backend.
        </Text>
      </Card>

      <Button
        title="Volver al inicio"
        variant="outline"
        onPress={() => router.replace('/(cliente)/cliente')}
        style={styles.backButton}
      />
    </AppScreen>
  );
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  orderNumber: {
    marginTop: spacing.xs,
    color: colors.primary,
    fontSize: 22,
    fontWeight: '900',
  },
  status: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  statusText: {
    color: colors.success,
    fontSize: 12,
    fontWeight: '800',
  },
  separator: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  infoValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'right',
  },
  sectionTitle: {
    color: colors.primary,
    fontSize: 18,
    fontWeight: '900',
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  itemCard: {
    marginBottom: spacing.md,
  },
  itemName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  muted: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  itemTotal: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  totalCard: {
    backgroundColor: colors.primarySoft,
    marginTop: spacing.xs,
  },
  total: {
    color: colors.primary,
    fontSize: 30,
    fontWeight: '900',
    marginTop: spacing.sm,
  },
  note: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.md,
  },
  backButton: {
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
});
