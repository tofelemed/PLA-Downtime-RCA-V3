import {
  ActualsSource,
  SourceAuthorityPolicy,
  SourceCandidate,
} from '../domain/actuals/period/period-actuals.types';
import type { PeriodInputs, SignalInput } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import {
  sharesWindow,
  signalCandidateOf,
  signalGroupsOf,
} from './period-actuals.compute';

/**
 * What one signal said about one slice: its candidate over the slice window shifted later by `lagSeconds` (0 = the
 * slice window; an SME E7 boundary lag otherwise, observed time left in the shifted window). `computedFromSamples` is
 * null for a candidate read back from a stored summary.
 */
export interface SliceSignalCandidate {
  sliceId: string;
  input: SignalInput;
  lagSeconds: number;
  candidate: SourceCandidate;
  computedFromSamples: number | null;
}

/** The positive boundary lags of the SME E7 hierarchy in force, per policy source (signal sources only). */
export function hierarchyLags(
  policy: SourceAuthorityPolicy,
): Map<ActualsSource, number[]> {
  const lags = new Map<ActualsSource, number[]>();
  for (const entry of policy.measurementHierarchy?.entries ?? []) {
    const lag = entry.boundaryAdjustment?.lagSeconds ?? 0;
    if (lag <= 0) continue;
    const known = lags.get(entry.source) ?? [];
    if (!known.includes(lag)) {
      lags.set(
        entry.source,
        [...known, lag].sort((a, b) => a - b),
      );
    }
  }
  return lags;
}

/**
 * Every signal candidate the period's slices can use (P3 fix wave, rulings I-2 and minors): for each slice, every
 * signal of each policy source group (not only the authoritative one, so a later run from summaries sees the same
 * ambiguity), over the slice window and each hierarchy lag of its source. From samples, or read back from the stored
 * summaries past the sample horizon. Sorted by slice, signal and lag, so both paths hash alike.
 */
export function sliceSignalCandidates(
  slices: readonly PeriodProductSlice[],
  inputs: PeriodInputs,
  lags: ReadonlyMap<ActualsSource, readonly number[]>,
): SliceSignalCandidate[] {
  const out: SliceSignalCandidate[] = [];
  for (const slice of slices) {
    const groups = signalGroupsOf(slice, inputs, sharesWindow(slice, slices));
    for (const [source, group] of groups) {
      const sourceLags = [0, ...(lags.get(source) ?? [])];
      for (const input of group) out.push(...ofInput(slice, input, sourceLags));
    }
  }
  return out.sort(byKey);
}

/** One signal's candidates for one slice, one per lag that has one. */
function ofInput(
  slice: PeriodProductSlice,
  input: SignalInput,
  lags: readonly number[],
): SliceSignalCandidate[] {
  return lags.flatMap((lagSeconds) => {
    const candidate = candidateAt(slice, input, lagSeconds);
    if (!candidate) return [];
    const computedFromSamples = input.summary ? null : input.samples.length;
    return [
      { sliceId: slice.id, input, lagSeconds, candidate, computedFromSamples },
    ];
  });
}

/** The stored candidate of the lag, or the 1.7 engine over the window shifted by it; null when none is stored. */
function candidateAt(
  slice: PeriodProductSlice,
  input: SignalInput,
  lagSeconds: number,
): SourceCandidate | null {
  if (input.summary) return input.summary.candidates[lagSeconds] ?? null;
  const lagMs = lagSeconds * 1000;
  return signalCandidateOf(input, {
    from: new Date(slice.windowFrom.getTime() + lagMs),
    to: new Date(slice.windowTo.getTime() + lagMs),
  });
}

function byKey(a: SliceSignalCandidate, b: SliceSignalCandidate): number {
  return (
    a.sliceId.localeCompare(b.sliceId) ||
    a.input.signal.id.localeCompare(b.input.signal.id) ||
    a.lagSeconds - b.lagSeconds
  );
}
