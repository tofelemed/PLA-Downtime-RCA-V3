import { EngineSample, EngineSignal } from './actuals.types';
import { Dec, toDec } from './decimal';

/** A usable counter reading (epoch ms). */
export interface Reading {
  at: number;
  value: Dec;
}

/**
 * A point of the counter path inside the window: a reading, a step-held boundary value or a linearly
 * interpolated boundary value. `firstReading`/`lastReading` are the times of the readings it is derived
 * from, so gaps are measured between real readings.
 */
export interface CounterPoint {
  at: number;
  value: Dec;
  estimated: boolean;
  firstReading: number;
  lastReading: number;
}

/** The reading of a sample the quality policy allows (good; uncertain only when accepted); null otherwise. */
export function usableReading(
  sample: EngineSample,
  signal: EngineSignal,
): Reading | null {
  const usable =
    sample.quality === 'good' ||
    (sample.quality === 'uncertain' && signal.acceptUncertain === true);
  const value = usable ? toDec(sample.value) : null;
  return value ? { at: sample.at.getTime(), value } : null;
}

/**
 * The counter value at instant `t` when no reading falls on it: by the signal's interpolation, the last
 * reading before `t` held (step) or the value between the neighbouring readings (linear, only when nothing
 * dropped in between). Null when no credible value exists within `maxGapSeconds`.
 */
export function boundaryValue(
  around: { before: Reading | undefined; after: Reading | undefined },
  t: number,
  signal: EngineSignal,
): CounterPoint | null {
  const { before, after } = around;
  const maxGapMs = signal.maxGapSeconds * 1000;
  if (signal.interpolation === 'step') {
    if (!before || t - before.at > maxGapMs) return null;
    return { ...readingPoint(before), at: t };
  }
  if (!before || !after || after.at - before.at > maxGapMs) return null;
  if (after.value.lt(before.value)) return null;
  const fraction = new Dec(t - before.at).div(after.at - before.at);
  return {
    at: t,
    value: before.value.plus(after.value.minus(before.value).mul(fraction)),
    estimated: true,
    firstReading: before.at,
    lastReading: after.at,
  };
}

export function readingPoint(reading: Reading): CounterPoint {
  return {
    at: reading.at,
    value: reading.value,
    estimated: false,
    firstReading: reading.at,
    lastReading: reading.at,
  };
}
