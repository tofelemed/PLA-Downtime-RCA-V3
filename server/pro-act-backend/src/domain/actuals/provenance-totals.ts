import { QuantitySegment } from './actuals.types';
import { Dec, toDec, ZERO } from './decimal';

const OBSERVED: ReadonlySet<QuantitySegment['kind']> = new Set([
  'delta',
  'reset',
  'rollover',
  'integral',
]);

/** An observed interval of a window (epoch ms). */
export interface ObservedSpan {
  start: number;
  end: number;
}

/**
 * Every figure a window's segments give, folded piece by piece so it never depends on how many segments are kept
 * (I08 security review): observed time by basis and excluded time (coverage), the measured and estimated quantities
 * (sums of the 8-decimal piece quantities), whether any reading was seen (`available`), and the observed intervals
 * with touching ones merged. The observed intervals are a figure input (slice coverage unions them with approved
 * substitutions), so they are kept whole: one per observed run, bounded by the sample bound.
 */
export class ProvenanceTotals {
  measuredMs = 0;
  estimatedMs = 0;
  excludedMs = 0;
  measured: Dec = ZERO;
  estimated: Dec = ZERO;
  available = false;
  readonly observed: ObservedSpan[] = [];

  /** Observed (by basis) and excluded milliseconds, for `coverageFromSpans`. */
  spans(): { measured: number; estimated: number; excluded: number } {
    return {
      measured: this.measuredMs,
      estimated: this.estimatedMs,
      excluded: this.excludedMs,
    };
  }

  add(segment: QuantitySegment): void {
    const start = Date.parse(segment.from);
    const end = Date.parse(segment.to);
    if (segment.kind !== 'gap') this.available = true;
    if (segment.kind === 'excluded' || segment.kind === 'unresolved') {
      this.excludedMs += end - start;
      return;
    }
    if (!OBSERVED.has(segment.kind)) return;
    const quantity = toDec(segment.quantity) ?? ZERO;
    if (segment.basis === 'estimated') {
      this.estimatedMs += end - start;
      this.estimated = this.estimated.plus(quantity);
    } else {
      this.measuredMs += end - start;
      this.measured = this.measured.plus(quantity);
    }
    const last = this.observed[this.observed.length - 1];
    if (last && last.end === start) last.end = end;
    else this.observed.push({ start, end });
  }
}
