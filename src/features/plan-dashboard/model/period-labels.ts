import type { DeclaredFigureView, DeclaredTargetView } from '@/api/v2/types/reconciliation';

/** A server decimal in the plant's digits (`useNumberFormat().decimal`). */
type Decimal = (value: string | null | undefined) => string;

const quantityText = (figure: DeclaredFigureView, decimal: Decimal) => `${decimal(figure.value)}${figure.uom ? ` ${figure.uom}` : ''}`;

/**
 * The target label of a period without a plan (owner P02: the no-plan note becomes one label): "OT target 336 t" — the
 * figure the shown revision's run took from the OT feed —, "No OT target" when the feed declared none, "No plan" when
 * the run read no OT target at all. Never a 0 for a missing figure.
 */
export function declaredTargetText(target: DeclaredTargetView | null, decimal: Decimal): string {
  if (!target) return 'No plan';
  return target.value === null ? 'No OT target' : `OT target ${quantityText(target, decimal)}`;
}

/** The page head's one "!" (owner P02): OT declared another figure after the run, stated and never swapped in. */
export function liveTargetText(live: DeclaredFigureView, decimal: Decimal): string {
  const what = live.value === null ? 'OT now declares no planned figure' : `OT has since declared ${quantityText(live, decimal)}`;
  return `${what}: recompute to apply.`;
}
