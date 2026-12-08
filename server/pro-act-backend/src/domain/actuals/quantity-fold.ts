import { EngineSample, QuantityResult } from './actuals.types';

/**
 * A quantity engine fed one sample at a time, in time order (I08: paged quantification). Memory is the carried
 * state (previous point, boundary neighbours) plus the run-length provenance, never the samples, so a period is
 * quantified page by page with the same figures as from the whole sample array.
 */
export interface QuantityFold {
  /** the next sample; never earlier than the previous one */
  push(sample: EngineSample): void;
  /** provenance entries held so far (segments and exceptions) */
  size(): number;
  finish(): QuantityResult;
}

/** Throws when a sample arrives before the previous one: a fold needs time order (a caller bug, not data). */
export function assertTimeOrder(
  previousMs: number,
  sample: EngineSample,
): number {
  const at = sample.at.getTime();
  if (at < previousMs) {
    throw new Error(
      `quantity fold: sample at ${sample.at.toISOString()} arrived after a later one`,
    );
  }
  return at;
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
