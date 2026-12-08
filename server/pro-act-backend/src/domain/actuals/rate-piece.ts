import {
  EngineSample,
  EngineSignal,
  QuantitySegment,
  TimeWindow,
} from './actuals.types';
import { iso } from './coverage';
import { Dec, formatDec, toDec, ZERO } from './decimal';

/** A sample as the integrator sees it: value null when unusable (quality or range). */
export interface RatePoint {
  at: number;
  value: Dec | null;
  reason: 'bad_quality' | 'out_of_range' | null;
}

export interface Piece {
  segment: QuantitySegment;
  amount: Dec;
  reason: RatePoint['reason'];
}

/** A sample with its usable value: the quality policy and the expected range `[min, max]` applied. */
export function ratePointOf(
  sample: EngineSample,
  signal: EngineSignal,
  range: { min: Dec; max: Dec | null },
): RatePoint {
  const usable =
    sample.quality === 'good' ||
    (sample.quality === 'uncertain' && signal.acceptUncertain === true);
  const value = usable ? toDec(sample.value) : null;
  if (!value)
    return { at: sample.at.getTime(), value: null, reason: 'bad_quality' };
  const inRange =
    value.gte(range.min) && (range.max === null || value.lte(range.max));
  return inRange
    ? { at: sample.at.getTime(), value, reason: null }
    : { at: sample.at.getTime(), value: null, reason: 'out_of_range' };
}

/**
 * The piece from `point` to the next sample (or open-ended for the last one) clipped to the window;
 * null when it lies outside. Step uses the point's value; linear needs both ends usable.
 */
export function ratePiece(
  point: RatePoint,
  next: RatePoint | null,
  context: { signal: EngineSignal; window: TimeWindow; timebase: number },
): Piece | null {
  const { signal, window } = context;
  const spanEnd = next ? next.at : Number.POSITIVE_INFINITY;
  const from = Math.max(point.at, window.from.getTime());
  const to = Math.min(spanEnd, window.to.getTime());
  if (from >= to) return null;
  const gap = (next ? next.at : to) - point.at > signal.maxGapSeconds * 1000;
  const linear = signal.interpolation === 'linear';
  const reason = point.reason ?? (linear && next ? next.reason : null);
  if (gap || (linear && !next)) return blank(from, to, 'gap', null);
  if (reason || !point.value) return blank(from, to, 'excluded', reason);
  const amount = linear
    ? trapezoid(point, next as RatePoint, { from, to })
    : point.value.mul(to - from).div(1000);
  return integral(from, to, amount.div(context.timebase));
}

/** Area under the line through two usable samples between `from` and `to` (value × seconds). */
function trapezoid(
  a: RatePoint,
  b: RatePoint,
  clip: { from: number; to: number },
): Dec {
  const at = (t: number): Dec =>
    (a.value as Dec).plus(
      (b.value as Dec)
        .minus(a.value as Dec)
        .mul(t - a.at)
        .div(b.at - a.at),
    );
  return at(clip.from)
    .plus(at(clip.to))
    .div(2)
    .mul(clip.to - clip.from)
    .div(1000);
}

function integral(from: number, to: number, amount: Dec): Piece {
  return {
    segment: {
      from: iso(from),
      to: iso(to),
      kind: 'integral',
      quantity: formatDec(amount),
      basis: 'measured',
    },
    amount,
    reason: null,
  };
}

function blank(
  from: number,
  to: number,
  kind: 'gap' | 'excluded',
  reason: RatePoint['reason'],
): Piece {
  return {
    segment: {
      from: iso(from),
      to: iso(to),
      kind,
      quantity: null,
      basis: null,
    },
    amount: ZERO,
    reason,
  };
}
