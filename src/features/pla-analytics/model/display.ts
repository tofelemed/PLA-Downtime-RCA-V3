import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { LossTreeGroupBy, LossTreeGroupView, LossTreeMetric, LossTreeMetricParam, LossTreeTotalView, TrendGroup } from '@/api/v2/types/pla-analytics';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import type { CurrencyValueView } from '@/api/v2/types/period-overview';
import { formatRatio, reasonText } from '@/features/downtime-analysis/model/kpi-display';
import { valuationReasonLabel } from '@/features/plan-dashboard/model/display';
import { USD_DIGITS, formatCurrencyAmount } from '@/features/ux-kit/format/money-format';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { plural } from '@/features/ux-kit/format/plural';
import { type DigitSystem, toDigits } from '@/lib/dates';

/** Labels and display rules of PLA Analytics (plan 3.6); the browser formats server figures, never derives them. */
export const TAB_LABELS = {
  waterfall: 'Waterfall',
  losses: 'Losses',
  trends: 'Trends',
  reconciliation: 'Reconciliation',
  oee: 'OEE',
} as const;

export const LOSS_EVENT_TYPE_LABELS = {
  all: 'All loss events',
  downtime: 'Stops',
  slowdown: 'Slowdowns',
  quality_loss: 'Quality losses',
  production_loss: 'Production losses (declared)',
} as const;

/** Actuals quality states and KPI quality flags (server tokens → words). */
export const QUALITY_STATE_LABELS: Readonly<Record<string, string>> = {
  complete: 'Complete',
  partial: 'Partial',
  missing: 'Missing',
  conflict: 'Conflict',
  ok: 'OK',
  estimated: 'Estimated',
  exception: 'Above 100 %',
  provisional: 'Provisional',
  unavailable: 'Not available',
};

/** Export job states (2.9). */
export const EXPORT_STATE_LABELS: Readonly<Record<string, string>> = {
  queued: 'queued',
  running: 'running',
  completed: 'ready',
  failed: 'failed',
  expired: 'expired',
};

/** The eyebrow of the Loss breakdown cards' help dialogs: the page name (UI review 3.7, X7 b). */
export const LOSS_BREAKDOWN_EYEBROW = 'Loss breakdown';

/** Group by as band options (owner page rules: unlabelled fields named by their options). */
export const LOSS_GROUP_BAND_LABELS: Record<LossTreeGroupBy, string> = {
  reason: 'By reason',
  impact: 'By impact',
  oee: 'By OEE component',
  kind: 'By loss kind',
  unit: 'By unit',
  qualityClass: 'By quality class',
};

/** Trend by as band options (page 4 ruling 3), beside the loss tree's. */
export const TREND_BAND_LABELS: Record<TrendGroup, string> = { shift: 'By shift', day: 'By day', week: 'By week', month: 'By month' };

/** An empty trend or OEE card: what is missing, not a generic "no data" (page 4 ruling 15, page 5 ruling 9). */
export const NO_CALCULATED_PERIOD = 'No calculated period in this window.';

/** The loss events' OEE component filter as band options (owner D8). */
export const LOSS_EVENT_OEE_LABELS = { all: 'All components', availability: 'Availability', performance: 'Performance', quality: 'Quality' } as const;

export const LOSS_GROUP_LABELS: Record<LossTreeGroupBy, string> = {
  reason: 'Reason',
  impact: 'Impact',
  oee: 'OEE component',
  kind: 'Loss kind',
  unit: 'Unit',
  qualityClass: 'Quality class',
};

export const METRIC_LABELS: Record<LossTreeMetricParam, string> = {
  qty: 'Lost quantity',
  value: 'Value (policy default view)',
  economic_impact: 'Economic impact',
  margin: 'Contribution margin',
  standard_cost: 'Standard cost',
  operational_cost: 'Operational cost (per hour of downtime)',
};

/** Metric and Value as band options: short words, so the band keeps one row; the heading keeps the full name (UI review 3.2). */
export const METRIC_BAND_LABELS: Record<LossTreeMetricParam, string> = {
  ...METRIC_LABELS,
  value: 'Policy default view',
  operational_cost: 'Operational cost',
};

/**
 * The groups a limited loss table leaves out (pla-sme invariant 12; Top opportunities and Downtime › Lost production,
 * page 15 ruling 16): "2 smaller groups not listed; totals cover every group." The count is the server's `truncated`.
 */
export function truncationText(count: number): string {
  return `${plural(count, 'smaller group', 'smaller groups')} not listed; totals cover every group.`;
}

/** The heading of a loss view: the resolved metric, marked when it is the policy's default view (SME V8). */
export function shownMetricLabel(asked: LossTreeMetricParam, data: { metric: LossTreeMetric; defaultView: boolean } | undefined): string {
  if (!data) return METRIC_LABELS[asked];
  return data.defaultView ? `${METRIC_LABELS[data.metric]} (policy default)` : METRIC_LABELS[data.metric];
}

/** A label inside a sentence: "Reason" → "reason", but acronyms keep their case ("OEE component", never "oee"). */
export function inSentence(label: string): string {
  const first = label.split(' ')[0];
  if (first.length > 1 && first === first.toUpperCase()) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}

export const TREND_LABELS: Record<TrendGroup, string> = { shift: 'Shift', day: 'Day', week: 'Week', month: 'Month' };

export const OEE_METRIC_LABELS: Readonly<Record<string, string>> = {
  oee: 'OEE',
  availability: 'Availability',
  performance: 'Performance',
  quality: 'Quality',
};

export const OEE_COMPONENTS = ['availability', 'performance', 'quality', 'oee'] as const;
export const RECONCILED_COMPONENTS = ['reconciled_availability', 'reconciled_performance', 'reconciled_quality', 'reconciled_oee'] as const;

/** A loss amount with its unit (uom or currency); null says why — never a 0 (VAL02, T45). */
export function amountText(
  row: Pick<LossTreeGroupView | LossTreeTotalView, 'amount' | 'unit' | 'reasons' | 'status'>,
  metric: LossTreeMetric,
  digitSystem?: DigitSystem,
): string {
  const unit = row.unit ?? (metric === 'qty' ? 'unit unknown' : 'no currency');
  if (row.amount === null) return `Not valued (${notValuedReason(row.reasons)})`;
  const digits = metric === 'qty' ? QUANTITY_DIGITS : USD_DIGITS;
  return `${formatDecimal(row.amount, digits, digitSystem)} ${unit}`;
}

/** The Amount heading with the unit or currency once (owner D8 item 4): "Amount (t)", "Amount (USD)"; the unknown-unit words as `amountText`. */
export function amountHeading(unit: string | null, metric: LossTreeMetric, view?: string): string {
  const named = unit ?? (metric === 'qty' ? 'unit unknown' : 'no currency');
  return `Amount (${named})${view ? ` · ${view}` : ''}`;
}

/** An amount without its unit, for a column whose heading names it; "Not valued (reason)" stays in the cell. */
export function amountFigure(row: Pick<LossTreeGroupView | LossTreeTotalView, 'amount' | 'unit' | 'reasons' | 'status'>, metric: LossTreeMetric, digitSystem?: DigitSystem): string {
  if (row.amount === null) return `Not valued (${notValuedReason(row.reasons)})`;
  return formatDecimal(row.amount, metric === 'qty' ? QUANTITY_DIGITS : USD_DIGITS, digitSystem);
}

export function notValuedReason(reasons: readonly string[]): string {
  if (reasons.length === 0) return 'no valuation recorded';
  return reasons.map((reason) => (reason === 'not_valued' ? 'no valuation recorded' : valuationReasonLabel(reason))).join('; ');
}

/** An amount, or "Not valued" with the server's reasons in words (QA: "— USD (not valued)" gave no reason). */
export function valueText(value: CurrencyValueView, digits?: DigitSystem): string {
  if (value.amount !== null) return formatCurrencyAmount(value.amount, value.currency, digits);
  return `Not valued in ${value.currency} (${notValuedReason(value.reasons)})`;
}

/** A value under a heading that names its currency ("Value (USD)"): the figure alone, or "Not valued (reason)" (page 7 ruling 5). */
export function valueFigure(value: CurrencyValueView, digits?: DigitSystem): string {
  if (value.amount !== null) return formatDecimal(value.amount, USD_DIGITS, digits);
  return `Not valued (${notValuedReason(value.reasons)})`;
}

/**
 * What the coverage ratio counts (QA: Reports 43 % vs Dashboard 86 % for the same window): the share of the
 * window's periods whose figures are shown — approved ones with "Approved revisions only", otherwise every
 * calculated one (approved, else its draft). Same server ratio, said for the selection it was taken over.
 */
export function coverageText(coverage: string, approvedOnly: boolean): string {
  return approvedOnly ? `${coverage} of periods approved` : `${coverage} of periods calculated`;
}

/** What a window without any accounting period says in place of a share of nothing. */
export const NO_PERIOD_TEXT = 'no accounting period exists on these dates yet';

/** The window holds no accounting period: the server counted none in it, so none is calculated, approved or missing. */
export function hasNoPeriod(response: Partial<Pick<AnalyticsResponse<unknown>, 'coverage' | 'dataQuality'>>): boolean {
  return response.coverage?.ratio === 0 && response.dataQuality?.missingCount === 0;
}

/** "87.5 %" from a server ratio; null → "—". */
export const shareText = (value: string | null, digits?: DigitSystem) => formatRatio(value, 1, digits);

/** The first letter lower-cased for use after "Not available:", acronyms kept ("OEE", "MTBF"). */
function lowerFirst(text: string): string {
  return /^[A-Z]{2}/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
}

/**
 * OEE tile text (T41, KPI04): the server's value as a percentage, or "Not available: <reason>" — never a
 * fabricated 87 % or a default 100 % quality.
 */
export function kpiText(view: KpiAggregateView | undefined, digits?: DigitSystem): string {
  if (!view) return 'Not available: no calculated periods';
  if (view.value === null) return `Not available: ${lowerFirst(reasonText(view.reason) ?? 'no data')}`;
  return formatRatio(view.value, 1, digits);
}

export const findKpi = (views: readonly KpiAggregateView[] | undefined, metric: string) => views?.find((v) => v.metric === metric);

/** "2 d 3 h" from server seconds (an age, display only), in the plant's digits. */
export function ageText(seconds: number, digits?: DigitSystem): string {
  if (seconds < 0) return 'not ended';
  const hours = Math.floor(seconds / 3600);
  if (hours < 24) return toDigits(`${hours} h`, digits);
  return toDigits(`${Math.floor(hours / 24)} d ${hours % 24} h`, digits);
}

/** A code is capitals, digits and joiners ("MECH-GEARBOX", "E12"), never a word such as "Quality". */
const CODE_TOKEN = /^[A-Z0-9][A-Z0-9_.\-/]*$/;

/**
 * A reason label split into its code and the rest ("MECH-GEARBOX Gearbox failure", "MECH-GEARBOX · Gearbox failure"), so
 * the code can stay on one line (UI review 3.1); null when the label does not start with a code.
 */
export function codePartOf(label: string): { code: string; separator: string; rest: string } | null {
  const match = /^(\S+)( · | )(.+)$/.exec(label);
  if (!match || !CODE_TOKEN.test(match[1])) return null;
  return { code: match[1], separator: match[2], rest: match[3] };
}
