/** Fixtures of the page 39 Dashboard test, as in `docs/theme/redesign/pages/39-dashboard/sample.html` (HDPE-TRAIN, 30 days). */

export const NOW = '2026-11-13T09:30:00Z';
export const UNIT = 'unit-ex1';
export const ASSET = 'asset-drive';
export const REASON = 'reason-gearbox';

export interface QualityOver {
  missingCount?: number;
  provisionalCount?: number;
}

export const kpi = (metric: string, value: string | null, reason: string | null = null) => ({
  metric,
  value,
  reason,
  numerator: null,
  denominator: null,
  unit: 'ratio',
  quality: 'approved',
  rows: 1,
  missing: 0,
});

/** An analytics envelope (approved only): coverage complete unless periods are missing. */
export function envelope<T>(data: T, quality: QualityOver = {}) {
  const missingCount = quality.missingCount ?? 0;
  return {
    data,
    calculationRunId: null,
    policyVersion: null,
    dataQuality: { missingCount, provisionalCount: quality.provisionalCount ?? 0 },
    coverage: { from: '2026-10-14T09:30:00Z', to: NOW, ratio: missingCount > 0 ? 0.03 : 1 },
    isProvisional: false,
    asOf: NOW,
    scope: { tenantId: 'tenant-a' },
  };
}

export const OEE_OPERATIONAL = { policy: 'operational', label: 'Operational OEE (ISO 22400)', groupBy: 'unit', groups: [], total: [kpi('oee', '0.924'), kpi('availability', '0.938'), kpi('performance', '0.994'), kpi('quality', '0.992')], calculationRunIds: ['r1'] };
export const OEE_RECONCILED = { policy: 'reconciled', label: 'Reconciled PLA OEE', groupBy: 'unit', groups: [], total: [kpi('reconciled_oee', '0.924')], calculationRunIds: ['r1'] };
export const OEE_EMPTY = { ...OEE_OPERATIONAL, total: [kpi('oee', null, 'no_calculated_periods'), kpi('availability', null, 'no_calculated_periods'), kpi('performance', null, 'no_calculated_periods'), kpi('quality', null, 'no_calculated_periods')] };

export function trendTotal(over: Record<string, unknown> = {}) {
  return {
    key: 'total',
    uom: 't',
    unaccounted: '0',
    overAccounted: '0',
    overproduction: '0',
    plan: '1152',
    actual: '1037',
    shortfall: '115',
    unexplained: '0',
    explained: '115',
    unexplainedOfPlan: '0',
    unexplainedOfShortfall: '0',
    unexplainedTarget: null,
    unexplainedAboveTarget: false,
    periods: 30,
    excludedSlices: 0,
    ...over,
  };
}

export const trend = (totals: unknown[]) => ({ groupBy: 'day', ledger: 'plan', buckets: [], totals, calculationRunIds: ['r1'] });

export const DOWNTIME_SUMMARY = [
  kpi('downtime_total', '70200'),
  kpi('downtime_planned', '10560'),
  kpi('downtime_unplanned', '37980'),
  kpi('stop_count', '220'),
  kpi('scheduled_availability', '0.938'),
];

const group = (key: string | null, label: string | null, value: string, cumulativeShare: string | null = null) => ({ key, label, value, share: null, cumulativeShare, periods: 3 });

export function downtimeBundle(withData = true) {
  if (!withData) return { includeMicroStops: false, summary: DOWNTIME_SUMMARY.map((row) => ({ ...row, value: null, reason: 'no_calculated_periods' })), views: [], calculationRunIds: [] };
  return {
    includeMicroStops: false,
    summary: DOWNTIME_SUMMARY,
    views: [
      { view: 'day:duration:unplanned', groups: [group('2026-10-29', null, '37980')] },
      { view: 'day:frequency', groups: [group('2026-10-29', null, '220')] },
      { view: 'reason:duration:unplanned', groups: [group(REASON, 'MECH-GEARBOX · Gearbox failure', '16440', '0.6'), group(null, null, '7320', '1')] },
      { view: 'asset:frequency', groups: [group(ASSET, 'Main drive and gearbox', '9'), group(null, null, '211')] },
      { view: 'asset:duration', groups: [group(ASSET, 'Main drive and gearbox', '13020')] },
    ],
    calculationRunIds: ['r1'],
  };
}

export const RCA_SUMMARY = { total: 1, open: 1, overdue: 0, critical: 0, overdueActions: 0, effectivenessPending: 0, byStatus: [], asOf: NOW };

export function status(over: Record<string, unknown> = {}) {
  return {
    asOf: NOW,
    sla: { version: 1, submitWithinHours: 24, approveWithinHours: 48, escalations: [], rejectionEscalationCount: 3 },
    periods: 46,
    workflow: [
      { state: 'none', periods: 1 },
      { state: 'draft', periods: 40 },
      { state: 'in_review', periods: 0 },
      { state: 'stale', periods: 0 },
      { state: 'approved', periods: 5 },
    ],
    residual: [],
    ages: [],
    overdueCount: 40,
    escalated: [],
    waitingForData: 0,
    rejectionEscalated: 0,
    overdue: [],
    calculationRunIds: [],
    ...over,
  };
}

export const RELIABILITY = {
  months: ['2026-10'],
  units: [],
  assets: [],
  total: { months: [{ month: '2026-10', row: { mtbf: { value: '36000' }, mttr: { value: '1800' } } }], fallingMtbf: true },
  failureDefinition: 'Unplanned stops coded as failures',
  calculationRunIds: [],
};

const event = (id: string, startTime: string, physicalType: string, [durationSeconds, reasonCodeId]: [number | null, string | null]) => ({
  id,
  startTime,
  unitId: UNIT,
  classification: { physicalType },
  reasonCodeId,
  durationSeconds,
});

export const EVENTS = [
  event('e1', '2026-10-30T02:30:00Z', 'production_loss', [86400, REASON]),
  event('e2', '2026-10-29T06:00:00Z', 'downtime', [720, null]),
  event('e3', '2026-10-29T04:30:00Z', 'downtime', [null, REASON]),
  event('e4', '2026-10-29T02:42:00Z', 'downtime', [1500, REASON]),
  event('e5', '2026-10-29T02:30:00Z', 'downtime', [600, REASON]),
];
