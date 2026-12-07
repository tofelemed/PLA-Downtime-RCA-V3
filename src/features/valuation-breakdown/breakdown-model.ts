import type { EconomicComponentGroupView, EconomicComponentValueView } from '@/api/v2/types/period-overview';
import { USD_DIGITS } from '@/features/ux-kit/format/money-format';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { valuationReasonLabel } from '@/features/plan-dashboard/model/display';
import { ECONOMIC_COMPONENT_LABELS, humanize } from '@/features/ux-kit/labels';
import type { DigitSystem } from '@/lib/dates';

/** One row of the economic breakdown in US dollars (owner decision 9). */
export interface BreakdownRow {
  key: string;
  label: string;
  value: EconomicComponentValueView | null;
  quantities: EconomicComponentGroupView['quantities'];
}

export const componentLabel = (key: string) => ECONOMIC_COMPONENT_LABELS[key] ?? humanize(key);

/** The rows in the server's order, each with its entry in `currency` (none when the server has none). */
export function breakdownRows(groups: readonly EconomicComponentGroupView[], currency: string): BreakdownRow[] {
  return groups.map((group) => ({
    key: group.key,
    label: componentLabel(group.key),
    value: group.currencies.find((c) => c.currency === currency) ?? null,
    quantities: group.quantities,
  }));
}

/** The key of the server's "Not valued" part: its name already says it, so its value cell reads "—". */
export const UNVALUED_PART = 'unvalued';

/**
 * A part's value under a heading that names the currency ("Value (USD)", page 7 ruling 14): the figure alone; "Not valued"
 * when the amount is missing (its reasons are in Notes, once); "—" for the "Not valued" part and when no entry exists in
 * the shown currency. Never 0.
 */
export function breakdownFigure(row: { key: string; value: Pick<EconomicComponentValueView, 'amount' | 'currency'> | null }, digits?: DigitSystem): string {
  if (!row.value || row.key === UNVALUED_PART) return '—';
  if (row.value.amount === null) return 'Not valued';
  return formatDecimal(row.value.amount, USD_DIGITS, digits);
}

/** Status words shown with a value: partly valued (USD only: no exchange-rate word). */
export function breakdownStatus(value: { status: string } | null): string | null {
  return value?.status === 'mixed' ? 'partly valued' : null;
}

/** The Notes of a part: its status words, then the reasons a value is missing, each once (a stored provisional-rate reason is not shown). */
export function breakdownNotes(value: Pick<EconomicComponentValueView, 'status' | 'reasons'> | null): string {
  const reasons = (value?.reasons ?? []).filter((reason) => reason !== 'fx_rate_provisional').map(valuationReasonLabel);
  return [breakdownStatus(value), ...reasons].filter(Boolean).join(' · ');
}
