import { formatDec } from '../actuals/decimal';
import { PeriodAccountingInput } from './accounting.types';
import { starvationOf, Walk } from './flow-supply';
import type { SupplyOutage } from './flow.types';
import type { LossEvent } from './loss-event.types';

/**
 * A starved piece as a derived stop of the unit, charged to the upstream cause (its event, revision, occurrence):
 * a full stop at fraction 1, else a fractional downtime at the piece's fraction (D-P7-7, OD5).
 */
function derivedEvent(o: SupplyOutage): LossEvent {
  const full = o.fraction.gte(1);
  return {
    ...o.cause,
    physicalType: 'downtime',
    start: new Date(o.start),
    end: new Date(o.end),
    scheduleClass: 'external',
    oeeComponent: 'availability',
    impactMode: full ? 'full_stop' : 'fractional',
    impactFraction: full ? null : formatDec(o.fraction),
    quantity: null,
    plannedEnd: null,
    transition: null,
    recoveryOfEventId: null,
    streamId: null,
    starvedFrom: o.originUnitId,
    ...(o.flags?.length ? { starvationFlags: [...o.flags] } : {}),
  };
}

type DerivedOccurrence = PeriodAccountingInput['occurrences'] extends
  | ReadonlyArray<infer O>
  | undefined
  ? O
  : never;

/**
 * OD4: one span per derived occurrence, from the starvation onset at the unit to its end there (open while the
 * cause is open), over its full-stop pieces only: a fractional piece is partial supply, not a stop (T7d.3), so it
 * neither starts the span nor counts in its duration or micro-stop test, and a cause with fractional pieces only has
 * no occurrence (it ranks by its pieces, like a derate) (P7 review part 2 M3). Without a buffer it is the cause's own
 * span; a cause whose first part lies before the look-back starts at its earliest upstream event inside it (the
 * loader's stops).
 */
function derivedOccurrences(
  starved: readonly SupplyOutage[],
  inWindow: ReadonlySet<string>,
): DerivedOccurrence[] {
  const spans = new Map<string, DerivedOccurrence>();
  for (const o of starved) {
    const id = o.cause.occurrenceId;
    if (!inWindow.has(id) || !o.fraction.gte(1)) continue;
    const held = spans.get(id);
    const open = o.cause.end === null || held?.end === null;
    const start = Math.min(o.start, held?.start.getTime() ?? o.start);
    const end = Math.max(o.end, held?.end?.getTime() ?? o.end);
    spans.set(id, {
      occurrenceId: id,
      start: new Date(start),
      end: open ? null : new Date(end),
    });
  }
  return [...spans.values()];
}

/** SME E2 / F06: the unit's derived starvation stops and their occurrence spans. */
export interface DerivedStarvation {
  events: LossEvent[];
  occurrences: DerivedOccurrence[];
}

/**
 * SME E2 / F06 (7.7a) / F04 / F05 (7.7b): derived starvation stops of the period's unit, pieces per upstream cause
 * (a buffer drains once over the continuous outage across causes, P7 review I1), as availability causes charged to the upstream event (`starvedFrom` = its unit, schedule
 * class external): full stops where the starved fraction is 1, fractional downtime below it (`flow-supply.ts`). An
 * upstream outage first drains the route's buffer (`flow-buffer.ts`: 100 t at 20 t/h = 5 h of cover). The unit's own recorded stops are not cut out: they compete with the
 * derived pieces in the segment allocator, first-out by onset at the unit, ties to the recorded stop (D-P7-6).
 * Empty without a flow map.
 */
export function deriveStarvation(
  input: PeriodAccountingInput,
): DerivedStarvation {
  const flow = input.flow;
  if (!flow || flow.routes.length === 0) return { events: [], occurrences: [] };
  const walk: Walk = {
    flow,
    asOf: input.asOf.getTime(),
    depth: 0,
    visiting: new Set(),
  };
  const starved = starvationOf(flow.unitId, walk);
  const [from, to] = [input.window.start.getTime(), input.window.end.getTime()];
  const events = starved
    .map((o) => ({
      ...o,
      start: Math.max(o.start, from),
      end: Math.min(o.end, to),
    }))
    .filter((o) => o.end > o.start)
    .map(derivedEvent);
  const inWindow = new Set(events.map((e) => e.occurrenceId));
  return { events, occurrences: derivedOccurrences(starved, inWindow) };
}

/**
 * SME E2 / D09: the input with the derived starvation stops added — upstream stops that outlast the buffer starve
 * this unit (external availability causes). Deterministic, so the ledgers, the declared stops cross-check (7.7d) and
 * the KPIs see the same derived stops; the input itself when there are none. F06 (7.7a): their occurrence spans
 * (onset at the unit to the end there, OD4) join `occurrences`, so first-out and the micro-stop rule read the derived
 * occurrence.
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

/** The derived starvation stops of the period's unit (`deriveStarvation(input).events`). */
export function starvationStops(input: PeriodAccountingInput): LossEvent[] {
  return deriveStarvation(input).events;
}
