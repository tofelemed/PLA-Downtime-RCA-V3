import {
  EngineException,
  EngineSample,
  EngineSignal,
  QuantityMethod,
  QuantityResult,
  QuantitySegment,
  TimeWindow,
} from './actuals.types';
import {
  coverageFromSpans,
  iso,
  refusedResult,
  resultOf,
  windowProblem,
} from './coverage';
import {
  boundaryValue,
  CounterPoint,
  Reading,
  readingPoint,
  usableReading,
} from './counter-points';
import { counterStep } from './counter-step';
import { Dec, toDec, ZERO } from './decimal';
import { ProvenanceRuns } from './provenance-runs';
import { assertTimeOrder, foldAll, QuantityFold } from './quantity-fold';

export { impliedRate } from './counter-step';

/** Known instants at which the counter was reset (meter change, campaign start; `known_instant`). */
export interface CounterOptions {
  resets?: Date[];
}

/**
 * Counter / totaliser delta over `[from, to)` (ACT02, ACT03, PI09, T26, T27). The path runs from the
 * boundary value at `from` through every usable reading to the boundary value at `to`; each step adds
 * its non-negative delta. A drop is never production: with `known_instant` and a reset between two
 * readings within `maxGapSeconds` the step adds nothing; with `detect_drop` and a rollover modulus M it
 * adds `M − a + b` when the implied rate is credible (≤ `expectedMax` per `rateTimebase`); otherwise the
 * window is unresolved (`quantity = null`, `reset_unresolved` / `rate_implausible`). A step longer than
 * `maxGapSeconds` is a gap: missing coverage, its delta reported but not counted. Provenance is run-length
 * (`ProvenanceRuns`, I08).
 */
export function counterDelta(
  samples: EngineSample[],
  signal: EngineSignal,
  window: TimeWindow,
  options: CounterOptions = {},
): QuantityResult {
  return foldAll(counterFold(signal, window, options), samples);
}

/**
 * A counter fold: `pushReading` takes a sample already read by `usableReading` (null when unusable), so several
 * windows of one signal parse each sample once (I08 review).
 */
export interface CounterFold extends QuantityFold {
  pushReading(atMs: number, reading: Reading | null): void;
}

/** `counterDelta` fed sample by sample in time order (I08: paged quantification). */
export function counterFold(
  signal: EngineSignal,
  window: TimeWindow,
  options: CounterOptions = {},
): CounterFold {
  const method = counterMethod(signal);
  const refused = counterRefusal(signal, window);
  if (refused) {
    return {
      push: () => undefined,
      pushReading: () => undefined,
      finish: () => refusedResult(window, method, refused),
      provenance: () => null,
    };
  }
  return new CounterPath(signal, window, options, method);
}

type Phase = 'before' | 'inside' | 'done';

/**
 * The counter path of one window as readings arrive: the last reading before `from` (step hold, linear
 * neighbour), the start value once a reading at or after `from` is seen, every reading inside, and the end
 * value once a reading at or after `to` is seen (or at `finish`). The first reading on a boundary is the
 * exact value there, as in the whole-array path; later readings at the same instant still count as the
 * last reading before `to`.
 */
class CounterPath implements CounterFold {
  private readonly from: number;
  private readonly to: number;
  private readonly runs = new ProvenanceRuns();
  private phase: Phase = 'before';
  private lastAt = Number.NEGATIVE_INFINITY;
  private beforeTo: Reading | undefined;
  private previous: CounterPoint | null = null;
  private firstAt = 0;
  private points = 0;
  private sum: Dec = ZERO;
  private unresolved = false;
  private complete = false;

  constructor(
    private readonly signal: EngineSignal,
    window: TimeWindow,
    private readonly options: CounterOptions,
    private readonly method: QuantityMethod,
  ) {
    this.from = window.from.getTime();
    this.to = window.to.getTime();
  }

  push(sample: EngineSample): void {
    this.pushReading(sample.at.getTime(), usableReading(sample, this.signal));
  }

  pushReading(atMs: number, reading: Reading | null): void {
    this.lastAt = assertTimeOrder(this.lastAt, atMs);
    if (this.phase === 'done') return;
    if (reading) this.read(reading);
  }

  private read(reading: Reading): void {
    if (this.phase === 'before') {
      if (reading.at < this.from) {
        this.beforeTo = reading;
        return;
      }
      this.start(reading);
      if (reading.at === this.from) {
        this.beforeTo = reading;
        return;
      }
    }
    if (reading.at <= this.from) {
      this.beforeTo = reading;
    } else if (reading.at < this.to) {
      this.add(readingPoint(reading));
      this.beforeTo = reading;
    } else {
      this.end(reading);
    }
  }

  /** The value at `from`: the reading on it, else held or interpolated towards `after`. */
  private start(after: Reading | undefined): void {
    this.phase = 'inside';
    const point =
      after && after.at === this.from
        ? readingPoint(after)
        : boundaryValue(
            { before: this.beforeTo, after },
            this.from,
            this.signal,
          );
    if (point) this.add(point);
  }

  /** The value at `to`: the reading on it, else held or interpolated towards `after`. */
  private end(after: Reading | undefined): void {
    this.phase = 'done';
    const point =
      after && after.at === this.to
        ? readingPoint(after)
        : boundaryValue({ before: this.beforeTo, after }, this.to, this.signal);
    if (point) this.add(point);
  }

  private add(point: CounterPoint): void {
    const previous = this.previous;
    this.previous = point;
    this.points += 1;
    if (!previous) {
      this.firstAt = point.at;
      if (point.at > this.from)
        this.runs.addSegment(gapPiece(this.from, point.at));
      return;
    }
    const step = counterStep(previous, point, this.signal, this.options);
    this.runs.addSegment(step.segment);
    if (step.exception) this.runs.addException(step.exception);
    if (step.segment.kind === 'unresolved') this.unresolved = true;
    const quantity = toDec(step.segment.quantity);
    if (quantity) this.sum = this.sum.plus(quantity);
  }

  finish(): QuantityResult {
    if (this.phase === 'before') this.start(undefined);
    if (this.phase === 'inside') this.end(undefined);
    const window = { from: new Date(this.from), to: new Date(this.to) };
    if (this.points < 2) {
      this.complete = true;
      return resultOf({
        window,
        quantity: null,
        method: this.method,
        segments: [gapPiece(this.from, this.to)],
        exceptions: [{ code: 'no_data' }],
      });
    }
    const last = this.previous as CounterPoint;
    if (last.at < this.to) this.runs.addSegment(gapPiece(last.at, this.to));
    return resultOf({
      window,
      quantity: this.unresolved ? null : this.sum,
      method: this.method,
      segments: this.runs.segments,
      exceptions: this.runs.exceptions,
      coverage: coverageFromSpans(window, this.runs.totals.spans()),
    });
  }

  provenance(): ProvenanceRuns | null {
    return this.complete ? null : this.runs;
  }
}

function counterMethod(signal: EngineSignal): QuantityMethod {
  return {
    name: `counter_delta/${signal.interpolation}`,
    interpolation: signal.interpolation,
    timebase: signal.rateTimebase ?? null,
    uom: signal.canonicalUom ?? null,
  };
}

function counterRefusal(
  signal: EngineSignal,
  window: TimeWindow,
): EngineException | null {
  const problem = windowProblem(window);
  if (problem) return problem;
  if (signal.semanticType === 'counter') return null;
  return {
    code: 'wrong_semantic_type',
    detail: { expected: 'counter', actual: signal.semanticType },
  };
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
