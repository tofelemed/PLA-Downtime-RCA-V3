import type { PlantTotalV2View } from './loss-statement';

/** KPI report views (backend `src/v2/reports/kpi-reports-v2.view.ts`); every number is a decimal string. */
export interface KpiAggregateView {
  metric: string;
  numerator: string | null;
  denominator: string | null;
  value: string | null;
  unit: string;
  quality: string;
  reason: string | null;
  rows: number;
  missing: number;
  /** plan 2.3: `calculated` = stored KPI rows of calculation runs; `calendar` = from the stops over calendar time */
  basis?: 'calculated' | 'calendar';
}

/** One plant production day of a unit reported on calendar basis (UTC bounds inside the window). */
export interface CalendarBasisDayView {
  localDate: string;
  from: string;
  to: string;
}

export interface CalendarBasisUnitView {
  unitId: string;
  unitName: string | null;
  days: CalendarBasisDayView[];
  kpis: KpiAggregateView[];
}

/**
 * Plan 2.3: units/days of the window without a calculation run (no plan or calendar), computed by the server
 * from the stops over calendar time. Shown apart from the run-based summary, never added to it.
 */
export interface CalendarBasisView {
  basis: 'calendar';
  label: string;
  timezone: string;
  operationalDayStart: string;
  /** null = computed; otherwise the filter only calculated periods answer */
  omitted: 'approved_only' | 'period_selection' | 'schedule_class' | null;
  units: CalendarBasisUnitView[];
  total: KpiAggregateView[];
}

export interface ReportGroupView {
  key: string | null;
  label: string | null;
  metrics: KpiAggregateView[];
  /** OEE report, period-level groups: no approved plan or declared run covers any period of the group (the month close's rule, owner D31; absent for products) */
  noApprovedPlan?: boolean;
}

/** P4 4.10a (F4): a day of the window accounted as one daily total; shift and crew views have no row for it. */
export interface DayAccountedV2View {
  unitId: string;
  /** plant operational date, YYYY-MM-DD */
  localDate: string;
  periodId: string;
  /** null without a selected plan version */
  planId: string | null;
}

export interface OeeReportView {
  policy: 'operational' | 'reconciled';
  label: string;
  groupBy: string;
  groups: ReportGroupView[];
  total: KpiAggregateView[];
  calculationRunIds: string[];
  /** days accounted per day, filled when grouping by shift or crew (absent from older servers) */
  dayAccounted?: DayAccountedV2View[];
  /** F01 (5.7a): the units `total` sums; so do the groups except unit groups (P5 review I1; absent from older servers) */
  plantTotal?: PlantTotalV2View;
  /** units of the shown runs that declare their losses; their OEE is from declared production (owner 2026-12-12; absent from older servers) */
  declaredUnitIds?: string[];
  /** "from declared production" when `declaredUnitIds` is not empty, else null (absent from older servers) */
  readingsLabel?: string | null;
}

/** D-P7-9 (7.7d): a group of derived starvation — the upstream unit its time is charged to. */
export interface StarvationOriginView {
  kind: 'upstream_starvation';
  unitId: string;
  unitCode: string;
  /** the upstream unit's stop is still open */
  ongoing: boolean;
}

/** OD9 (7.7d): derived starvation whose origin unit is in a multi-unit scope, counted at that unit. */
export interface StarvationAtOriginView {
  originUnitId: string;
  originUnitCode: string;
  seconds: string;
  /** of `seconds`, the derived micro-stops (absent from older servers) */
  microSeconds?: string;
}

export interface DowntimeGroupView {
  /** null = not coded, or derived starvation when `origin` is set */
  key: string | null;
  label: string | null;
  /** D-P7-9: set on a derived starvation group, null otherwise (absent from older servers) */
  origin?: StarvationOriginView | null;
  /** seconds (duration) or stop count (frequency) */
  value: string;
  share: string | null;
  /** share of this group and every larger one before it (Pareto line), 0..1; null when the total is 0 */
  cumulativeShare: string | null;
  periods: number;
}

/**
 * What a window's figures stand on (owner decision 2026-10-19 "Unknown time is never available time"):
 * state data coverage (unknown state time is left out of scheduled / available time and MTBF exposure) and
 * the periods no approved plan or declared run covers (the month close's rule, owner D31).
 */
export interface DataCoverageView {
  /** shown periods with state data (0 = no state mapping: availability is not adjusted) */
  periodsWithStateData: number;
  scheduledSeconds: string | null;
  knownSeconds: string | null;
  unknownSeconds: string | null;
  /** known ÷ scheduled, 0..1; null without scheduled time */
  ratio: string | null;
  periodsWithoutPlan: number;
}

export interface DowntimeReportView {
  groupBy: string;
  metric: 'duration' | 'frequency';
  unit: 's' | 'count';
  scheduleClass: string | null;
  includeMicroStops: boolean;
  /** reason subtree of the groups (plan 3.3 drill-down), null = every reason */
  parentReasonId: string | null;
  groups: DowntimeGroupView[];
  total: string;
  /** period KPIs of the whole scope (KPI05 / KPI06), independent of groupBy, metric, class and reason */
  summary: KpiAggregateView[];
  /** OD9: derived starvation counted at an origin unit in the scope, left out of `summary` (absent from older servers) */
  starvationAtOrigin?: StarvationAtOriginView[];
  dataCoverage?: DataCoverageView;
  calculationRunIds: string[];
  /** plan 2.3 (absent from older servers) */
  calendarBasis?: CalendarBasisView;
  /** days accounted per day, filled when grouping by shift or crew (absent from older servers) */
  dayAccounted?: DayAccountedV2View[];
  /** F11 (5.8): `period` with a product filter — durations count whole periods that ran the product (absent from older servers) */
  productFilterBasis?: 'period' | null;
}

export interface ReliabilityRowView {
  unitId: string;
  assetId: string | null;
  label: string | null;
  exposureSeconds: string | null;
  failures: string | null;
  mtbf: KpiAggregateView;
  meanDowntimeToRestore: KpiAggregateView;
  mttr: KpiAggregateView;
}

export interface ReliabilityReportView {
  units: ReliabilityRowView[];
  assets: ReliabilityRowView[];
  failureDefinition: string;
  dataCoverage?: DataCoverageView;
  calculationRunIds: string[];
}
