import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { sharedValueOf } from '@/features/ux-kit/data-table';

type RegimeRow = Pick<PeriodSummaryView, 'isDayGrain' | 'lossBasis'>;

/** "Shift" or "Day" (the whole operational day): how the period is accounted. */
export const grainText = (row: Pick<PeriodSummaryView, 'isDayGrain'>) => (row.isDayGrain ? 'Day' : 'Shift');

/** "Declared" (OT declares the target and shortfall) or "Computed"; "—" before the period's first calculation. */
export function basisText(row: Pick<PeriodSummaryView, 'lossBasis'>): string {
  if (row.lossBasis === 'declared') return 'Declared';
  if (row.lossBasis === 'computed') return 'Computed';
  return '—';
}

/** What every listed row shares: its words, once in the card head; null when rows differ (then a column says it per row). */
export interface RegisterRegime {
  grain: string | null;
  basis: string | null;
}

/**
 * The listed rows' grain and basis (SME S7, a window can mix regimes across a cadence switch): said once when every row
 * shares it, else per row in its own column. A period not calculated yet has no basis: it neither shares nor breaks
 * the others' basis, and a basis missing on every row is not said at all.
 */
export function registerRegime(rows: readonly RegimeRow[]): RegisterRegime {
  if (rows.length === 0) return { grain: '', basis: '' };
  const calculated = rows.filter((row) => basisText(row) !== '—');
  const basis = calculated.length ? (sharedValueOf(calculated, basisText) ?? null) : '';
  return { grain: sharedValueOf(rows, grainText) ?? null, basis };
}
