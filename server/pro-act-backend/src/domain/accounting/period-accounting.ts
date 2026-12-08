import { Dec } from '../actuals/decimal';
import { PeriodAccounting, PeriodAccountingInput } from './accounting.types';
import { capacityLedger } from './capacity-ledger';
import {
  ClaimPool,
  ClaimRecorder,
  pooledClaims,
  productRuns,
} from './claim-pooling';
import { checkConservation, checkShares } from './conservation';
import { computeDeclaredAccounting } from './declared-ledger';
import { deriveStarvation } from './flow-propagation';
import { planLedger } from './plan-ledger';
import { segmentSlice } from './segmentation';

/** Bumped whenever a rule of the accounting engine changes (recorded on every calculation run). */
// 2.5.5: grade transitions (LA-08) and micro-stops per asset class (SME D6) together
// 2.5.6: oee_policy transitionAllowanceInPlan — a plan that deducts standard transition time has no allowance line
// 2.5.7: SME E3 disposition classes — quality lines name their class (events, lot dispositions)
// 2.5.8: SME E1 transition-standard key adds catalyst family and operating mode (most specific match wins)
// 2.6.0: SME E6 / LA-10 streams — a slice's capacity is its streams' share over the time they ran its product;
//        stream events hit only that stream, declared quantities are assigned once (no streams = 2.5.8)
// 2.7.0: SME E2 plant flow — an upstream stop consumes buffer cover before it starves this unit; the starved
//        time is an external availability loss charged to the upstream stop (recorded stops take precedence)
// 2.8.0: D-T5 weighted multi-reason stops — the share a stop receives in a segment (after first_out /
//        equal_share) is split across its weighted reasons, one line per (cause event, reason); unweighted = 2.7.0
// 2.9.0: declared mode (loss_accounting lossBasis = declared) — the plan ledger is the OT system's declared
//        shortfall split by reason share; stops give no lines, no capacity ledger (computed mode = 2.8.0)
// 2.10.0: P4 I10 — a declared event is matched to the period by production date and shift, never by window
//        (flags declared_grain_mismatch, declared_date_window_mismatch); computed mode = 2.9.0
// 2.10.1: P4 4.7 — flag declared_actual_estimated when the OT actual comes from a faulty weigher or a substituted value
// 2.10.2: P4 4.9 (P06) — a declared day slice's plan target sums only the day's plan leaves of its product
// 2.11.0: P5 5.1 (P01) — transitionAllowanceInPlan default loss (decision 20): transition time is a plan-ledger loss, within / over standard
// 2.11.1: P5 5.4 (P04, P05) — declared figures need the slice unit (uom_missing / uom_mismatch), units compared
//         ignoring case and spaces, a transition off-grade in another unit uses the time share (transition_uom_mismatch)
// 2.11.2: P5 5.5 (D02) — a declared share takes the loss component in force at its event start (user override,
//         reason_to_oee rule, code version default); a code that is not the plant's is unaccounted (reason_not_plant_code)
// 2.11.3: P5 5.6 (D03, O2, O4) — a stop coded idle leaves the schedule (exclusion idle_stop; on the plan ledger a
//         schedule_exclusion line caused by the stop), coded performance it is a micro-stop (rate loss); a stop coded
//         quality, or none explicitly, stays availability flagged oee_component_ignored
// 2.11.4: P5 5.11 (D01, D06, D07) — first-out ranks occurrences by the occurrence's start; overlapping derates capped
//         at 100 % (first_out by start, equal_share scaled; derate_capped); a fractional downtime is a derate for derateComponent
// 2.11.5: P5 5.12 (D04) — a planned stop is cut at its approved end: only the planned part is excluded or planned,
//         the overrun is unplanned stopped time (planned_overrun)
// 2.11.6: P5 5.14 (decision 15) — a PLA message's partial reason split books shortfall × weight per reason; the
//         uncoded rest stays in the residual (the last share takes the remainder only when Σ weights = 1)
// 2.11.7: P5 5.9 (T04) — exclusion from the calendar's schedule spans only; a stale period flag no longer excludes
// 2.11.8: P5 5.3b (P03, B29) — slices cut at the running product (grade transition start, PLA payload product);
//         plan-leaf targets clipped to each slice window, a displaced leaf's product filters its targets
// 2.12.0: P5 phase merge — minor bump over fix/foundation's 2.10.2 for the P5 engine changes (2.11.0–2.11.8)
// 2.12.1: P5 review C1 — grade-change plan lines (transition allowance and overrun) and idle plan lines
//         (schedule_exclusion) are reconciliation candidates: attributed as in the statement, decided like any
//         candidate and written to the approved ledger
// 2.13.0: P7 7.7a (F06) — starvation per upstream cause, first-out by onset at the unit across causes; own stops
//         compete, ties to recorded stops
// 2.14.0: P7 7.7b (F04, F05) — feed shares, upstream derates, buffer draw-down and refill
// 2.15.0: P7 7.7c (F09) — uncovered stream time flagged
// 2.15.1: P7 review I1 — a buffer drains once over a continuous upstream outage, whatever its cause split
export const ACCOUNTING_ENGINE_VERSION = '2.15.1';

function computeSlices(
  input: PeriodAccountingInput,
  pool?: ClaimPool,
): PeriodAccounting {
  const result: PeriodAccounting = {
    lines: [],
    totals: [],
    issues: [],
    segmentCount: 0,
  };
  for (const slice of input.slices) {
    const segments = segmentSlice(input, slice, true);
    result.segmentCount += segments.length;
    result.issues.push(...checkShares(slice.sliceId, segments));
    for (const ledger of [
      capacityLedger(input, slice, segments, pool),
      planLedger(input, slice, segments, pool),
    ]) {
      result.lines.push(...ledger.lines);
      result.totals.push(ledger.totals);
      result.issues.push(...ledger.issues);
    }
  }
  return result;
}

/**
 * SME E2 / D09: the input with the derived starvation stops added — upstream stops that outlast the buffer starve
 * this unit (external availability causes). Deterministic, so the ledgers and the KPIs (OEE availability) see the
 * same derived stops; the input itself when there are none. F06 (7.7a): their occurrence spans (onset at the unit
 * to the end there, OD4) join `occurrences`, so first-out and the micro-stop rule read the derived occurrence.
 */
export function withStarvation(
  given: PeriodAccountingInput,
): PeriodAccountingInput {
  const derived = deriveStarvation(given);
  if (derived.events.length === 0) return given;
  const ids = new Set(derived.occurrences.map((o) => o.occurrenceId));
  const kept = (given.occurrences ?? []).filter(
    (o) => !ids.has(o.occurrenceId),
  );
  return {
    ...given,
    events: [...given.events, ...derived.events],
    occurrences: [...kept, ...derived.occurrences],
  };
}

/**
 * The loss-accounting engine of plan 2.5 (pure, decimal): per slice, atomic segments, the capacity
 * ledger and the plan ledger, then the conservation checks. Identical inputs give identical lines,
 * quantities and automatic keys; a non-empty `issues` list means the run must fail validation.
 *
 * Sequential slices of one product cut only by plan periods (a product run, `productRuns`) share their
 * performance and quality causes: a first pass records each slice's component totals and claims, the
 * second allocates the run's pooled claims to its slices in proportion to their totals. A plan
 * boundary is an accounting cut, not a production event: the slices' actuals come from evidence
 * apportioned by time (D05), so a cause located in one plan slice is checked against the run's total,
 * never against an arbitrary part of it (`IMPOSSIBLE_CLAIM` only when the run cannot hold it).
 *
 * Declared mode (`policy.lossBasis = declared`) is a separate engine, `computeDeclaredAccounting`; a
 * `production_loss` event produces no line in computed mode (no event filter selects it).
 *
 * SME E2: with a material-flow map, upstream stops that outlast the buffer's cover add derived starvation
 * stops charged to the upstream cause (`withStarvation`); the KPI engine takes them into OEE availability and keeps
 * the recorded stops for the downtime analysis measures (O5).
 */
export function computePeriodAccounting(
  given: PeriodAccountingInput,
): PeriodAccounting {
  if (given.policy.lossBasis === 'declared')
    return computeDeclaredAccounting(given);
  const input = withStarvation(given);
  const runs = productRuns(input.slices);
  let pool: ClaimPool | undefined;
  if (runs.length > 0) {
    const recorder = new ClaimRecorder();
    computeSlices(input, recorder);
    pool = pooledClaims(runs, recorder, new Dec(input.policy.epsilon));
  }
  const result = computeSlices(input, pool);
  result.issues.push(
    ...checkConservation(
      result.lines,
      result.totals,
      new Dec(input.policy.epsilon),
    ),
  );
  return result;
}
