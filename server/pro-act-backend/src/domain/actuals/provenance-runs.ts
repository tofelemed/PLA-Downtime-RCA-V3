import { EngineException, QuantitySegment } from './actuals.types';
import { Dec, formatDec, toDec } from './decimal';
import { ProvenanceTotals } from './provenance-totals';

/**
 * Segments, and exceptions, one window keeps in memory (I08 security review): past it new entries are counted, not
 * kept (an exception of a code not yet kept is still kept, so every code is seen), while `totals` keeps folding
 * every figure. Memory is then bounded by the cap plus one page. A stored segment is about 216 bytes of jsonb and a
 * finding about 132, so the two lists of a row stay under about 17 MB, well below the ~255 MB jsonb limit.
 */
export const PROVENANCE_ENTRY_MAX = 50_000;

/** `detail.reason` of the `too_many_samples` info finding that marks provenance left out past the cap. */
export const PROVENANCE_CAPPED = 'provenance_capped';

/** Exception codes whose touching pieces are one run (I08 ruling 8 Dec: coalesced provenance). */
const RUN_CODES: ReadonlySet<EngineException['code']> = new Set([
  'gap',
  'bad_quality',
  'out_of_range',
]);

/**
 * Run-length provenance of a quantity window (I08, ruling 8 Dec: coalesced provenance, as historian aggregates report
 * intervals rather than every raw point). A segment that touches the previous one with the same kind and basis
 * extends it, its quantity the exact sum of the 8-decimal step quantities; a gap, bad-quality or out-of-range
 * exception that touches the previous one of the same code, with no other segment piece between them, extends it, `detail.pieces` counting the merged pieces
 * (a gap's `uncountedDelta` summed). Every figure read from the segments (quantity, measured, estimated, coverage)
 * is unchanged; the lists hold one entry per run instead of one per sample step.
 */
export class ProvenanceRuns {
  readonly segments: QuantitySegment[] = [];
  readonly exceptions: EngineException[] = [];
  readonly totals = new ProvenanceTotals();
  /** entries counted but not kept past `PROVENANCE_ENTRY_MAX` */
  omittedSegments = 0;
  omittedExceptions = 0;
  private readonly codes = new Set<string>();
  private lastQuantity: Dec | null = null;
  /** segment pieces added so far, and their count when the last exception was added */
  private pieces = 0;
  private piecesAtException = Number.NEGATIVE_INFINITY;

  addSegment(segment: QuantitySegment): void {
    this.pieces += 1;
    this.totals.add(segment);
    const last = this.segments[this.segments.length - 1];
    if (
      !this.capped &&
      last &&
      last.kind === segment.kind &&
      last.basis === segment.basis &&
      last.to === segment.from
    ) {
      last.to = segment.to;
      const quantity = toDec(segment.quantity);
      if (this.lastQuantity && quantity) {
        this.lastQuantity = this.lastQuantity.plus(quantity);
        last.quantity = formatDec(this.lastQuantity);
      }
      return;
    }
    if (this.segments.length >= PROVENANCE_ENTRY_MAX) {
      this.omittedSegments += 1;
      return;
    }
    this.segments.push({ ...segment });
    this.lastQuantity = toDec(segment.quantity);
  }

  /** Once anything was left out, nothing merges any more (a run never spans an entry not kept). */
  private get capped(): boolean {
    return this.omittedSegments > 0 || this.omittedExceptions > 0;
  }

  /** Called after the segment piece the exception belongs to; a run never spans another segment piece. */
  addException(exception: EngineException): void {
    const last = this.exceptions[this.exceptions.length - 1];
    const adjacent = this.pieces === this.piecesAtException + 1;
    this.piecesAtException = this.pieces;
    if (
      !this.capped &&
      adjacent &&
      last &&
      last.code === exception.code &&
      RUN_CODES.has(exception.code) &&
      last.to !== undefined &&
      last.to === exception.from
    ) {
      last.to = exception.to;
      last.detail = mergedDetail(last.detail, exception.detail);
      return;
    }
    if (
      this.exceptions.length >= PROVENANCE_ENTRY_MAX &&
      this.codes.has(exception.code)
    ) {
      this.omittedExceptions += 1;
      return;
    }
    this.codes.add(exception.code);
    this.exceptions.push({ ...exception });
  }
}

function mergedDetail(
  previous: Record<string, unknown> | undefined,
  next: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const pieces =
    (typeof previous?.pieces === 'number' ? previous.pieces : 1) + 1;
  const a = toDec(asText(previous?.uncountedDelta));
  const b = toDec(asText(next?.uncountedDelta));
  return a && b
    ? { ...previous, uncountedDelta: formatDec(a.plus(b)), pieces }
    : { ...previous, pieces };
}

function asText(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}
