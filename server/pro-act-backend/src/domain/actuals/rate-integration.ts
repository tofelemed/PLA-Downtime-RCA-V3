import { rateQuantityUnit } from './rate-quantity-unit';
import {
  EngineException,
  EngineSample,
  EngineSignal,
  QuantityMethod,
  QuantityResult,
  RateTimebase,
  TimeWindow,
} from './actuals.types';
import {
  coverageFromSpans,
  refusedResult,
  resultOf,
  windowProblem,
} from './coverage';
import { Dec, timebaseSeconds, toDec, ZERO } from './decimal';
import { ProvenanceRuns } from './provenance-runs';
import { assertTimeOrder, foldAll, QuantityFold } from './quantity-fold';
import { Piece, ratePiece, RatePoint, ratePointOf } from './rate-piece';

/**
 * Rate integration over `[from, to)` (ACT04, PI09, T25): `Σ value × Δt / timebaseSeconds`, step (a value
 * holds until the next sample) or linear (trapezoids between consecutive samples) by the signal's
 * interpolation. A piece between samples further apart than `maxGapSeconds` is missing; a piece whose
 * sample is bad (or, by the quality policy, uncertain) or outside the expected range — negative rates by
 * default — is excluded and reported. The method and the timebase conversion are part of the result.
 * Provenance is run-length (`ProvenanceRuns`, I08).
 */
export function integrateRate(
  samples: EngineSample[],
  signal: EngineSignal,
  window: TimeWindow,
): QuantityResult {
  return foldAll(rateFold(signal, window), samples);
}

/**
 * A rate fold: `pushPoint` takes a sample already read by `ratePointOf` with `rateRange(signal)`, so several windows
 * of one signal parse each sample once (I08 review).
 */
export interface RateFold extends QuantityFold {
  pushPoint(point: RatePoint): void;
}

/** The expected range a rate sample is checked against (negative rates excluded by default). */
export function rateRange(signal: EngineSignal): { min: Dec; max: Dec | null } {
  return {
    min: toDec(signal.expectedMin) ?? ZERO,
    max: toDec(signal.expectedMax),
  };
}

/** `integrateRate` fed sample by sample in time order (I08: paged quantification). */
export function rateFold(signal: EngineSignal, window: TimeWindow): RateFold {
  const method = rateMethod(signal);
  const refused = rateRefusal(signal, window);
  if (refused) {
    return {
      push: () => undefined,
      pushPoint: () => undefined,
      finish: () => refusedResult(window, method, refused),
      provenance: () => null,
    };
  }
  return new RateIntegral(signal, window, method);
}

/**
 * The integral of one window as samples arrive: each sample closes the piece of the previous one; the last
 * sample's piece is open-ended (step) or missing (linear). The quantity is the running sum of the unrounded
 * piece amounts in sample order, as in the whole-array path.
 */
class RateIntegral implements RateFold {
  private readonly runs = new ProvenanceRuns();
  private readonly range: { min: Dec; max: Dec | null };
  private readonly timebase: number;
  private lastAt = Number.NEGATIVE_INFINITY;
  private previous: RatePoint | null = null;
  private observed = 0;
  private sum: Dec = ZERO;

  constructor(
    private readonly signal: EngineSignal,
    private readonly window: TimeWindow,
    private readonly method: QuantityMethod,
  ) {
    this.range = rateRange(signal);
    this.timebase = timebaseSeconds(signal.rateTimebase as RateTimebase);
  }

  push(sample: EngineSample): void {
    this.pushPoint(ratePointOf(sample, this.signal, this.range));
  }

  pushPoint(point: RatePoint): void {
    this.lastAt = assertTimeOrder(this.lastAt, point.at);
    if (this.previous) this.close(this.previous, point);
    this.previous = point;
  }

  private close(point: RatePoint, next: RatePoint | null): void {
    const piece: Piece | null = ratePiece(point, next, {
      signal: this.signal,
      window: this.window,
      timebase: this.timebase,
    });
    if (!piece) return;
    this.runs.addSegment(piece.segment);
    if (piece.segment.kind === 'integral') {
      this.observed += 1;
      this.sum = this.sum.plus(piece.amount);
      return;
    }
    this.runs.addException({
      code: piece.reason ?? 'gap',
      from: piece.segment.from,
      to: piece.segment.to,
    });
  }

  finish(): QuantityResult {
    if (this.previous) this.close(this.previous, null);
    this.previous = null;
    const exceptions = [...this.runs.exceptions];
    if (this.observed === 0) exceptions.push({ code: 'no_data' });
    return resultOf({
      window: this.window,
      quantity: this.observed === 0 ? null : this.sum,
      method: this.method,
      segments: this.runs.segments,
      exceptions,
      coverage: coverageFromSpans(this.window, this.runs.totals.spans()),
    });
  }

  provenance(): ProvenanceRuns {
    return this.runs;
  }
}

function rateMethod(signal: EngineSignal): QuantityMethod {
  const timebase = signal.rateTimebase ?? null;
  return {
    name: `rate_integration/${signal.interpolation}`,
    interpolation: signal.interpolation,
    timebase,
    timebaseSeconds: timebase ? timebaseSeconds(timebase) : null,
    uom: rateQuantityUnit(signal.canonicalUom, signal.rateTimebase).uom,
  };
}

function rateRefusal(
  signal: EngineSignal,
  window: TimeWindow,
): EngineException | null {
  const problem = windowProblem(window);
  if (problem) return problem;
  if (signal.semanticType !== 'rate') {
    return {
      code: 'wrong_semantic_type',
      detail: { expected: 'rate', actual: signal.semanticType },
    };
  }
  if (!rateQuantityUnit(signal.canonicalUom, signal.rateTimebase).matches)
    return {
      code: 'rate_uom_timebase_mismatch',
      detail: { uom: signal.canonicalUom, timebase: signal.rateTimebase },
    };
  if (signal.rateTimebase) return null;
  return {
    code: 'missing_timebase',
    detail: { reason: 'rate signals need rateTimebase (s, min, h, d)' },
  };
}
