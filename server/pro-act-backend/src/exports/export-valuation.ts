import { Decimal } from 'decimal.js';
import { Dec } from '../domain/actuals/decimal';
import {
  onlyReported,
  REPORTING_MINOR_UNITS,
} from '../domain/valuation/reporting-currency';
import { UNVALUED } from '../reconciliation/period-approval-event';
import { ReviewedValuation } from '../reconciliation/reviewed-valuation';
import { CsvValue } from './csv';

/**
 * Valuation columns of both reports (decision 11, USD only): the default view, the USD value, its status and
 * reason. Amounts are rounded to cents here only (presentation); totals were computed from unrounded values.
 */
export const VALUATION_COLUMNS = [
  'valuation_view',
  'value_usd',
  'valuation_status',
  'valuation_reason',
];

export const VALUATION_HEADER =
  'per row (valuation_view, value_usd, valuation_status, valuation_reason); USD rounded to 2 decimals for presentation, totals computed from unrounded values';

/**
 * Presentation rounding of a stored 8-dp USD amount: half-even to cents, fixed digits (`1234.5` → `1234.50`,
 * `0.125` → `0.12`); null stays empty.
 */
export function presentMoney(amount: string | null): string | null {
  if (amount === null) return null;
  return new Dec(amount)
    .toDecimalPlaces(REPORTING_MINOR_UNITS, Decimal.ROUND_HALF_EVEN)
    .toFixed(REPORTING_MINOR_UNITS);
}

/** Snapshots approved before plan 2.6 (or of runs without a valuation context) are unvalued. */
export function unvaluedCells(): CsvValue[] {
  return [null, null, UNVALUED.status, UNVALUED.reason];
}

/** The USD amount of a stored per-currency list (a snapshot approved before USD only may list IRR first). */
const usdCell = (
  amounts: ReadonlyArray<{ currency: string; amount: string | null }>,
): CsvValue => presentMoney(onlyReported(amounts)[0]?.amount ?? null);

/**
 * A stored list that held amounts, none of them in USD (an IRR-only snapshot approved before USD only): not
 * valued, as the PDF prints it — never `valued` with an empty value.
 */
const notValuedCells = (view: string): CsvValue[] => [
  view,
  null,
  'unvalued',
  'not_valued',
];

const reasonCell = (reasons: ReadonlyArray<string | null>): CsvValue => {
  const unique = [...new Set(reasons.filter(Boolean))].sort();
  return unique.length > 0 ? unique.join(';') : null;
};

/** Cells of a period-summary row: the slice's USD loss value in the default view. */
export function sliceValuationCells(
  valuation: ReviewedValuation | undefined,
  sliceId: string,
): CsvValue[] {
  if (!valuation) return unvaluedCells();
  const stored = valuation.slices.filter(
    (s) => s.sliceId === sliceId && s.view === valuation.defaultView,
  );
  const totals = onlyReported(stored);
  if (stored.length > 0 && totals.length === 0) {
    return notValuedCells(valuation.defaultView);
  }
  if (totals.length === 0) {
    return [valuation.defaultView, null, 'valued', null];
  }
  const status = totals.every((t) => t.status === 'valued')
    ? 'valued'
    : totals.every((t) => t.status === 'unvalued')
      ? 'unvalued'
      : 'mixed';
  return [
    valuation.defaultView,
    usdCell(totals),
    status,
    reasonCell(totals.flatMap((t) => t.reasons)),
  ];
}

/** Cells of a loss-line row (candidate or own line) in the default view, USD only. */
export function lineValuationCells(
  valuation: ReviewedValuation | undefined,
  line: { source: 'candidate' | 'line'; id: string },
): CsvValue[] {
  if (!valuation) return unvaluedCells();
  const found = valuation.lines.find(
    (l) => l.source === line.source && l.id === line.id,
  );
  const view = found?.views.find((v) => v.view === valuation.defaultView);
  const amounts = view ? onlyReported(view.amounts) : [];
  if (!view || (view.amounts.length > 0 && amounts.length === 0)) {
    return notValuedCells(valuation.defaultView);
  }
  return [
    valuation.defaultView,
    usdCell(amounts),
    view.status,
    reasonCell([view.reason, ...amounts.map((a) => a.reason)]),
  ];
}
