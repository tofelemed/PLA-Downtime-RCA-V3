import { quantifySignal } from '../domain/actuals/signal-quantity';
import {
  CandidateSet,
  selectAuthority,
} from '../domain/actuals/period/authority';
import { externalLineCandidate } from '../domain/actuals/period/external-line-candidate';
import {
  AttributedOutput,
  attributeOutputs,
} from '../domain/actuals/period/output-attribution';
import { distributeOutputEvents } from '../domain/actuals/period/output-distribution';
import { manualCandidate } from '../domain/actuals/period/manual-candidate';
import { originOf, OutputOrigin } from '../domain/actuals/period/output-origin';
import {
  ActualsSource,
  ApprovedAdjustment,
  SliceActuals,
  SourceAuthorityPolicy,
  SourceCandidate,
  Window,
} from '../domain/actuals/period/period-actuals.types';
import { computeSliceActuals } from '../domain/actuals/period/slice-actuals';
import { signalCandidate } from '../domain/actuals/period/signal-candidate';
import { toDec, ZERO } from '../domain/actuals/decimal';
import { engineSignalOf } from '../signals/signal-preview.service';
import { ResolvedPolicies } from './accounting-policies.service';
import { PeriodInputs, SignalInput } from './actuals-inputs.loader';
import { ActualsAdjustment } from './entities/actuals-adjustment.entity';
import { PeriodProductSlice } from './entities/period-product-slice.entity';
import { otherProductFindings } from './other-product-evidence';

/**
 * Actuals of every active slice of a period from loaded inputs (plan 2.4 step 2): candidates per policy
 * source — production output events, PI / MQTT / Kafka counter and rate signals (1.7 engine over the
 * slice window), certified external report lines — then one authority (`selectAuthority`) and the slice
 * result with approved adjustments (`computeSliceActuals`); SME E7 ranks naming one signal or a boundary
 * lag get their own candidate. Unit-level evidence (events, product-less
 * signals) is attributable only when no other slice shares the window (concurrent products, §3.1). 5.3b (P03):
 * evidence of a product no slice carries is reported on the first slice (`other_product_evidence`), never dropped.
 */
export function computePeriodActuals(
  slices: readonly PeriodProductSlice[],
  inputs: PeriodInputs,
  policies: ResolvedPolicies,
): Map<string, SliceActuals> {
  const results = new Map<string, SliceActuals>();
  for (const slice of slices) {
    const window = { from: slice.windowFrom, to: slice.windowTo };
    const shared = sharesWindow(slice, slices);
    const set = candidatesOf(slice, window, inputs, { policies, shared });
    results.set(
      slice.id,
      computeSliceActuals({
        window,
        gate: policies.coverageGate,
        selection: selectAuthority(policies.sourceAuthority, set, window),
        adjustments: inputs.adjustments
          .filter((adjustment) => adjustment.sliceId === slice.id)
          .map(approvedOf),
        uom: slice.quantityUom,
        // SME E3 / E6: a lot belongs to one product, so it is attributable even when products share the window
        dispositions: (inputs.dispositions ?? []).filter(
          (lot) => lot.productId === slice.productId,
        ),
      }),
    );
  }
  addOtherProductFindings(slices, inputs, results);
  return results;
}

/** The period's other-product findings on its first slice (by window start), so they show once per period. */
function addOtherProductFindings(
  slices: readonly PeriodProductSlice[],
  inputs: PeriodInputs,
  results: Map<string, SliceActuals>,
): void {
  const findings = otherProductFindings(
    slices.map((s) => s.productId),
    inputs,
  );
  const first = [...slices].sort(
    (a, b) => a.windowFrom.getTime() - b.windowFrom.getTime(),
  )[0];
  const result = first ? results.get(first.id) : undefined;
  if (result && findings.length > 0) result.findings.push(...findings);
}

function candidatesOf(
  slice: PeriodProductSlice,
  window: Window,
  inputs: PeriodInputs,
  context: { policies: ResolvedPolicies; shared: boolean },
): CandidateSet {
  const candidates: CandidateSet['candidates'] = {};
  const ambiguous: ActualsSource[] = [];
  candidates.pi_output_ef = outputCandidate(slice, window, inputs, {
    ...context,
    source: 'pi_output_ef',
  });
  // 3.9 (I06): people-entered output, used only when a version names manual explicitly
  candidates.manual = outputCandidate(slice, window, inputs, {
    ...context,
    source: 'manual',
  });
  const bySource = signalGroupsOf(slice, inputs, context.shared);
  for (const [source, group] of bySource) {
    const chosen = authoritative(group);
    if (!chosen) ambiguous.push(source);
    else candidates[source] = signalCandidateOf(chosen, window);
  }
  // 5.10 (I04): MQTT-delivered output events are the mqtt candidate when the unit has no MQTT signal
  if (
    !bySource.has('mqtt') &&
    inputs.events.some((e) => originOf(e) === 'mqtt')
  ) {
    candidates.mqtt = outputCandidate(slice, window, inputs, {
      ...context,
      source: 'mqtt',
    });
  }
  const line = inputs.reportLines.find((l) => l.productId === slice.productId);
  if (line) candidates.external_report = externalLineCandidate(line, window);
  const byRank = rankedSignalCandidates(
    context.policies.sourceAuthority,
    bySource,
    window,
  );
  return { candidates, byRank, ambiguous };
}

/**
 * SME E7: candidates of hierarchy ranks that name one signal (a redundant meter of the same type) or read
 * a signal source over a window shifted by its boundary lag; the observed time is shifted back so
 * coverage is measured on the slice window.
 */
function rankedSignalCandidates(
  policy: SourceAuthorityPolicy,
  bySource: ReadonlyMap<ActualsSource, SignalInput[]>,
  window: Window,
): Record<number, SourceCandidate> {
  const byRank: Record<number, SourceCandidate> = {};
  for (const entry of policy.measurementHierarchy?.entries ?? []) {
    const lagSeconds = entry.boundaryAdjustment?.lagSeconds ?? 0;
    if (!entry.signalSourceKey && lagSeconds === 0) continue;
    const group = bySource.get(entry.source) ?? [];
    const chosen = entry.signalSourceKey
      ? group.find((input) => input.signal.sourceKey === entry.signalSourceKey)
      : authoritative(group);
    if (!chosen) continue;
    const lagMs = lagSeconds * 1000;
    const shifted = {
      from: new Date(window.from.getTime() + lagMs),
      to: new Date(window.to.getTime() + lagMs),
    };
    // past the sample horizon: the candidate a sample-based run stored for this lag (none stored → no rank)
    const candidate = chosen.summary
      ? copyOf(chosen.summary.candidates[lagSeconds])
      : signalCandidateOf(chosen, shifted);
    if (!candidate) continue;
    byRank[entry.rank] = {
      ...candidate,
      observed: candidate.observed.map((piece) => ({
        start: new Date(piece.start.getTime() - lagMs),
        end: new Date(piece.end.getTime() - lagMs),
      })),
    };
  }
  return byRank;
}

/** Whether another active slice of the period overlaps the slice's window (concurrent products, §3.1). */
export function sharesWindow(
  slice: PeriodProductSlice,
  slices: readonly PeriodProductSlice[],
): boolean {
  return slices.some(
    (other) =>
      other.id !== slice.id &&
      other.windowFrom < slice.windowTo &&
      other.windowTo > slice.windowFrom,
  );
}

/**
 * The signal inputs a slice may use, by policy source: the slice's product or, when the slice has the
 * window to itself, product-less signals; a stored summary (3.8b) counts for its own slice only.
 */
export function signalGroupsOf(
  slice: PeriodProductSlice,
  inputs: PeriodInputs,
  shared: boolean,
): Map<ActualsSource, SignalInput[]> {
  const bySource = new Map<ActualsSource, SignalInput[]>();
  for (const input of inputs.signals) {
    const product = input.signal.productId;
    if (input.summary && input.summary.sliceId !== slice.id) continue;
    if (product !== null && product !== slice.productId) continue;
    if (product === null && shared) continue;
    bySource.set(input.source, [...(bySource.get(input.source) ?? []), input]);
  }
  return bySource;
}

/** The flagged signal, else the only one; several unflagged → null (ambiguous, never summed). */
export function authoritative(
  group: readonly SignalInput[],
): SignalInput | null {
  const flagged = group.filter((input) => input.signal.isAuthority);
  if (flagged.length === 1) return flagged[0];
  if (flagged.length === 0 && group.length === 1) return group[0];
  return null;
}

/** A stored candidate as a fresh object (its findings list is extended downstream); null when none is stored. */
function copyOf(stored: SourceCandidate | undefined): SourceCandidate | null {
  return stored ? { ...stored, findings: [...stored.findings] } : null;
}

/**
 * A signal's candidate over the window: the 1.7 engine over its samples, or — past the sample horizon —
 * the summary stored for the slice by an earlier sample-based run (3.8b; the window is the slice's, lag 0).
 */
export function signalCandidateOf(
  input: SignalInput,
  window: Window,
): SourceCandidate {
  if (input.summary) {
    return (
      copyOf(input.summary.candidates[0]) ?? unattributable(input.source, false)
    );
  }
  if (input.truncated) {
    return {
      ...unattributable(input.source, true),
      label: `signal:${input.signal.id}`,
      findings: [{ code: 'too_many_samples', severity: 'problem' }],
    };
  }
  const quantity = quantifySignal(
    input.samples,
    engineSignalOf(input.signal),
    window,
  );
  if (
    quantity.engine !== 'counter_delta' &&
    quantity.engine !== 'rate_integration'
  ) {
    return unattributable(input.source, false);
  }
  const candidate = signalCandidate(
    input.source,
    input.signal.id,
    quantity.result,
  );
  if (input.versions > 1) {
    candidate.findings.push({
      code: 'signal_version_change',
      severity: 'info',
      detail: { versions: input.versions, used: input.signal.version },
    });
  }
  return candidate;
}

/**
 * Production-output candidate of a slice from the output events of its own origin only (5.10, I04: one
 * authority counts an hour once): PI-delivered (`pi_output_ef`), people-entered (`manual`, 3.9) or
 * MQTT-delivered (`mqtt`, when no MQTT signal exists). SME E6: outputs attributed to a product (lot or stream) go to that product's
 * slices only, so they stay usable when products share the window; unit-level outputs are attributable
 * only to a slice that has the window to itself (§3.1, unchanged).
 */
function outputCandidate(
  slice: PeriodProductSlice,
  window: Window,
  inputs: PeriodInputs,
  context: {
    policies: ResolvedPolicies;
    shared: boolean;
    source: OutputSource;
  },
): SourceCandidate {
  const { source } = context;
  const attributed = attributeOutputs(
    inputs.events,
    inputs.streamRuns ?? [],
  ).filter((o) => originOf(o.event) === ORIGIN_OF[source]);
  const own = attributed.filter((o) => o.productId === slice.productId);
  const unit = attributed.filter((o) => o.productId === null);
  const allow = context.policies.coverageGate.allowProportionalEstimate;
  const distribute = (events: readonly AttributedOutput[]) =>
    BUILD[source](
      events.map((o) => o.event),
      window,
      allow,
      inputs.stops,
    );
  if (!context.shared) return distribute([...own, ...unit]);
  if (own.length === 0) {
    return {
      ...unattributable(source, unit.length > 0),
      method: 'output_events',
    };
  }
  const candidate = distribute(own);
  if (unit.length > 0)
    candidate.findings.push(unattributable(source, true).findings[0]);
  return candidate;
}

/** Sources read from production output events, and the origin each reads (5.10). */
type OutputSource = 'pi_output_ef' | 'manual' | 'mqtt';
const ORIGIN_OF: Record<OutputSource, OutputOrigin> = {
  pi_output_ef: 'pi',
  manual: 'manual',
  mqtt: 'mqtt',
};
const BUILD: Record<OutputSource, typeof distributeOutputEvents> = {
  pi_output_ef: distributeOutputEvents,
  manual: manualCandidate,
  mqtt: (...args) => ({
    ...distributeOutputEvents(...args),
    source: 'mqtt',
    label: 'mqtt_output_events',
  }),
};

/** A source that has data the slice cannot use (shared window, cap exceeded). */
function unattributable(
  source: ActualsSource,
  available: boolean,
): SourceCandidate {
  return {
    source,
    method:
      source === 'pi_output_ef' || source === 'manual'
        ? 'output_events'
        : 'counter_delta',
    label: source,
    basis: 'gross',
    quantity: null,
    reject: null,
    measured: ZERO,
    estimated: ZERO,
    uom: null,
    available,
    observed: [],
    segments: [],
    findings: available
      ? [
          {
            code: 'product_attribution_unavailable',
            severity: 'problem',
            detail: {
              reason:
                'unit-level evidence while several products share the window',
            },
          },
        ]
      : [],
  };
}

function approvedOf(adjustment: ActualsAdjustment): ApprovedAdjustment {
  return {
    id: adjustment.id,
    kind: adjustment.kind,
    quantity: toDec(adjustment.quantity) ?? ZERO,
    basis: adjustment.basis,
    window:
      adjustment.windowFrom && adjustment.windowTo
        ? { from: adjustment.windowFrom, to: adjustment.windowTo }
        : null,
  };
}
