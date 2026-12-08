import {
  EngineException,
  EngineSignal,
  QuantitySegment,
} from './actuals.types';
import { iso } from './coverage';
import type { CounterOptions } from './counter-delta';
import { CounterPoint } from './counter-points';
import { Dec, formatDec, timebaseSeconds, toDec, ZERO } from './decimal';

export type Step = { segment: QuantitySegment; exception?: EngineException };

/** One step between consecutive points. */
export function counterStep(
  a: CounterPoint,
  b: CounterPoint,
  signal: EngineSignal,
  options: CounterOptions,
): Step {
  const delta = b.value.minus(a.value);
  const basis: QuantitySegment['basis'] =
    a.estimated || b.estimated ? 'estimated' : 'measured';
  const gap = b.firstReading - a.lastReading > signal.maxGapSeconds * 1000;
  const piece = (
    kind: QuantitySegment['kind'],
    quantity: Dec | null,
  ): QuantitySegment => ({
    from: iso(a.at),
    to: iso(b.at),
    kind,
    quantity: quantity === null ? null : formatDec(quantity),
    basis: quantity === null ? null : basis,
  });
  if (delta.gte(0) && !gap) return { segment: piece('delta', delta) };
  if (delta.gte(0)) {
    return {
      segment: piece('gap', null),
      exception: gapException(a, b, delta),
    };
  }
  return dropStep(a, b, { signal, options, gap, piece });
}

/** A drop between two points: reset, rollover or unresolved. */
function dropStep(
  a: CounterPoint,
  b: CounterPoint,
  context: {
    signal: EngineSignal;
    options: CounterOptions;
    gap: boolean;
    piece: (kind: QuantitySegment['kind'], q: Dec | null) => QuantitySegment;
  },
): Step {
  const { signal, gap, piece } = context;
  const policy = signal.resetPolicy ?? 'none';
  if (policy === 'known_instant' && !gap) {
    const reset = (context.options.resets ?? []).find(
      (instant) => instant.getTime() > a.at && instant.getTime() <= b.at,
    );
    if (reset) return { segment: piece('reset', ZERO) };
  }
  const modulus = toDec(signal.rolloverModulus);
  if (policy === 'detect_drop' && modulus && !gap) {
    return rolloverStep(a, b, { signal, modulus, piece });
  }
  return {
    segment: piece('unresolved', null),
    exception: {
      code: 'reset_unresolved',
      from: iso(a.at),
      to: iso(b.at),
      detail: {
        before: formatDec(a.value),
        after: formatDec(b.value),
        resetPolicy: policy,
        reason: unresolvedReason(policy, Boolean(modulus), gap),
      },
    },
  };
}

/** `M − a + b` when both readings are below the modulus and the implied rate is credible (T26). */
function rolloverStep(
  a: CounterPoint,
  b: CounterPoint,
  context: {
    signal: EngineSignal;
    modulus: Dec;
    piece: (kind: QuantitySegment['kind'], q: Dec | null) => QuantitySegment;
  },
): Step {
  const { signal, modulus, piece } = context;
  const quantity = modulus.minus(a.value).plus(b.value);
  const rate = impliedRate(quantity, b.at - a.at, signal);
  const limit = toDec(signal.expectedMax);
  const outside = a.value.gte(modulus) || b.value.gte(modulus);
  if (!outside && (limit === null || rate.lte(limit))) {
    return { segment: piece('rollover', quantity) };
  }
  return {
    segment: piece('unresolved', null),
    exception: {
      code: outside ? 'reset_unresolved' : 'rate_implausible',
      from: iso(a.at),
      to: iso(b.at),
      detail: {
        before: formatDec(a.value),
        after: formatDec(b.value),
        modulus: formatDec(modulus),
        impliedRate: formatDec(rate),
        perTimebase: signal.rateTimebase ?? 's',
        expectedMax: limit === null ? null : formatDec(limit),
      },
    },
  };
}

/** Increase per `rateTimebase` (seconds when none is configured). */
export function impliedRate(
  quantity: Dec,
  spanMs: number,
  signal: EngineSignal,
): Dec {
  const seconds = timebaseSeconds(signal.rateTimebase ?? 's');
  return spanMs > 0 ? quantity.mul(seconds).mul(1000).div(spanMs) : quantity;
}

function unresolvedReason(
  policy: string,
  hasModulus: boolean,
  gap: boolean,
): string {
  if (gap) return 'drop across a gap longer than maxGapSeconds';
  if (policy === 'known_instant')
    return 'no known reset instant between the readings';
  if (policy === 'detect_drop' && !hasModulus) return 'no rollover modulus';
  return 'counter dropped and the reset policy does not allow resets';
}

function gapException(
  a: CounterPoint,
  b: CounterPoint,
  delta: Dec,
): EngineException {
  return {
    code: 'gap',
    from: iso(a.at),
    to: iso(b.at),
    detail: { uncountedDelta: formatDec(delta) },
  };
}
