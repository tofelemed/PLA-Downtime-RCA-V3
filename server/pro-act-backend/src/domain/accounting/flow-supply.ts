import { Dec, toDec, ZERO } from '../actuals/decimal';
import { bufferedOutages } from './flow-buffer';
import type { FlowInput, FlowRoute, SupplyOutage } from './flow.types';
import type { LossEvent } from './loss-event.types';

/** D-P7-8: the event kinds that can starve a downstream unit (read by `UPSTREAM_STOPS_SQL` and the event recalc). */
export const STARVING_PHYSICAL_TYPES = ['downtime', 'slowdown'] as const;

/** The recursive walk up the flow map (depth limit, cycle cut). */
export interface Walk {
  flow: FlowInput;
  asOf: number;
  depth: number;
  visiting: ReadonlySet<string>;
}

const ONE = new Dec(1);

const inForce = (route: FlowRoute, at: number) =>
  route.from.getTime() <= at && (route.to === null || route.to.getTime() > at);

/**
 * D-P7-7: how much of its supply a recorded upstream event takes away: a stop 1, a fractional downtime or a
 * slowdown its fraction f (in (0, 1]); null when it takes none (no impact, no fraction).
 */
export function outFractionOf(event: LossEvent): Dec | null {
  if (event.impactMode === 'none') return null;
  const partial =
    event.impactMode === 'fractional' || event.physicalType === 'slowdown';
  if (!partial)
    return (STARVING_PHYSICAL_TYPES as readonly string[]).includes(
      event.physicalType,
    )
      ? ONE
      : null;
  const f = toDec(event.impactFraction);
  return f && f.gt(ZERO) ? Dec.min(ONE, f) : null;
}

/**
 * D-P7-7: `max(max over required feeds of f, min(1, Σ over partial feeds of share × f))` — a required feed (share
 * null) out at 0.4 starves 0.4, two partial feeds of 0.5 both out starve 1.
 */
export function starvedFraction(
  feeds: ReadonlyArray<{ share: Dec | null; fraction: Dec }>,
): Dec {
  const required = feeds
    .filter((f) => f.share === null)
    .reduce((max, f) => Dec.max(max, f.fraction), ZERO);
  const partial = feeds
    .filter((f) => f.share !== null)
    .reduce((sum, f) => sum.plus((f.share as Dec).mul(f.fraction)), ZERO);
  return Dec.max(required, Dec.min(ONE, partial));
}

/** The unit's recorded starving events as supply outages (open events to `asOf`). */
function recordedOutages(unitId: string, walk: Walk): SupplyOutage[] {
  return walk.flow.upstreamStops
    .filter((s) => s.unitId === unitId)
    .flatMap((s) => {
      const fraction = outFractionOf(s.event);
      const start = s.event.start.getTime();
      const end = (s.event.end ?? new Date(walk.asOf)).getTime();
      if (!fraction || end <= start) return [];
      return [{ start, end, fraction, cause: s.event, originUnitId: unitId }];
    });
}

/** F04 / F05: a unit's supply outages to its downstream, per cause: its recorded events and its own starvation. */
export function supplyOutages(unitId: string, walk: Walk): SupplyOutage[] {
  return [...recordedOutages(unitId, walk), ...starvationOf(unitId, walk)];
}

interface Feed {
  share: Dec | null;
  outages: readonly SupplyOutage[];
}

function feedOf(route: FlowRoute, walk: Walk): Feed {
  const upstream = supplyOutages(route.fromUnitId, walk).filter((o) =>
    inForce(route, o.start),
  );
  const ctx = {
    levels: walk.flow.levels,
    maxLevelAgeSeconds: walk.flow.maxLevelAgeSeconds,
    from: walk.flow.from.getTime(),
  };
  return {
    share: toDec(route.feedShare),
    outages: bufferedOutages(route, upstream, ctx).outages,
  };
}

const activeIn = (outages: readonly SupplyOutage[], t0: number, t1: number) =>
  outages.filter((o) => o.start <= t0 && o.end >= t1);

const combined = (outages: readonly SupplyOutage[]) =>
  Dec.min(
    ONE,
    outages.reduce((s, o) => s.plus(o.fraction), ZERO),
  );

function edgesOf(groups: ReadonlyArray<readonly SupplyOutage[]>): number[] {
  const set = new Set<number>(
    groups.flatMap((g) => g.flatMap((o) => [o.start, o.end])),
  );
  return [...set].sort((a, b) => a - b);
}

/**
 * The causes of one feed that take a full-stop piece (review part 2 I1): the causes fully out on their own when the
 * feed has any (a supplier's trip, not its earlier derate), else every cause (partial causes that together reach 1).
 */
function fullCauses(on: readonly SupplyOutage[]): readonly SupplyOutage[] {
  const whole = on.filter((o) => o.fraction.gte(ONE));
  return whole.length ? whole : on;
}

/**
 * OD5 pieces of one elementary span: starved 1 → a full-stop piece (fraction 1) for the causes on the feeds that
 * make it 1 (required feeds fully out, else the partial feeds), within each feed the causes fully out on their own
 * when there are any (`fullCauses`); below 1 → a fractional piece of share × f per cause (a required feed: f). One
 * piece per cause event (the larger fraction wins on a diamond).
 */
function piecesIn(feeds: readonly Feed[], t0: number, t1: number) {
  const active = feeds.map((f) => ({ ...f, on: activeIn(f.outages, t0, t1) }));
  const terms = active.map((f) => ({
    share: f.share,
    fraction: combined(f.on),
  }));
  const starved = starvedFraction(terms);
  if (starved.lte(ZERO)) return [];
  const full = starved.gte(ONE);
  const requiredOut = active.filter(
    (f, i) => f.share === null && terms[i].fraction.gte(ONE),
  );
  const sources = full
    ? requiredOut.length
      ? requiredOut
      : active.filter((f) => f.share !== null)
    : active;
  const byCause = new Map<string, SupplyOutage>();
  for (const feed of sources) {
    for (const o of full ? fullCauses(feed.on) : feed.on) {
      const fraction = full ? ONE : (feed.share ?? ONE).mul(o.fraction);
      const held = byCause.get(o.cause.eventId);
      if (!held || fraction.gt(held.fraction))
        byCause.set(o.cause.eventId, { ...o, start: t0, end: t1, fraction });
    }
  }
  return [...byCause.values()];
}

/** The time where an alternate's supplier is fully out (its combined out-fraction 1). */
function fullyOut(outages: readonly SupplyOutage[]) {
  const edges = edgesOf([outages]);
  const windows: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < edges.length - 1; i++) {
    if (!combined(activeIn(outages, edges[i], edges[i + 1])).gte(ONE)) continue;
    const last = windows[windows.length - 1];
    if (last && last.end === edges[i]) last.end = edges[i + 1];
    else windows.push({ start: edges[i], end: edges[i + 1] });
  }
  return windows;
}

function gated(
  pieces: readonly SupplyOutage[],
  windows: ReadonlyArray<{ start: number; end: number }>,
): SupplyOutage[] {
  return pieces.flatMap((p) =>
    windows.flatMap((w) => {
      const start = Math.max(p.start, w.start);
      const end = Math.min(p.end, w.end);
      return end > start ? [{ ...p, start, end }] : [];
    }),
  );
}

const sameKey = (a: SupplyOutage, b: SupplyOutage) =>
  a.cause.eventId === b.cause.eventId &&
  a.originUnitId === b.originUnitId &&
  a.fraction.eq(b.fraction) &&
  (a.flags ?? []).join() === (b.flags ?? []).join();

/** Adjacent pieces of one cause at one fraction joined, ordered by start then cause. */
function joined(pieces: readonly SupplyOutage[]): SupplyOutage[] {
  const sorted = [...pieces].sort(
    (a, b) =>
      a.cause.eventId.localeCompare(b.cause.eventId) || a.start - b.start,
  );
  const result: SupplyOutage[] = [];
  for (const piece of sorted) {
    const last = result[result.length - 1];
    if (last && sameKey(last, piece) && last.end === piece.start) {
      last.end = piece.end;
      continue;
    }
    result.push({ ...piece });
  }
  return result.sort(
    (a, b) =>
      a.start - b.start || a.cause.eventId.localeCompare(b.cause.eventId),
  );
}

/**
 * SME E2 / F04 / F05: starvation of a unit, per cause. Each feed route's upstream outages (recorded events and,
 * recursively, the upstream unit's own starvation) pass its buffer; at every instant the starved fraction follows
 * D-P7-7 and gives full-stop or fractional pieces per cause (OD5). An alternate route only gates the pieces (the unit
 * starves while every alternate's supplier is fully out too); the cause stays the feed's.
 */
export function starvationOf(unitId: string, walk: Walk): SupplyOutage[] {
  if (walk.depth >= walk.flow.maxDepth || walk.visiting.has(unitId)) return [];
  const next: Walk = {
    ...walk,
    depth: walk.depth + 1,
    visiting: new Set([...walk.visiting, unitId]),
  };
  const routes = walk.flow.routes.filter((r) => r.toUnitId === unitId);
  const feeds = routes
    .filter((r) => r.role === 'feed')
    .map((r) => feedOf(r, next));
  const edges = edgesOf(feeds.map((f) => f.outages));
  let pieces: SupplyOutage[] = [];
  for (let i = 0; i < edges.length - 1; i++)
    pieces.push(...piecesIn(feeds, edges[i], edges[i + 1]));
  for (const alternate of routes.filter((r) => r.role === 'alternate'))
    pieces = gated(pieces, fullyOut(supplyOutages(alternate.fromUnitId, next)));
  return joined(pieces);
}
