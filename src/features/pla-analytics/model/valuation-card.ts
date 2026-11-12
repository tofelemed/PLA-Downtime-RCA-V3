import type { To } from 'react-router-dom';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import type { AnalyticsScope } from './analytics-scope';
import { dispositionsLink, lossEventsLink } from './links';
import { resolveView, VALUATION_MODES } from './view-modes';

/** The cost views of the unit card (`?valuation=`); the fourth option, economic impact, is the component card. */
export type UnitValuationMetric = 'margin' | 'standard_cost' | 'operational_cost';

const UNIT_METRICS: readonly string[] = ['margin', 'standard_cost', 'operational_cost'];

/** The view the band shows: the asked one when offered, else the first (Contribution margin; ruling 3). */
export const valuationChoice = (asked: string | null): string => resolveView(VALUATION_MODES, asked);

/** The unit card's metric for a band choice (economic impact is not one: it has its own card). */
export const unitMetricOf = (choice: string): UnitValuationMetric => (UNIT_METRICS.includes(choice) ? (choice as UnitValuationMetric) : 'margin');

/** The band's words for a view, so the hidden title, the heading and the help name it as the band does (ruling 4). */
export function valuationViewLabel(value: string): string {
  return VALUATION_MODES.find((mode) => mode.value === value)?.label ?? VALUATION_MODES[0].label;
}

/**
 * The economic parts only quality lines (scrap, downgrade, rework) produce (server `economic-view.ts`, `rework-parts.ts`):
 * they open the periods with their lot dispositions (ruling 12).
 */
export const QUALITY_PARTS: readonly string[] = [
  'variable_cost',
  'salvage',
  'disposal',
  'price_difference',
  'rework_cost',
  'yield_loss_contribution',
  'yield_loss_variable_cost',
  'yield_loss_salvage',
  'yield_loss_disposal',
  'displaced_contribution',
];

/** A unit row opens that unit's loss events, every component, same window and revision (ruling 11). */
export function valueUnitLink(scope: AnalyticsScope): (key: string) => To {
  return (key) => lossEventsLink(scope, { unitIds: [key], eventOee: 'all' });
}

/**
 * Where an economic part leads (ruling 12): quality parts to the dispositions, lost contribution to the loss events of
 * every component; "Not broken down", "Not valued" and parts the page does not know have no list (the help says why).
 */
export function economicComponentLink(scope: AnalyticsScope): (key: string) => To | null {
  return (key) => {
    if (QUALITY_PARTS.includes(key)) return dispositionsLink(scope);
    if (key === 'lost_contribution') return lossEventsLink(scope, { eventOee: 'all' });
    return null;
  };
}

/** "Provisional" means a draft period is included (pla-sme §3.4, ruling 9), not a provisional rate or a partly valued total. */
export function markProvisional(report: Pick<LossValueReportView, 'valuationStatus'> | undefined): boolean {
  return report?.valuationStatus === 'provisional';
}

/** A loss-value response whose "Provisional" mark follows `valuationStatus` (ruling 9); the rest as the server sent it. */
export function withValuationMark<T extends { data: Pick<LossValueReportView, 'valuationStatus'>; isProvisional: boolean }>(response: T | undefined): T | undefined {
  return response && { ...response, isProvisional: markProvisional(response.data) };
}

type ValueGroup = LossValueReportView['groups'][number];

/**
 * The unit rows largest first in the shown currency, rows without a value in it last (UI review 7.6): the server's
 * figures reordered for reading, nothing computed; equal values keep the server's order.
 */
export function rankedByValue(groups: readonly ValueGroup[], currency: string | undefined): ValueGroup[] {
  const amountOf = (group: ValueGroup) => {
    const amount = group.currencies.find((entry) => entry.currency === currency)?.amount ?? null;
    return amount === null ? null : Number(amount);
  };
  return [...groups].sort((a, b) => {
    const [x, y] = [amountOf(a), amountOf(b)];
    if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1;
    return y - x;
  });
}
