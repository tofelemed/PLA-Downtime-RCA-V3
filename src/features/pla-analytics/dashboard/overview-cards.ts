import type { ReconciliationStatusView, ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { CONTROLLABLE_TILE, findMetric, SUMMARY_TILES, type TileSpec } from '@/features/downtime-analysis/model/kpi-display';
import { formatRatioPercent } from '@/features/plan-dashboard/model/display';
import { formatDuration, toSeconds } from '@/features/ux-kit/format/duration';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { formatQuantity, QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import type { KpiIconTone } from '@/features/ux-kit/kpi-card';
import type { DigitSystem } from '@/lib/dates';
import { COVER_PHRASE } from '@/features/month-close/model/close-blockers';
import { findKpi } from '../model/display';
import type { AssetFigures } from './downtime-series-model';
import { tileFigure } from './downtime-tile-model';
import { unavailableReason } from './kpi-unavailable';
import { oeeTileValue } from './oee-tile-model';

/** The icon of a card, by what it measures (resolved to the icon registry by the component). */
export type OverviewIcon = 'output' | 'belowPlan' | 'unexplained' | 'oee' | 'availability' | 'unplanned' | 'stops' | 'investigations' | 'actions' | 'periods';

export interface OverviewCard {
  id: string;
  label: string;
  /** the shown figure; null renders "—" (its reason is in the caption) */
  value: string | null;
  icon: OverviewIcon;
  iconTone: KpiIconTone;
  /** the hover line: meaning first, then the supporting figures (owner 12 Dec: no text on the card) */
  caption: string;
  alert?: string;
}

const join = (...parts: ReadonlyArray<string | null | undefined | false>) => parts.filter((part): part is string => Boolean(part)).join(' · ');

/** A server quantity in the shown unit of measure, or null when there is no total or no figure. */
function quantityOf(total: ReconciliationTrendBucketView | undefined, digits?: DigitSystem) {
  return (value: string | null | undefined) => (total && value != null ? formatQuantity(value, total.uom, QUANTITY_DIGITS, digits) : null);
}

/** Not explained by a cause: its share of below plan on hover, and the server's above-target flag as the alert. */
function unexplainedCard(total: ReconciliationTrendBucketView | undefined, digits?: DigitSystem): OverviewCard {
  const share = total?.unexplainedOfShortfall != null && `${formatRatioPercent(total.unexplainedOfShortfall, digits)} of below plan`;
  const card: OverviewCard = {
    id: 'unexplained',
    label: 'Not explained by a cause',
    value: quantityOf(total, digits)(total?.unexplained),
    icon: 'unexplained',
    iconTone: 'warning',
    caption: join('Part of below plan with no cause given yet', share),
  };
  return total?.unexplainedAboveTarget === true ? { ...card, alert: 'Above target' } : card;
}

/** Actual production, Below plan and Not explained by a cause (server totals of the shown unit of measure). */
export function planCards(total: ReconciliationTrendBucketView | undefined, digits?: DigitSystem): OverviewCard[] {
  const q = quantityOf(total, digits);
  const plan = q(total?.plan);
  const explained = q(total?.explained);
  return [
    { id: 'actual', label: 'Actual production', value: q(total?.actual), icon: 'output', iconTone: 'action', caption: join('Output recorded over the approved periods', plan && `plan ${plan}`) },
    { id: 'shortfall', label: 'Below plan', value: q(total?.shortfall), icon: 'belowPlan', iconTone: 'neutral', caption: join('Planned output that was not produced', explained && `${explained} explained by causes`) },
    unexplainedCard(total, digits),
  ];
}

/** Operational OEE, its components in the hover line; a unit that declares its losses says its OEE is from meter readings. */
export function oeeCard(total: readonly KpiAggregateView[] | undefined, readings: string | null, digits?: DigitSystem): OverviewCard {
  const view = findKpi(total, 'oee');
  // with an OEE figure, a component the server leaves out reads "—" (a declared unit's P and Q); without one, none show
  const part = (metric: string, letter: string) => {
    const text = oeeTileValue(findKpi(total, metric), digits);
    if (text) return `${letter} ${text}`;
    return oeeTileValue(view, digits) ? `${letter} —` : null;
  };
  const reason = unavailableReason(view);
  return {
    id: 'oee',
    label: 'Operational OEE',
    value: oeeTileValue(view, digits),
    icon: 'oee',
    iconTone: 'info',
    caption: join('Availability × Performance × Quality', reason, part('availability', 'A'), part('performance', 'P'), part('quality', 'Q'), readings),
  };
}

const spec = (metric: string): TileSpec => (metric === CONTROLLABLE_TILE.metric ? CONTROLLABLE_TILE : (SUMMARY_TILES.find((tile) => tile.metric === metric) as TileSpec));

function text(tileSpec: TileSpec, value: string | null | undefined, digits?: DigitSystem): string | null {
  if (value === null || value === undefined) return null;
  if (tileSpec.kind === 'duration') return formatDuration(toSeconds(value), 'long', digits);
  if (tileSpec.kind === 'ratio') return formatRatioPercent(value, digits);
  return formatDecimal(value, 0, digits);
}

/** Scheduled availability, Unplanned downtime and Stops (the downtime summary, or with an asset its own rows). */
export function downtimeCards(summary: readonly KpiAggregateView[] | undefined, asset: AssetFigures | null, digits?: DigitSystem): OverviewCard[] {
  const figure = (metric: string) => {
    const shown = tileFigure(spec(metric), summary, asset);
    return { value: text(spec(metric), shown.value, digits), reason: shown.reason };
  };
  const extra = (metric: string, words: (value: string) => string) => {
    const value = asset ? null : text(spec(metric), findMetric(summary, metric)?.value, digits);
    return value ? words(value) : null;
  };
  const availability = figure('scheduled_availability');
  const unplanned = figure('downtime_unplanned');
  const stops = figure('stop_count');
  return [
    { id: 'availability', label: 'Scheduled availability', value: availability.value, icon: 'availability', iconTone: 'info', caption: join('Run time ÷ scheduled time', availability.reason, extra('controllable_availability', (v) => `controllable ${v}`)) },
    { id: 'unplanned', label: 'Unplanned downtime', value: unplanned.value, icon: 'unplanned', iconTone: 'danger', caption: join('Stops classed unplanned', unplanned.reason, extra('downtime_total', (v) => `${v} total downtime`)) },
    { id: 'stops', label: 'Stops', value: stops.value, icon: 'stops', iconTone: 'neutral', caption: join('Stop occurrences starting in the window', stops.reason, extra('carry_in_count', (v) => `${v} carried in`)) },
  ];
}

export interface RcaCounts {
  open: number;
  overdue: number;
  overdueActions: number;
  effectivenessPending: number;
}

/** Overdue investigations and overdue actions (plant-wide counts, not windowed). */
export function rcaCards(counts: RcaCounts | undefined, digits?: DigitSystem): OverviewCard[] {
  const n = (value: number | undefined) => (value === undefined ? null : formatDecimal(String(value), 0, digits));
  return [
    { id: 'overdueInvestigations', label: 'Overdue investigations', value: n(counts?.overdue), icon: 'investigations', iconTone: 'warning', caption: join('Open investigations past their due date, every unit and date', counts && `${n(counts.open)} open`) },
    { id: 'overdueActions', label: 'Overdue actions', value: n(counts?.overdueActions), icon: 'actions', iconTone: 'warning', caption: join('Open or in-progress actions past their due date', counts && `${n(counts.effectivenessPending)} waiting for their effectiveness result`) },
  ];
}

/** Overdue periods of the window; the periods left out for want of a plan or target are said here, not on the page. */
export function periodsCard(status: Pick<ReconciliationStatusView, 'overdueCount' | 'uncoveredPeriods'> | undefined, digits?: DigitSystem): OverviewCard {
  const uncovered = status?.uncoveredPeriods ?? 0;
  const left = uncovered > 0 ? `${formatDecimal(String(uncovered), 0, digits)} ${uncovered === 1 ? 'period' : 'periods'} without ${COVER_PHRASE} not counted` : null;
  return {
    id: 'overduePeriods',
    label: 'Overdue periods',
    value: status ? formatDecimal(String(status.overdueCount), 0, digits) : null,
    icon: 'periods',
    iconTone: 'warning',
    caption: join('Periods past their approval deadline', left),
  };
}
