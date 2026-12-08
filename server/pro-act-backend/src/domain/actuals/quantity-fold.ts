import { EngineSample, QuantityResult } from './actuals.types';
import { ProvenanceRuns } from './provenance-runs';

/**
 * A quantity engine fed one sample at a time, in time order (I08: paged quantification). Memory is the carried
 * state (previous point, boundary neighbours) plus the run-length provenance, never the samples, so a period is
 * quantified page by page with the same figures as from the whole sample array.
 */
export interface QuantityFold {
  /** the next sample; never earlier than the previous one */
  push(sample: EngineSample): void;
  finish(): QuantityResult;
  /**
   * After `finish`: the window's provenance with its folded totals and the entries left out past the cap (I08); null
   * when the result's own segments are complete (refused window, no data).
   */
  provenance(): ProvenanceRuns | null;
}

/** Throws when a sample arrives before the previous one: a fold needs time order (a caller bug, not data). */
export function assertTimeOrder(previousMs: number, atMs: number): number {
  if (atMs < previousMs) {
    throw new Error(
      `quantity fold: sample at ${new Date(atMs).toISOString()} arrived after a later one`,
    );
  }
  return atMs;
}

/** Feeds a whole sample array to a fold in time order (stable for equal instants) and finishes it. */
export function foldAll(
  fold: QuantityFold,
  samples: readonly EngineSample[],
): QuantityResult {
  const ordered = [...samples].sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const sample of ordered) fold.push(sample);
  return fold.finish();
}
