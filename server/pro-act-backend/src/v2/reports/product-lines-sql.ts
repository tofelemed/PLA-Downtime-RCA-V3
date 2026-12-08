import { PeriodSelection } from './report-scope';

/** The products whose lines a PLA report keeps ($5 selection jsonb, `lineProductIds`; see `lineProductScope`). */
export const PRODUCT_SELECTION = `$5::jsonb->'lineProductIds'`;

/**
 * F11 (5.8): a product filter keeps only the lines of that product. A line (or valuation total) of `alias` counts
 * when its own slice ran a selected product; every line counts when no product is selected. The slice is read as
 * stored, superseded or not: an approved line keeps the slice it was booked on (T8.2).
 */
export function productLines(alias: string): string {
  return `(NOT ($5::jsonb ? 'lineProductIds') OR EXISTS (
    SELECT 1 FROM "period_product_slices" ps
     WHERE ps."id" = ${alias}."slice_id"
       AND ps."product_id"::text IN (SELECT jsonb_array_elements_text(${PRODUCT_SELECTION}))))`;
}

/**
 * The scope of a PLA line report (loss tree, loss value, bad actors): the requested products filter the lines, not
 * the periods. SHOWN's period filter reads current slices only, which would drop a period whose approved lines sit
 * on a slice superseded since (T8.2); a period without lines of the product adds nothing anyway.
 */
export function lineProductScope<T extends { selection?: PeriodSelection }>(
  scope: T,
): T {
  const selection = scope.selection;
  if (!selection?.productIds) return scope;
  const lineSelection: PeriodSelection = { ...selection };
  delete lineSelection.productIds;
  lineSelection.lineProductIds = selection.productIds;
  return { ...scope, selection: lineSelection };
}

/** P5 review I2: what a line report's period counts mean under a product filter. */
export const LINE_PERIOD_COUNTS_DOC =
  'With `productIds`: every period of the window (of every product), not only those that ran the selected products';

/**
 * P5 review I2 (5.8 ruling): a PLA line report filters lines, not periods, so with a product filter its `periods` and
 * `approvedPeriods` count every period of the window (`lines`); null without one.
 */
export function lineFilterBasisOf(scope: {
  selection?: PeriodSelection;
}): 'lines' | null {
  return scope.selection?.lineProductIds?.length ? 'lines' : null;
}

/**
 * Downtime is stored per period, not per product: with a product filter its durations count the whole periods
 * that ran the product (`period`); null without one.
 */
export function productFilterBasisOf(scope: {
  selection?: PeriodSelection;
}): 'period' | null {
  return scope.selection?.productIds?.length ? 'period' : null;
}
