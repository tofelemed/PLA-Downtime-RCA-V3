import type { BadActorQuery } from '@/api/v2/queries/bad-actors';
import type { BadActorGroupBy, BadActorItemView, BadActorRankBy, BadActorReportView, BadActorTriggerState, BadActorTriggerView } from '@/api/v2/types/bad-actors';
import { formatDate, formatShortDateTime, monthNames, parsePlantMonth, toDigits, type CalendarPreference, type DateDisplayOptions, type DigitSystem } from '@/lib/dates';
import type { StartRcaContext } from '../model/start-rca';
import { displayCount, plural } from '@/features/ux-kit/format/plural';
import { formatDuration } from '@/features/ux-kit/format/duration';
import { USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import type { NumberFormat } from '@/features/ux-kit/use-number-format';
import { plantDaysText } from '../reliability/window-text';

/** Choices of the CA8 bad-actor review; ranking, window and trigger state are the server's. */
export interface BadActorFilters {
  /** `YYYY-MM` review month in the plant calendar (Jalali on a Persian plant; the server reads it the same way) */
  month: string;
  groupBy: BadActorGroupBy;
  rankBy: BadActorRankBy;
  limit: number;
}

/** The band's grouping, named by its options (page 21 ruling 21.1). */
export const GROUP_LABELS: Readonly<Record<BadActorGroupBy, string>> = {
  asset: 'By asset',
  failure_mode: 'By asset and failure mode',
};

/** The rank toggle; the server's `stops` counts unplanned stops and failure work orders: "Incidents" (Ask 21-1). */
export const RANK_LABELS: Readonly<Record<BadActorRankBy, string>> = {
  quantity: 'Approved lost quantity',
  value: 'Approved value',
  stops: 'Incidents',
};

export const LIMITS = [5, 10, 20] as const;

/** "Top 5": the band's limit named by its option (ruling 21.1). */
export const limitLabel = (limit: number) => `Top ${limit}`;

/** Under the heading "Bad-actor trigger" the badge needs no "bad actor" (ruling 21.6); tones in `BAD_ACTOR_TRIGGER_TONES`. */
export const TRIGGER_LABELS: Readonly<Record<BadActorTriggerState, string>> = {
  fired: 'Triggered',
  over_threshold: 'Over the limit',
  below: 'Below the limit',
  off: 'Trigger off',
};

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export function filtersFromParams(params: URLSearchParams, fallbackMonth: string): BadActorFilters {
  const month = params.get('month') ?? '';
  const groupBy = params.get('groupBy') === 'failure_mode' ? 'failure_mode' : 'asset';
  const rank = params.get('rankBy');
  const limit = Number(params.get('limit'));
  return {
    month: MONTH.test(month) ? month : fallbackMonth,
    groupBy,
    rankBy: rank === 'value' || rank === 'stops' ? rank : 'quantity',
    limit: (LIMITS as readonly number[]).includes(limit) ? limit : 5,
  };
}

export function paramsFromFilters(filters: BadActorFilters): URLSearchParams {
  return new URLSearchParams({ month: filters.month, groupBy: filters.groupBy, rankBy: filters.rankBy, limit: String(filters.limit) });
}

/**
 * The server query; the money column is in USD, the only currency (owner decision 9), so none is sent. The header unit
 * (owner P03 D3, as RCA analysis) limits it to that unit; none = every unit the caller may read.
 */
export function badActorQuery(filters: BadActorFilters, unitId: string | null = null): BadActorQuery {
  return {
    month: filters.month,
    groupBy: filters.groupBy,
    rankBy: filters.rankBy,
    limit: filters.limit,
    ...(unitId ? { unitIds: [unitId] } : {}),
  };
}

/** Without money (operators) the ranking by approved value is not offered and reads by quantity (the server refuses it). */
export function rankOptionsFor(withMoney: boolean): BadActorRankBy[] {
  const all = Object.keys(RANK_LABELS) as BadActorRankBy[];
  return withMoney ? all : all.filter((rank) => rank !== 'value');
}

/** `mode:seal leak` → `seal leak`; a reason-code identity or none says so. */
export function failureModeText(identity: string | null): string {
  if (!identity) return '—';
  if (identity.startsWith('mode:')) return identity.slice(5).split('|')[0];
  if (identity.startsWith('reason:')) return 'Reason code (no failure mode)';
  return 'No failure mode recorded';
}

/** The RCA chip state of a bad-actor firing: its case (linked), or the server's open recommendation. */
export function rcaStateOfTrigger(trigger: Pick<BadActorTriggerView, 'rcaId' | 'outcome'>): 'linked' | 'required' | 'none' {
  if (trigger.rcaId) return 'linked';
  return trigger.outcome === 'recommended' ? 'required' : 'none';
}

/** "EXT1-Main · Main drive and gearbox": code · name on one line (the phone row and the prefilled investigation). */
export function assetText(item: Pick<BadActorItemView, 'assetCode' | 'assetName'>): string {
  return [item.assetCode, item.assetName].filter(Boolean).join(' · ') || 'Unknown asset';
}

/** "Start RCA" from a bad actor: a case on the asset's unit, prefilled with the asset and its failure mode. */
export function badActorStartRca(item: BadActorItemView): StartRcaContext {
  const asset = assetText(item);
  const mode = item.failureMode ? ` (${failureModeText(item.failureMode)})` : '';
  return {
    unitId: item.unitId,
    title: `Bad actor: ${asset}${mode}`,
    description: `${asset}${mode} ranks #${item.rank} in the bad-actor review with ${plural(item.stops, 'incident', 'incidents')}. Link the stops behind it from Links.`,
  };
}

/**
 * The review window as inclusive plant dates (QA re-test: "2026-08-03 00:00 – 2026-11-01 00:00" read as if
 * 1 Nov were reviewed): the server's bounds are local midnights, so the last day is the one before `to`.
 */
export function reviewWindowDates(report: Pick<BadActorReportView, 'from' | 'to'>, opts: DateDisplayOptions): string {
  const lastDay = new Date(Date.parse(report.to) - 1).toISOString();
  return `${formatDate(report.from, opts)} – ${formatDate(lastDay, opts)}`;
}

/**
 * The review window in the plant's short form, "2 Sep – 30 Nov 2026" (ruling 21.9): the server's bounds are local
 * midnights, so the last day is the plant day of `to` less a millisecond.
 */
export function reviewWindowText(report: Pick<BadActorReportView, 'from' | 'to'>, opts: DateDisplayOptions): string {
  return plantDaysText(report, opts);
}

/** "5 h 30 min of 4 h same-mode downtime (critical-asset limit)"; null without a rule. The limit as sent, already scaled. */
export function triggerFigureText(trigger: Pick<BadActorTriggerView, 'seconds' | 'thresholdSeconds' | 'criticalAsset'>, digits?: DigitSystem): string | null {
  if (trigger.thresholdSeconds === null) return null;
  const limit = trigger.criticalAsset ? ' (critical-asset limit)' : '';
  return `${formatDuration(trigger.seconds, 'long', digits)} of ${formatDuration(trigger.thresholdSeconds, 'long', digits)} same-mode downtime${limit}`;
}

/** When the bad-actor rule fired, "Fired 9 Nov 14:20" on the plant clock (ruling 21.6); null without a firing. */
export function firedText(trigger: Pick<BadActorTriggerView, 'firedAt'>, opts: DateDisplayOptions): string | null {
  return trigger.firedAt ? `Fired ${formatShortDateTime(trigger.firedAt, opts)}` : null;
}

/** A plant month as its option reads ("November 2026", "Aban ۱۴۰۵"), for the band's phone summary. */
export function monthText(month: string, pref: CalendarPreference): string {
  const parsed = parsePlantMonth(month);
  return parsed ? `${monthNames(pref.calendar)[parsed.month - 1]} ${toDigits(String(parsed.year), pref.digits)}` : month;
}

/** The band's phone summary in its options' words: "November 2026 · By asset · Top 5" (ruling 21.1). */
export function bandSummary(filters: BadActorFilters, month: string): string {
  return `${month} · ${GROUP_LABELS[filters.groupBy]} · ${limitLabel(filters.limit)}`;
}

/**
 * Which periods the approved figures leave out (QA re-test N7): those still waiting for approval, and apart
 * from them those no approved plan or declared target covers (the month close's rule, owner D31). Empty when all
 * approved.
 */
export function excludedPeriodsNote(report: Pick<BadActorReportView, 'valuationStatus' | 'periods' | 'approvedPeriods' | 'uncoveredPeriods' | 'productFilterBasis'>): string {
  if (report.valuationStatus !== 'provisional') return '';
  const uncovered = report.uncoveredPeriods ?? 0;
  const waiting = Math.max(0, report.periods - report.approvedPeriods - uncovered);
  // P5 review I2: a product filter filters the lines, not the periods, so the counts are every period of the window
  const whole = report.productFilterBasis === 'lines' ? ' of the window (every product, not only the selected ones)' : '';
  const parts: string[] = [];
  if (waiting > 0) parts.push(`${displayCount(waiting)} of ${plural(report.periods, 'period', 'periods')}${whole} not approved yet, so their loss is not included`);
  if (uncovered > 0) parts.push(`${plural(uncovered, 'period', 'periods')} not included because no approved plan or declared target covers ${uncovered === 1 ? 'it' : 'them'}`);
  return parts.join('; ');
}

/** Event Hub list of the asset's unplanned stops in the review window (bad-actor row drill-down). */
export function badActorEventsHref(item: Pick<BadActorItemView, 'assetId'>, report: Pick<BadActorReportView, 'from' | 'to'>): string {
  const params = new URLSearchParams({ from: report.from, to: report.to, assets: item.assetId, classes: 'unplanned' });
  return `/events?${params.toString()}`;
}

/** The asset's name as its row names it, with the failure mode in the asset + failure-mode view (a bar's label). */
export function barName(item: Pick<BadActorItemView, 'assetCode' | 'assetName'>, mode: string | null): string {
  const asset = item.assetName ?? item.assetCode ?? 'Unknown asset';
  return mode === null ? asset : `${asset} · ${mode}`;
}

/** A bar's length: the server's figure of the chosen ranking, for drawing only (never printed); none draws no bar. */
export function rankFigure(item: Pick<BadActorItemView, 'quantity' | 'value' | 'stops'>, rankBy: BadActorRankBy): number {
  const figure = rankBy === 'stops' ? item.stops : Number(rankBy === 'value' ? item.value?.amount ?? 0 : item.quantity ?? 0);
  return Number.isFinite(figure) ? figure : 0;
}

/** The ranking's figure in the table's words: the bare quantity or value, "—", "Not valued", "No approved value", the count. */
export function rankFigureText(item: Pick<BadActorItemView, 'quantity' | 'value' | 'stops'>, rankBy: BadActorRankBy, format: Pick<NumberFormat, 'decimal' | 'number'>): string {
  if (rankBy === 'stops') return format.number(item.stops);
  if (rankBy === 'quantity') return item.quantity === null ? '—' : format.decimal(item.quantity, QUANTITY_DIGITS);
  const { value } = item;
  if (!value) return 'No approved value';
  const amount = value.amount === null ? 'Not valued' : format.decimal(value.amount, USD_DIGITS);
  return value.status === 'mixed' ? `${amount} (partly valued)` : amount;
}
