import { Dec } from '../../../../../domain/actuals/decimal';
import {
  MAX_REASON_WEIGHTS,
  ReasonWeight,
  WEIGHT_SCALE,
} from '../../../../../domain/events/reason-weights';

/** One item of a PLA reason split as the handler reads it: a quantity (shortfall unit) or a share, never both. */
export interface ReasonSplitItem {
  reasonCode: string;
  quantity: number | null;
  share: number | null;
}

export type ReasonSplitResult =
  | { kind: 'weights'; weights: ReasonWeight[] }
  | { kind: 'partial' }
  | { kind: 'invalid'; reason: string };

/** How far a sum may sit from the whole and still be the whole (numeric scale 8). */
const TOLERANCE = new Dec('1e-8');

type Basis = 'quantity' | 'share';

const basisOf = (item: ReasonSplitItem): Basis | null => {
  if (item.quantity !== null && item.share === null) return 'quantity';
  if (item.share !== null && item.quantity === null) return 'share';
  return null;
};

const valueOf = (item: ReasonSplitItem): Dec =>
  new Dec(item.quantity ?? item.share ?? 0);

/** Why the split cannot be applied at all, or null. */
function structureError(split: readonly ReasonSplitItem[]): string | null {
  if (split.length > MAX_REASON_WEIGHTS) {
    return `More than ${MAX_REASON_WEIGHTS} reasons in the split`;
  }
  const basis = basisOf(split[0]);
  if (!basis || split.some((item) => basisOf(item) !== basis)) {
    return 'Give every reason either a quantity or a share, the same for all reasons';
  }
  if (
    split.some((item) => !valueOf(item).isPositive() || valueOf(item).isZero())
  ) {
    return 'Every reason needs a quantity or share above zero';
  }
  const codes = split.map((item) => item.reasonCode.toLowerCase());
  if (new Set(codes).size !== codes.length) {
    return 'A reason is listed more than once';
  }
  return null;
}

/** Why two delivered codes are one reason after the alias and the code library, or null. */
function sameReasonError(
  split: readonly ReasonSplitItem[],
  resolved: ReadonlyMap<string, string | null>,
): string | null {
  const seen = new Map<string, string>();
  for (const item of split) {
    const id = resolved.get(item.reasonCode);
    if (!id) continue;
    const first = seen.get(id);
    if (first) {
      return `Reasons ${first} and ${item.reasonCode} are the same reason`;
    }
    seen.set(id, item.reasonCode);
  }
  return null;
}

/** The whole the split shares out: the shortfall for quantities, 1 for shares; null when it cannot be split. */
function wholeOf(basis: Basis, shortfall: number): Dec | null {
  if (basis === 'share') return new Dec(1);
  const whole = new Dec(shortfall);
  return whole.isPositive() && !whole.isZero() ? whole : null;
}

/** Weights at 8 places in the split's order; the last takes the remainder, so they sum to exactly 1. */
function weightsOf(
  split: readonly ReasonSplitItem[],
  whole: Dec,
  resolved: ReadonlyMap<string, string | null>,
): ReasonWeight[] {
  let taken = new Dec(0);
  return split.map((item, index) => {
    const weight =
      index === split.length - 1
        ? new Dec(1).minus(taken)
        : valueOf(item)
            .dividedBy(whole)
            .toDecimalPlaces(WEIGHT_SCALE, Dec.ROUND_HALF_UP);
    taken = taken.plus(weight);
    return {
      reasonCodeId: resolved.get(item.reasonCode) as string,
      weight: weight.toFixed(WEIGHT_SCALE),
    };
  });
}

/**
 * The reason weights of a PLA split (06 §3.1, P3-6), in 8-decimal fixed point (binary floats miss decimal sums:
 * 11.7 + 1.1 = 12.799999999999999). Mixed quantity / share items, a non-positive or repeated item (also two codes
 * that resolve to one reason), more than
 * `MAX_REASON_WEIGHTS` reasons, or a sum above the whole by more than 1e-8 → invalid; any code unresolved, or a sum
 * below the whole by more than 1e-8 → partial (the event stays uncoded, the split kept as a source fact); else the
 * weights.
 */
export function reasonWeightsOf(
  split: readonly ReasonSplitItem[],
  shortfall: number,
  resolved: ReadonlyMap<string, string | null>,
): ReasonSplitResult {
  if (split.length === 0) return { kind: 'partial' };
  const error = structureError(split) ?? sameReasonError(split, resolved);
  if (error) return { kind: 'invalid', reason: error };
  const basis = basisOf(split[0]) as Basis;
  const whole = wholeOf(basis, shortfall);
  if (!whole) {
    return {
      kind: 'invalid',
      reason: 'A quantity split needs a shortfall above zero',
    };
  }
  const sum = split.reduce(
    (total, item) => total.plus(valueOf(item)),
    new Dec(0),
  );
  if (sum.minus(whole).greaterThan(TOLERANCE)) {
    return {
      kind: 'invalid',
      reason: `The split (${sum.toString()}) is more than the whole (${whole.toString()})`,
    };
  }
  const unresolved = split.some((item) => !resolved.get(item.reasonCode));
  if (unresolved || whole.minus(sum).greaterThan(TOLERANCE)) {
    return { kind: 'partial' };
  }
  return { kind: 'weights', weights: weightsOf(split, whole, resolved) };
}
