import { createHash } from 'crypto';
import { canonicalJson } from '../common/idempotency/idempotency.service';
import { ResolvedPolicies } from './accounting-policies.service';
import { PeriodInputs } from './actuals-inputs.loader';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { storedColumnsOf } from './period-signal-summaries';
import { SliceSignalCandidate } from './slice-signal-candidates';

/**
 * sha256 over everything the results depend on (deterministic JSON). Signals enter as the per-slice candidates they
 * give (the stored columns; P3 fix wave, ruling I-2), the same from samples and from stored summaries, so a period
 * that crosses the sample horizon with unchanged figures keeps its run instead of making an empty proposal.
 */
export function actualsInputHash(
  engineVersion: string,
  of: {
    slices: readonly PeriodProductSlice[];
    inputs: PeriodInputs;
    policies: ResolvedPolicies;
    candidates: readonly SliceSignalCandidate[];
  },
): string {
  const { slices, inputs, policies } = of;
  const material = {
    engine: engineVersion,
    policies: policies.refs,
    slices: slices.map((s) => [
      s.id,
      s.productId,
      s.windowFrom,
      s.windowTo,
      s.quantityUom,
    ]),
    events: inputs.events.map((e) => [
      e.identity,
      e.revision,
      e.start,
      e.end,
      e.quantity,
      e.rejects,
      e.uom,
      e.streamId ?? null,
      e.lotCode ?? null,
      e.sourceKind ?? null,
    ]),
    // SME E6: runs attribute outputs to products (a run's end or lot can change)
    streamRuns: (inputs.streamRuns ?? []).map((r) => [
      r.id,
      r.streamId,
      r.productId,
      r.lotCode,
      r.start.getTime(),
      r.end?.getTime() ?? null,
    ]),
    signals: of.candidates.map((c) => [
      c.sliceId,
      c.input.signal.id,
      c.input.signal.isAuthority,
      c.input.signal.sourceKey,
      c.input.source,
      c.lagSeconds,
      // key-sorted: a stored summary comes back from jsonb in its own key order
      canonicalJson(storedColumnsOf(c.candidate)),
    ]),
    stops: inputs.stops.map((s) => [s.start, s.end]),
    adjustments: inputs.adjustments.map((a) => a.id),
    reports: inputs.reportLines.map((l) => [l.reportId, l.productId]),
    // approved rows are immutable; a correction is a new id that supersedes the old one
    dispositions: (inputs.dispositions ?? []).map((d) => d.id),
  };
  return createHash('sha256').update(JSON.stringify(material)).digest('hex');
}
