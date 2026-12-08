import {
  EngineSample,
  EngineSignal,
  TimeWindow,
} from '../domain/actuals/actuals.types';
import { CounterFold } from '../domain/actuals/counter-delta';
import { usableReading } from '../domain/actuals/counter-points';
import { ProvenanceRuns } from '../domain/actuals/provenance-runs';
import { RateFold, rateRange } from '../domain/actuals/rate-integration';
import { ratePointOf } from '../domain/actuals/rate-piece';
import {
  quantifySignal,
  SignalQuantity,
  signalFold,
} from '../domain/actuals/signal-quantity';
import { ActualsSource } from '../domain/actuals/period/period-actuals.types';

/**
 * One window's engine result and, when its kept segments may be capped, the fold's provenance with the totals every
 * figure is read from (I08 security review).
 */
export interface WindowResult {
  quantity: SignalQuantity;
  provenance: ProvenanceRuns | null;
}

/** The key of a quantified window (epoch ms of both ends). */
export function windowKey(window: TimeWindow): string {
  return `${window.from.getTime()}|${window.to.getTime()}`;
}

/**
 * The windows one signal source is quantified over: each slice window, and each slice window shifted later by every
 * SME E7 boundary lag of that source (the per-slice candidates and the ranked candidates read only these).
 */
export function quantifiedWindows(
  slices: ReadonlyArray<{ windowFrom: Date; windowTo: Date }>,
  lags: ReadonlyMap<ActualsSource, readonly number[]>,
  source: ActualsSource,
): TimeWindow[] {
  const sourceLags = [0, ...(lags.get(source) ?? [])];
  const windows = new Map<string, TimeWindow>();
  for (const slice of slices) {
    for (const lag of sourceLags) {
      const window = {
        from: new Date(slice.windowFrom.getTime() + lag * 1000),
        to: new Date(slice.windowTo.getTime() + lag * 1000),
      };
      windows.set(windowKey(window), window);
    }
  }
  return [...windows.values()];
}

/**
 * One signal quantified over several windows in a single pass (I08: paged quantification): every sample, in time
 * order, is read once (`usableReading` / `ratePointOf`) and the reading feeds one fold per window, so memory is the
 * folds' carried state and run-length provenance, never the samples. `finish` gives each window the same
 * `SignalQuantity` as `quantifySignal` over the whole sample array.
 */
export class WindowQuantities {
  private readonly counters: Array<{ key: string; fold: CounterFold }> = [];
  private readonly rates: Array<{ key: string; fold: RateFold }> = [];
  private readonly others: Array<{ key: string; window: TimeWindow }> = [];
  private readonly range: ReturnType<typeof rateRange>;

  constructor(
    private readonly signal: EngineSignal,
    windows: readonly TimeWindow[],
  ) {
    this.range = rateRange(signal);
    for (const window of windows) {
      const key = windowKey(window);
      const entry = signalFold(signal, window);
      if (entry?.engine === 'counter_delta') {
        this.counters.push({ key, fold: entry.fold });
      } else if (entry?.engine === 'rate_integration') {
        this.rates.push({ key, fold: entry.fold });
      } else {
        this.others.push({ key, window });
      }
    }
  }

  /** The quantities of a whole sample array (any order). */
  static of(
    samples: readonly EngineSample[],
    signal: EngineSignal,
    windows: readonly TimeWindow[],
  ): Map<string, WindowResult> {
    const quantities = new WindowQuantities(signal, windows);
    const ordered = [...samples].sort(
      (a, b) => a.at.getTime() - b.at.getTime(),
    );
    for (const sample of ordered) quantities.push(sample);
    return quantities.finish();
  }

  push(sample: EngineSample): void {
    if (this.counters.length > 0) {
      const reading = usableReading(sample, this.signal);
      const at = sample.at.getTime();
      for (const entry of this.counters) entry.fold.pushReading(at, reading);
    }
    if (this.rates.length > 0) {
      const point = ratePointOf(sample, this.signal, this.range);
      for (const entry of this.rates) entry.fold.pushPoint(point);
    }
  }

  finish(): Map<string, WindowResult> {
    const out = new Map<string, WindowResult>();
    for (const { key, fold } of this.counters) {
      const result = fold.finish();
      out.set(key, {
        quantity: { engine: 'counter_delta', result },
        provenance: fold.provenance(),
      });
    }
    for (const { key, fold } of this.rates) {
      const result = fold.finish();
      out.set(key, {
        quantity: { engine: 'rate_integration', result },
        provenance: fold.provenance(),
      });
    }
    for (const { key, window } of this.others) {
      out.set(key, {
        quantity: quantifySignal([], this.signal, window),
        provenance: null,
      });
    }
    return out;
  }
}
