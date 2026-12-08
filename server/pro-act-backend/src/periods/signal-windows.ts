import {
  EngineSample,
  EngineSignal,
  TimeWindow,
} from '../domain/actuals/actuals.types';
import {
  quantifySignal,
  SignalQuantity,
  signalFold,
} from '../domain/actuals/signal-quantity';
import { ActualsSource } from '../domain/actuals/period/period-actuals.types';

/**
 * Provenance entries (segments plus exceptions) one signal window may hold (I08 5.13a-b). With run-length provenance
 * an entry is a state change (gap, reset, quality run), not a sample. A stored segment is about 216 bytes of jsonb
 * and its observed interval about 69, so a candidate stays under about 30 MB, well below the ~255 MB jsonb limit of
 * `source_segments` and the summary columns. Past it the signal is not quantified (`too_many_samples`): a signal
 * whose state changes that often has no credible quantity.
 */
export const PROVENANCE_ENTRY_MAX = 100_000;

/** The key of a quantified window (epoch ms of both ends). */
export function windowKey(window: TimeWindow): string {
  return `${window.from.getTime()}|${window.to.getTime()}`;
}

/**
 * Every window a period's signals are quantified over: each slice window, and each slice window shifted later by
 * every SME E7 boundary lag of the policy (the per-slice candidates and the ranked candidates read only these).
 */
export function quantifiedWindows(
  slices: ReadonlyArray<{ windowFrom: Date; windowTo: Date }>,
  lags: ReadonlyMap<ActualsSource, readonly number[]>,
): TimeWindow[] {
  const allLags = [0, ...new Set([...lags.values()].flat())];
  const windows = new Map<string, TimeWindow>();
  for (const slice of slices) {
    for (const lag of allLags) {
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
 * order, feeds one fold per window, so memory is the folds' carried state and run-length provenance, never the
 * samples. `finish` gives each window the same `SignalQuantity` as `quantifySignal` over the whole sample array.
 */
export class WindowQuantities {
  private readonly folds: Array<{
    key: string;
    window: TimeWindow;
    fold: ReturnType<typeof signalFold>;
  }>;

  constructor(
    private readonly signal: EngineSignal,
    windows: readonly TimeWindow[],
  ) {
    this.folds = windows.map((window) => ({
      key: windowKey(window),
      window,
      fold: signalFold(signal, window),
    }));
  }

  /** The quantities of a whole sample array (any order). */
  static of(
    samples: readonly EngineSample[],
    signal: EngineSignal,
    windows: readonly TimeWindow[],
  ): Map<string, SignalQuantity> {
    const quantities = new WindowQuantities(signal, windows);
    const ordered = [...samples].sort(
      (a, b) => a.at.getTime() - b.at.getTime(),
    );
    for (const sample of ordered) quantities.push(sample);
    return quantities.finish();
  }

  push(sample: EngineSample): void {
    for (const entry of this.folds) entry.fold?.fold.push(sample);
  }

  /** The most provenance entries any window holds. */
  size(): number {
    let most = 0;
    for (const entry of this.folds) {
      most = Math.max(most, entry.fold?.fold.size() ?? 0);
    }
    return most;
  }

  finish(): Map<string, SignalQuantity> {
    const out = new Map<string, SignalQuantity>();
    for (const entry of this.folds) {
      out.set(
        entry.key,
        entry.fold
          ? { engine: entry.fold.engine, result: entry.fold.fold.finish() }
          : quantifySignal([], this.signal, entry.window),
      );
    }
    return out;
  }
}
