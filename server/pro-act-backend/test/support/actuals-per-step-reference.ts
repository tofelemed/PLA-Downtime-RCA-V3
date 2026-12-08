import {
  EngineException,
  EngineSample,
  EngineSignal,
  QuantityResult,
  QuantitySegment,
  RateTimebase,
  TimeWindow,
} from '../../src/domain/actuals/actuals.types';
import { iso, resultOf } from '../../src/domain/actuals/coverage';
import {
  boundaryValue,
  CounterPoint,
  Reading,
  readingPoint,
  usableReading,
} from '../../src/domain/actuals/counter-points';
import type { CounterOptions } from '../../src/domain/actuals/counter-delta';
import { counterStep, Step } from '../../src/domain/actuals/counter-step';
import {
  Dec,
  timebaseSeconds,
  toDec,
  ZERO,
} from '../../src/domain/actuals/decimal';
import {
  Piece,
  ratePiece,
  ratePointOf,
} from '../../src/domain/actuals/rate-piece';
import { rateQuantityUnit } from '../../src/domain/actuals/rate-quantity-unit';

/**
 * The quantity engine as it was before I08 (ruling 8 Dec: coalesced provenance), frozen for equality tests: the
 * whole sample array in memory, one segment per counter step or rate piece and one exception per piece. The pairwise
 * maths (`counterStep`, `ratePiece`, boundary values) is the engine's own, unchanged; only the array drivers live
 * here. Valid signals and windows only (the refusals are not reproduced).
 */
export function perStepCounterDelta(
  samples: EngineSample[],
  signal: EngineSignal,
  window: TimeWindow,
  options: CounterOptions = {},
): QuantityResult {
  const readings = samples
    .map((sample) => usableReading(sample, signal))
    .filter((reading): reading is Reading => reading !== null)
    .sort((a, b) => a.at - b.at);
  const points = counterPoints(readings, signal, window);
  const steps = points
    .slice(1)
    .map((point, index) => counterStep(points[index], point, signal, options));
  const segments = withMissingEdges(window, points, steps);
  const exceptions = steps.flatMap((step) =>
    step.exception ? [step.exception] : [],
  );
  if (points.length < 2) exceptions.push({ code: 'no_data' });
  const unresolved = steps.some((step) => step.segment.kind === 'unresolved');
  return resultOf({
    window,
    quantity: unresolved || points.length < 2 ? null : sumSteps(steps),
    method: {
      name: `counter_delta/${signal.interpolation}`,
      interpolation: signal.interpolation,
      timebase: signal.rateTimebase ?? null,
      uom: signal.canonicalUom ?? null,
    },
    segments,
    exceptions,
  });
}

function counterPoints(
  readings: Reading[],
  signal: EngineSignal,
  window: TimeWindow,
): CounterPoint[] {
  const from = window.from.getTime();
  const to = window.to.getTime();
  const start = boundaryPoint(readings, from, signal);
  const end = boundaryPoint(readings, to, signal);
  const inside = readings
    .filter((reading) => reading.at > from && reading.at < to)
    .map(readingPoint);
  return [...(start ? [start] : []), ...inside, ...(end ? [end] : [])];
}

function boundaryPoint(
  readings: Reading[],
  t: number,
  signal: EngineSignal,
): CounterPoint | null {
  const exact = readings.find((reading) => reading.at === t);
  if (exact) return readingPoint(exact);
  let before: Reading | undefined;
  for (const reading of readings) {
    if (reading.at >= t) break;
    before = reading;
  }
  const after = readings.find((reading) => reading.at > t);
  return boundaryValue({ before, after }, t, signal);
}

function withMissingEdges(
  window: TimeWindow,
  points: CounterPoint[],
  steps: Step[],
): QuantitySegment[] {
  const segments = steps.map((step) => step.segment);
  const from = window.from.getTime();
  const to = window.to.getTime();
  if (points.length < 2) return [gapPiece(from, to)];
  const first = points[0].at;
  const last = points[points.length - 1].at;
  return [
    ...(first > from ? [gapPiece(from, first)] : []),
    ...segments,
    ...(last < to ? [gapPiece(last, to)] : []),
  ];
}

function gapPiece(from: number, to: number): QuantitySegment {
  return {
    from: iso(from),
    to: iso(to),
    kind: 'gap',
    quantity: null,
    basis: null,
  };
}

function sumSteps(steps: Step[]): Dec {
  return steps.reduce((sum, step) => {
    const quantity = step.segment.quantity;
    return quantity === null ? sum : sum.plus(quantity);
  }, ZERO);
}

/** Rate integration before I08: one segment and (when not integral) one exception per sample piece. */
export function perStepIntegrateRate(
  samples: EngineSample[],
  signal: EngineSignal,
  window: TimeWindow,
): QuantityResult {
  const range = {
    min: toDec(signal.expectedMin) ?? ZERO,
    max: toDec(signal.expectedMax),
  };
  const points = samples
    .map((sample) => ratePointOf(sample, signal, range))
    .sort((a, b) => a.at - b.at);
  const timebase = timebaseSeconds(signal.rateTimebase as RateTimebase);
  const pieces = points
    .map((point, index) =>
      ratePiece(point, points[index + 1] ?? null, { signal, window, timebase }),
    )
    .filter((piece): piece is Piece => piece !== null);
  const observed = pieces.filter((piece) => piece.segment.kind === 'integral');
  const exceptions: EngineException[] = pieces
    .filter((piece) => piece.segment.kind !== 'integral')
    .map((piece) => ({
      code: piece.reason ?? ('gap' as const),
      from: piece.segment.from,
      to: piece.segment.to,
    }));
  if (observed.length === 0) exceptions.push({ code: 'no_data' });
  return resultOf({
    window,
    quantity:
      observed.length === 0
        ? null
        : observed.reduce((sum, piece) => sum.plus(piece.amount), ZERO),
    method: {
      name: `rate_integration/${signal.interpolation}`,
      interpolation: signal.interpolation,
      timebase: signal.rateTimebase ?? null,
      timebaseSeconds: signal.rateTimebase
        ? timebaseSeconds(signal.rateTimebase)
        : null,
      uom: rateQuantityUnit(signal.canonicalUom, signal.rateTimebase).uom,
    },
    segments: pieces.map((piece) => piece.segment),
    exceptions,
  });
}
