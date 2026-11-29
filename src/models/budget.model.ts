import type {
  BUDGET_DECISION_VALUES,
  BUDGET_ITEM_TYPES,
  BUDGET_ORDER_EFFECTS,
  BUDGET_VERSION_STATUSES,
} from '@/constants/budget';

export type BudgetVersionStatus = (typeof BUDGET_VERSION_STATUSES)[number];

export type BudgetDecisionValue = (typeof BUDGET_DECISION_VALUES)[number];

export type BudgetOrderEffect = (typeof BUDGET_ORDER_EFFECTS)[number];

export type BudgetItemType = (typeof BUDGET_ITEM_TYPES)[number];

/**
 * Ítem de una versión del presupuesto. Los importes se conservan como el
 * texto decimal que entrega el MS3 para no perder precisión.
 */
export interface BudgetItem {
  id: string;
  type: BudgetItemType;
  description: string;
  quantity: string;
  unitPrice: string;
  subtotal: string;
  partId: string | null;
  partName: string | null;
  supplierName: string | null;
  /** Alias opcional usado por integraciones de MS3. */
  providerName?: string | null;
}

/** Decisión del cliente sobre una versión enviada. */
export interface BudgetDecision {
  id: string;
  decision: BudgetDecisionValue;
  clientUserId: string;
  decidedAt: string;
  reason: string | null;
}

export interface BudgetVersion {
  number: number;
  status: BudgetVersionStatus;
  isModification: boolean;
  createdById?: string;
  lockedAt?: string | null;
  createdAt: string;
  sentAt: string | null;
  total: string;
  items: BudgetItem[];
  decision: BudgetDecision | null;
}

/**
 * Presupuesto de una orden de trabajo con sus versiones. El cliente solo
 * recibe las versiones enviadas.
 */
export interface Budget {
  id: string;
  orderId: string;
  createdAt: string;
  latestVersion: number;
  latestStatus: BudgetVersionStatus;
  latestTotal: string;

  /** Versión aprobada vigente; `null` si nunca se aprobó una. */
  currentVersion: number | null;

  versions: BudgetVersion[];
}

export interface MissingPart {
  partId: string;
  name: string;
  required: string;
  available: number;
}

/** Resultado de una decisión del cliente. */
export interface BudgetDecisionResult {
  budget: Budget;

  /** Efecto en la orden; `null` si la decisión no cambia su estado. */
  orderEffect: BudgetOrderEffect | null;

  missingParts: MissingPart[];
  decisionId: string | null;
}

/** Datos que el cliente envía al decidir. */
export interface BudgetDecisionInput {
  decision: BudgetDecisionValue;
  reason?: string;

  /** Obligatorio al rechazar antes de la primera aprobación (cancela el servicio). */
  confirmCancellation?: boolean;
}

/** Resumen paginado compatible con Develop. */
export interface BudgetSummary {
  id: string;
  orderId: string;
  createdAt: string;
  versionCount: number;
  latestVersion: number;
  latestVersionStatus: BudgetVersionStatus;
  latestVersionTotal: number;
  currentVersion: number | null;
}
