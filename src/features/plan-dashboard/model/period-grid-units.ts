import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import type { DigitSystem } from '@/lib/dates';

const hasFigures = (row: PeriodSummaryView) => {
  const plan = row.plan;
  return Boolean(plan && [plan.target, plan.actual, plan.gap, plan.attributed, plan.residual].some((value) => value !== null && value !== undefined));
};

/** The one unit of every row with figures, for the column headings (ruling 11); null when rows differ or one has none. */
export function sharedUom(rows: readonly PeriodSummaryView[]): string | null {
  const units = rows.filter(hasFigures).map((row) => row.plan?.uom ?? null);
  const first = units[0] ?? null;
  return first !== null && units.every((uom) => uom === first) ? first : null;
}

/** A server figure as text, with its unit only when the heading does not carry it; "—" when there is none. */
export function figureText(value: string | null | undefined, uom: string | null | undefined, digits: DigitSystem): string {
  if (value === null || value === undefined) return '—';
  return `${formatDecimal(value, 2, digits)}${uom ? ` ${uom}` : ''}`;
}
