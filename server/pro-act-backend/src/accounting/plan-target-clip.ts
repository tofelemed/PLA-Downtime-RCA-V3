import { Dec } from '../domain/actuals/decimal';
import { sliceTarget } from '../domain/accounting/slice-target';
import type { BoundedInterval } from '../domain/time/interval-algebra';

/**
 * B29 / T3b.2 (5.3b): the part of a plan leaf's target a slice window carries — target × overlap ÷ leaf duration;
 * 0 without overlap. A slice cut by a grade change carries only its share of the leaf, so the plan target is never
 * counted twice across the slices of one leaf.
 */
export function clipLeafTarget(
  leafTarget: Dec,
  leafWindow: BoundedInterval,
  sliceWindow: BoundedInterval,
): Dec {
  return new Dec(sliceTarget(leafTarget.toString(), leafWindow, sliceWindow));
}
