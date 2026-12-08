import type { PeriodSlaView } from './period-sla';
import type { DayAccountedV2View } from './reports';
import type { PlantTotalV2View } from './loss-statement';
/**
 * PLA analytics read models (plan 3.6; backend `src/v2/pla-reports/`). Hand-written: the OpenAPI snapshot
 * describes the queries, not the response bodies. Every number is a decimal string or a server count.
 */
import type { GridWorkflowState, ResidualState, WaterfallView } from './period-overview';

export type LossTreeGroupBy = 'reason' | 'impact' | 'oee' | 'kind' | 'unit' | 'qualityClass';
export type LossTreeMetric = 'qty' | 'margin' | 'standard_cost' | 'operational_cost' | 'economic_impact';
/** What the selector asks for: a metric, or `value` = the valuation policy's default view (SME V8). */
export type LossTreeMetricParam = LossTreeMetric | 'value';
export type LossTreeStatus = 'valued' | 'unvalued' | 'mixed' | 'quantity';

export interface LossTreeGroupView {
  key: string | null;
  label: string | null;
  /** unit of measure (qty) or currency (value metrics) */
  unit: string | null;
  /** null when nothing is valued — never 0 */
  amount: string | null;
  share: string | null;
  cumulativeShare: string | null;
  lines: number;
  /** lines that explain an event; 0 = manual or lot-disposition lines only, so there is no event to open (absent from older servers) */
  eventLines?: number;
  status: LossTreeStatus;
  /** frozen false since USD only (D-P2-2; dropped in Phase 8); never rendered */
  fxProvisional: boolean;
  reasons: string[];
}

export interface LossTreeTotalView {
  unit: string | null;
  amount: string | null;
  lines: number;
  groups: number;
  status: LossTreeStatus;
  fxProvisional: boolean;
  reasons: string[];
}

export interface LossTreeView {
  groupBy: LossTreeGroupBy;
  /** the metric shown (`value` resolved by the server to the policy's default view) */
  metric: LossTreeMetric;
  /** valuation view of a value metric; null for quantities */
  view: string | null;
  /** true when `metric=value` asked for the policy's default view */
  defaultView: boolean;
  /** SME V8 / R12: approved only when every shown period is approved */
  valuationStatus: 'approved' | 'provisional';
  approvedPeriods: number;
  periods: number;
  /** P5 review I2: `lines` with a product filter — `periods` / `approvedPeriods` count every period of the window (absent from older servers) */
  productFilterBasis?: 'lines' | null;
  ledger: 'plan' | 'capacity';
  basis: string;
  groups: LossTreeGroupView[];
  totals: LossTreeTotalView[];
  truncated: number;
  calculationRunIds: string[];
  /** F01 (5.7a): the units the tree sums (absent from older servers) */
  plantTotal?: PlantTotalV2View;
}

export type TrendGroup = 'shift' | 'day' | 'week' | 'month';

export interface ReconciliationTrendBucketView {
  /** site-local bucket, or 'total' for a window-total row */
  key: string;
  uom: string | null;
  unaccounted: string | null;
  overAccounted: string | null;
  overproduction: string | null;
  plan: string | null;
  /** Σ actual output of the computable slices */
  actual: string | null;
  shortfall: string | null;
  /** SME R7: positive residual, tolerance adjustments and classified Unaccounted lines */
  unexplained: string | null;
  /** shortfall − unexplained, floored at 0 */
  explained: string | null;
  unexplainedOfPlan: string | null;
  /** null when nothing fell short */
  unexplainedOfShortfall: string | null;
  /** improvement target of unexplained / shortfall from the tolerance policies; null when none or mixed */
  unexplainedTarget: string | null;
  unexplainedAboveTarget: boolean | null;
  periods: number;
  excludedSlices: number;
}

export interface ReconciliationTrendView {
  groupBy: TrendGroup;
  ledger: 'plan';
  buckets: ReconciliationTrendBucketView[];
  /** window total per unit of measure (key 'total'); ratios and target from the totals; units never summed */
  totals: ReconciliationTrendBucketView[];
  calculationRunIds: string[];
  /** days accounted per day, filled when grouping by shift; their figures stay in the totals (absent from older servers) */
  dayAccounted?: DayAccountedV2View[];
  /** F01 (5.7a): the units buckets and totals sum (absent from older servers) */
  plantTotal?: PlantTotalV2View;
}

export interface OverduePeriodView {
  periodId: string;
  unitId: string;
  unitName: string | null;
  planId: string | null;
  localDate: string;
  shiftName: string | null;
  utcStart: string;
  utcEnd: string;
  workflowState: GridWorkflowState;
  revision: number | null;
  residualState: ResidualState | null;
  ageSeconds: number;
  /** SME R3: due, escalation and waits of the current revision */
  sla: PeriodSlaView | null;
}

/** The reconciliation SLA policy version the overdue verdicts follow (SME R3). */
export interface StatusSlaPolicyView {
  version: number;
  submitWithinHours: number;
  approveWithinHours: number;
  escalations: Array<{ level: number; afterHours: number; role: string }>;
  rejectionEscalationCount: number;
}

export interface ReconciliationStatusView {
  asOf: string;
  sla: StatusSlaPolicyView;
  /** the periods the month close counts (an approved plan or a declared target covers them, owner D21); every count is of these */
  periods: number;
  /** periods of the scope no approved plan or declared target covers: not counted (owner D22, page 39 Ask 3) */
  uncoveredPeriods?: number;
  workflow: Array<{ state: GridWorkflowState; periods: number }>;
  residual: Array<{ state: ResidualState; periods: number }>;
  ages: Array<{ key: string; label: string; periods: number }>;
  overdueCount: number;
  escalated: Array<{ level: number; role: string; periods: number }>;
  waitingForData: number;
  rejectionEscalated: number;
  overdue: OverduePeriodView[];
  calculationRunIds: string[];
}

export interface ActualsQualityView {
  periods: number;
  slices: number;
  periodsWithoutActuals: number;
  qualityStates: Array<{ state: string; slices: number }>;
  coverage: Array<{ key: string; label: string; slices: number }>;
  lowestCoverage: string | null;
  quantities: Array<{ uom: string | null; measured: string; estimated: string }>;
  calculationRunIds: string[];
}

/** `GET /reports/scope-waterfall`: the 3.5 waterfall of every period of a window and units. */
export type ScopeWaterfallView = Omit<WaterfallView, 'view'> & { view: 'approved' | 'shown' };

/**
 * `GET /reports/lines-without-event` (QA PLA M3 re-test): a loss line of the scope that explains no event —
 * a manual line or a calculated line without a cause — with the reason and evidence it rests on.
 */
export interface LineWithoutEventView {
  lineId: string;
  origin: 'approved' | 'run';
  periodId: string;
  /** plan of the period (its page lives under it); null without one */
  planId: string | null;
  unitId: string;
  localDate: string;
  shiftName: string | null;
  periodStart: string;
  kind: string;
  quantity: string;
  uom: string | null;
  reasonCodeId: string | null;
  /** `CODE Name` of the reason code */
  reasonLabel: string | null;
  /** the editor's reason for the line */
  reason: string | null;
  comment: string | null;
  evidenceType: string | null;
  evidenceRef: string | null;
}

export interface LinesWithoutEventView {
  ledger: 'plan' | 'capacity';
  kinds: string[];
  /** largest first, at most 50 */
  items: LineWithoutEventView[];
  /** every matching line */
  total: number;
}
