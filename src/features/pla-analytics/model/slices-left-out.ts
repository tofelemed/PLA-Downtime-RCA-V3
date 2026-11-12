import type { ReconciliationTrendBucketView } from '@/api/v2/types/pla-analytics';
import { formatNumber } from '@/features/ux-kit/format/decimal';
import { pluralNoun } from '@/features/ux-kit/format/plural';
import type { DigitSystem } from '@/lib/dates';

const REASON = '(target or actual unknown)';

/**
 * The slices a trend's figures leave out (page 4 ruling 7, pla-sme invariant 11), for the card's one warning note:
 * from the server's window totals that carry a unit of measure, per unit when there are several ("4 in t, 1 in m³"),
 * never summed across units; null when none. The total without a unit holds the periods with no calculation,
 * which the note already counts as missing.
 */
export function slicesLeftOutText(totals: ReadonlyArray<Pick<ReconciliationTrendBucketView, 'uom' | 'excludedSlices'>>, digits?: DigitSystem): string | null {
  const rows = totals.filter((row) => row.uom !== null && row.excludedSlices > 0);
  if (rows.length === 0) return null;
  const count = (value: number) => formatNumber(value, 0, digits);
  if (rows.length === 1) return `${count(rows[0].excludedSlices)} ${pluralNoun(rows[0].excludedSlices, 'product part of a period', 'product parts of periods')} left out ${REASON}`;
  return `product parts of periods left out ${REASON}: ${rows.map((row) => `${count(row.excludedSlices)} in ${row.uom}`).join(', ')}`;
}
