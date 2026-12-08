import { Dec, toDec, ZERO } from '../actuals/decimal';
import {
  FlowInput,
  FlowRoute,
  LossEvent,
  PeriodAccountingInput,
} from './accounting.types';

/** A unit's loss of supply over `[start, end)` (ms), caused by `cause` on `originUnitId`. */
interface Outage {
  start: number;
  end: number;
  cause: LossEvent;
  originUnitId: string;
}

const MS_PER_HOUR = 3_600_000;

const inForce = (route: FlowRoute, at: number) =>
  route.from.getTime() <= at && (route.to === null || route.to.getTime() > at);

const byStart = (a: Outage, b: Outage) =>
  a.start - b.start || a.cause.eventId.localeCompare(b.cause.eventId);

/** Union of outages as time only (the first piece's cause is kept); used where the cause does not matter. */
function union(outages: readonly Outage[]): Outage[] {
  const result: Outage[] = [];
  for (const outage of [...outages].sort(byStart)) {
    const last = result[result.length - 1];
    if (last && outage.start <= last.end) {
      last.end = Math.max(last.end, outage.end);
      continue;
    }
    result.push({ ...outage });
  }
  return result;
}

/**
 * F06 (7.7a): outages merged only within one cause event, so every upstream stop keeps its own pieces;
 * overlapping causes are shared later by the segment allocator (first-out or equal share, D-P7-6).
 */
function mergedPerCause(outages: readonly Outage[]): Outage[] {
  const byCause = new Map<string, Outage[]>();
  for (const outage of outages) {
    const key = outage.cause.eventId;
    byCause.set(key, [...(byCause.get(key) ?? []), outage]);
  }
  return [...byCause.values()].flatMap(union).sort(byStart);
}

/** Parts of `outages` inside `windows` (both sorted and disjoint per list). */
function intersect(
  outages: readonly Outage[],
  windows: ReadonlyArray<{ start: number; end: number }>,
): Outage[] {
  return outages.flatMap((o) =>
    windows.flatMap((w) => {
      const start = Math.max(o.start, w.start);
      const end = Math.min(o.end, w.end);
      return end > start ? [{ ...o, start, end }] : [];
    }),
  );
}

/**
 * Usable buffer of a route at `at`: the latest recorded level not older than the limit, above the lowest
 * operating level; else the configured usable inventory; 0 without a buffer.
 */
function usableAt(flow: FlowInput, route: FlowRoute, at: number): Dec {
  const recorded = flow.levels
    .filter(
      (l) =>
        l.fromUnitId === route.fromUnitId &&
        l.toUnitId === route.toUnitId &&
        l.at.getTime() <= at &&
        at - l.at.getTime() <= flow.maxLevelAgeSeconds * 1000,
    )
    .sort((a, b) => b.at.getTime() - a.at.getTime())[0];
  if (recorded) {
    const usable = new Dec(recorded.level).minus(toDec(route.minLevel) ?? ZERO);
    return usable.gt(ZERO) ? usable : ZERO;
  }
  return toDec(route.usableInventory) ?? ZERO;
}

/** Milliseconds the buffer keeps the downstream unit running once supply stops (cover = usable ÷ draw). */
function coverMs(flow: FlowInput, route: FlowRoute, at: number): number {
  const draw = toDec(route.drawRatePerHour);
  if (!draw || draw.lte(ZERO)) return 0;
  return usableAt(flow, route, at)
    .div(draw)
    .mul(MS_PER_HOUR)
    .toDecimalPlaces(0, Dec.ROUND_FLOOR)
    .toNumber();
}

interface Walk {
  flow: FlowInput;
  asOf: number;
  depth: number;
  visiting: ReadonlySet<string>;
}

/** Outages of a unit's own supply to its downstream: its recorded stops and its own starvation. */
function outagesOf(unitId: string, walk: Walk): Outage[] {
  const recorded = walk.flow.upstreamStops
    .filter((s) => s.unitId === unitId)
    .map((s) => ({
      start: s.event.start.getTime(),
      end: (s.event.end ?? new Date(walk.asOf)).getTime(),
      cause: s.event,
      originUnitId: unitId,
    }))
    .filter((o) => o.end > o.start);
  return mergedPerCause([...recorded, ...starvationOf(unitId, walk)]);
}

/** The starved part of each feed route's upstream outage: after the buffer's cover, to the outage's end. */
function starvedBy(route: FlowRoute, walk: Walk): Outage[] {
  return outagesOf(route.fromUnitId, walk).flatMap((outage) => {
    if (!inForce(route, outage.start)) return [];
    const start = outage.start + coverMs(walk.flow, route, outage.start);
    return start < outage.end ? [{ ...outage, start }] : [];
  });
}

/**
 * SME E2 starvation of a unit: each feed route's upstream outage (recorded stops and, recursively, the
 * upstream unit's own starvation) after its buffer cover; while alternate routes exist, only the time
 * every alternate's upstream is out too.
 */
function starvationOf(unitId: string, walk: Walk): Outage[] {
  if (walk.depth >= walk.flow.maxDepth || walk.visiting.has(unitId)) return [];
  const next: Walk = {
    ...walk,
    depth: walk.depth + 1,
    visiting: new Set([...walk.visiting, unitId]),
  };
  const routes = walk.flow.routes.filter((r) => r.toUnitId === unitId);
  const feeds = routes.filter((r) => r.role === 'feed');
  let starved = mergedPerCause(feeds.flatMap((r) => starvedBy(r, next)));
  for (const alternate of routes.filter((r) => r.role === 'alternate')) {
    starved = intersect(starved, union(outagesOf(alternate.fromUnitId, next)));
  }
  return starved;
}

/** A starved piece as a derived stop of the unit, charged to the upstream cause (its event, revision, occurrence). */
function derivedEvent(o: Outage): LossEvent {
  return {
    ...o.cause,
    physicalType: 'downtime',
    start: new Date(o.start),
    end: new Date(o.end),
    scheduleClass: 'external',
    oeeComponent: 'availability',
    impactMode: 'full_stop',
    impactFraction: null,
    quantity: null,
    plannedEnd: null,
    transition: null,
    recoveryOfEventId: null,
    streamId: null,
    starvedFrom: o.originUnitId,
  };
}

type DerivedOccurrence = PeriodAccountingInput['occurrences'] extends
  | ReadonlyArray<infer O>
  | undefined
  ? O
  : never;

/**
 * OD4: one span per derived occurrence, from the starvation onset at the unit to its end there (open while the
 * cause is open). Without a buffer it is the cause's own span; a cause whose first part lies before the
 * look-back starts at its earliest upstream event inside it (the loader's stops).
 */
function derivedOccurrences(
  starved: readonly Outage[],
  inWindow: ReadonlySet<string>,
): DerivedOccurrence[] {
  const spans = new Map<string, DerivedOccurrence>();
  for (const o of starved) {
    const id = o.cause.occurrenceId;
    if (!inWindow.has(id)) continue;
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
 * SME E2 / F06 (7.7a): derived starvation stops of the period's unit, one piece per upstream cause (no union
 * across causes), as availability causes charged to the upstream stop (`starvedFrom` = its unit, schedule class
 * external). An upstream stop first consumes the buffer's usable cover (100 t at 20 t/h = 5 h: a 2 h stop costs
 * nothing, a 7 h stop 2 h of starvation). The unit's own recorded stops are not cut out: they compete with the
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
  const window = [
    { start: input.window.start.getTime(), end: input.window.end.getTime() },
  ];
  const events = intersect(starved, window).map(derivedEvent);
  const inWindow = new Set(events.map((e) => e.occurrenceId));
  return { events, occurrences: derivedOccurrences(starved, inWindow) };
}

/** The derived starvation stops of the period's unit (`deriveStarvation(input).events`). */
export function starvationStops(input: PeriodAccountingInput): LossEvent[] {
  return deriveStarvation(input).events;
}
