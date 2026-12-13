import type { To } from 'react-router-dom';
import type { CurrencyValueView, EconomicComponentGroupView, LossValueReportView } from '@/api/v2/types/period-overview';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { breakdownRows, componentLabel } from '@/features/valuation-breakdown/breakdown-model';
import type { AnalyticsScope } from './analytics-scope';
import { notValuedReason } from './display';
import { lossEventsLink, reconciliationLink } from './links';
import { withPeriodList } from './period-list';
import { economicComponentLink, rankedByValue, valueUnitLink } from './valuation-card';

/** One row of a valuation table (a unit, or an economic part): its name, its US dollar entry and where it leads. */
export interface ValuationRow {
  key: string;
  label: string;
  /** the server's USD entry; null when it has none (shown "—", never 0) */
  value: CurrencyValueView | null;
  quantities?: EconomicComponentGroupView['quantities'];
  to: To | null;
}

/** One drawn bar: the server amount as a number for its length only (never printed), the row's name and drill. */
export interface ValuationBar {
  key: string;
  name: string;
  size: number;
  row: ValuationRow;
}

/** The most bars drawn; the table beside the chart lists every row. */
export const VALUATION_BARS = 10;

const usdOf = (entries: readonly CurrencyValueView[]) => entries.find((entry) => entry.currency === REPORTING_CURRENCY) ?? null;

/** The unit rows largest first (UI review 7.6, the server's figures reordered), each opening its loss events (ruling 11). */
export function unitRows(report: Pick<LossValueReportView, 'groups'>, scope: AnalyticsScope, unitName: (id: string) => string): ValuationRow[] {
  const link = valueUnitLink(scope);
  return rankedByValue(report.groups, REPORTING_CURRENCY).map((group) => ({ key: group.key, label: unitName(group.key), value: usdOf(group.currencies), to: link(group.key) }));
}

/** The economic parts in the server's order, each leading where `economicComponentLink` says (ruling 12). */
export function componentRows(components: readonly EconomicComponentGroupView[], scope: AnalyticsScope): ValuationRow[] {
  const link = economicComponentLink(scope);
  return breakdownRows(components, REPORTING_CURRENCY).map((row) => ({ key: row.key, label: componentLabel(row.key), value: row.value, quantities: row.quantities, to: link(row.key) }));
}

const drawable = (amount: string | null | undefined): amount is string => typeof amount === 'string' && !amount.startsWith('-') && !/^0(\.0*)?$/.test(amount);

/**
 * The bars of the chart: rows with a positive amount, largest first, at most ten. Not valued, zero and negative rows
 * (salvage) are not drawn; the table lists them. Nothing is computed: the server amounts are only ordered.
 */
export function valuationBars(rows: readonly ValuationRow[]): ValuationBar[] {
  return rows
    .flatMap((row) => (drawable(row.value?.amount) ? [{ key: row.key, name: row.label, size: Number(row.value?.amount), row }] : []))
    .sort((a, b) => b.size - a.size)
    .slice(0, VALUATION_BARS);
}

/** "Not valued (reason)" for a KPI's hover when the total has no amount (pla-sme §3.7: never 0); null when valued. */
export function notValuedText(value: CurrencyValueView | null): string | null {
  if (!value || value.amount !== null) return null;
  return `Not valued (${notValuedReason(value.reasons)})`;
}

/** Every loss line of the scope (every unit, every component): the records behind the total. */
export const totalLink = (scope: AnalyticsScope): To => lossEventsLink(scope, { eventOee: 'all' });

/** The periods of the scope (Reconciliation & data quality), and the approved ones as its period list. */
export const periodsLink = (scope: AnalyticsScope): To => reconciliationLink(scope);

export function approvedPeriodsLink(scope: AnalyticsScope): To {
  const base = reconciliationLink(scope);
  if (typeof base === 'string') return base;
  return { ...base, search: withPeriodList(new URLSearchParams(base.search ?? ''), 'approved') };
}

/**
 * The total's unvalued loss entries, one per unit of measure, with a non-zero figure in the shown measure (quantity, or
 * seconds on the operational cost view); the first entry when every one is zero, so the card shows the server's 0.
 */
export function unvaluedEntries(total: Pick<LossValueReportView['total'], 'unvalued'>, measure: 'quantity' | 'seconds' = 'quantity'): LossValueReportView['total']['unvalued'] {
  const shown = total.unvalued.filter((entry) => !/^0(\.0*)?$/.test(entry[measure]));
  return shown.length > 0 ? shown : total.unvalued.slice(0, 1);
}

/** Nothing in this view is valued (e.g. no standard cost in the policy): the card says so beside its title (ruling 10). */
export const nothingValued = (report: Pick<LossValueReportView, 'total'> | undefined): boolean =>
  report !== undefined && report.total.currencies.length > 0 && report.total.currencies.every((entry) => entry.status === 'unvalued');

/** The KPI hover lines (owner 12 Dec: the meaning on hover, no text on the card). */
export const VALUATION_KPI_CAPTIONS = {
  total: 'The loss lines of the counted units, priced in this view, in USD.',
  unvalued: 'Lost quantity with no approved price, policy or demand status: not in the loss value.',
  unvaluedTime: 'Lost time with no approved cost per hour: not in the loss value.',
  periods: 'Accounting periods whose start falls in the window.',
  approved: 'Periods with an approved revision: their values stay as stored at approval.',
} as const;
