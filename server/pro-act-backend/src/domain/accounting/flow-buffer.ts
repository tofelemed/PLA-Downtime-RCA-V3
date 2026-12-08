import { Dec, toDec, ZERO } from '../actuals/decimal';
import type { BufferLevel, FlowRoute, SupplyOutage } from './flow.types';

/** Line flag: a stored buffered route without a refill rate; each upstream stop gets the full cover (F05). */
export const BUFFER_REFILL_UNKNOWN = 'buffer_refill_unknown';

const MS_PER_HOUR = 3_600_000;

export interface BufferContext {
  levels: readonly BufferLevel[];
  maxLevelAgeSeconds: number;
  /** the look-back start (ms): the simulation starts here */
  from: number;
}

const ofRoute = (route: FlowRoute, levels: readonly BufferLevel[]) =>
  levels
    .filter(
      (l) => l.fromUnitId === route.fromUnitId && l.toUnitId === route.toUnitId,
    )
    .sort((a, b) => a.at.getTime() - b.at.getTime());

/** A recorded level above the lowest operating level, never below 0. */
function usableOfLevel(route: FlowRoute, level: BufferLevel): Dec {
  const usable = new Dec(level.level).minus(toDec(route.minLevel) ?? ZERO);
  return usable.gt(ZERO) ? usable : ZERO;
}

/** The usable buffer at `at`: the latest recorded level not older than the limit, else the configured inventory. */
function usableAt(route: FlowRoute, ctx: BufferContext, at: number): Dec {
  const recorded = ofRoute(route, ctx.levels)
    .filter(
      (l) =>
        l.at.getTime() <= at &&
        at - l.at.getTime() <= ctx.maxLevelAgeSeconds * 1000,
    )
    .pop();
  if (recorded) return usableOfLevel(route, recorded);
  return toDec(route.usableInventory) ?? ZERO;
}

/** Combined out-fraction of the outages active over `[start, end)`, at most 1. */
function outOver(outages: readonly SupplyOutage[], start: number, end: number) {
  const active = outages.filter((o) => o.start <= start && o.end >= end);
  const sum = active.reduce((s, o) => s.plus(o.fraction), ZERO);
  return { active, fraction: Dec.min(1, sum) };
}

const msFor = (quantity: Dec, perHour: Dec) =>
  quantity
    .div(perHour)
    .mul(MS_PER_HOUR)
    .toDecimalPlaces(0, Dec.ROUND_FLOOR)
    .toNumber();

interface Tank {
  level: Dec;
  cap: Dec | null;
}

/** Continuous outage groups (touching parts joined), whatever their causes. */
function continuousGroups(outages: readonly SupplyOutage[]): SupplyOutage[][] {
  const sorted = [...outages].sort(
    (a, b) => a.start - b.start || a.end - b.end,
  );
  const groups: SupplyOutage[][] = [];
  let groupEnd = Number.NEGATIVE_INFINITY;
  for (const o of sorted) {
    if (o.start <= groupEnd) groups[groups.length - 1].push(o);
    else groups.push([o]);
    groupEnd = Math.max(groupEnd, o.end);
  }
  return groups;
}

/**
 * Stored routes without a refill rate (today's rule): each continuous upstream outage starts from the full cover at
 * its start and drains once over the whole outage, whatever its reason split or cause mix (P7 review I1); each
 * cause keeps its pieces inside the starved part.
 */
function fullCoverEach(
  route: FlowRoute,
  outages: readonly SupplyOutage[],
  ctx: BufferContext,
  draw: Dec,
): SupplyOutage[] {
  return continuousGroups(outages).flatMap((group) => {
    const start = group[0].start;
    const tank: Tank = { level: usableAt(route, ctx, start), cap: null };
    const points = pointsOf(group, [], start);
    const pieces: SupplyOutage[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const span = { t0: points[i], t1: points[i + 1], refill: ZERO, draw };
      pieces.push(...step(tank, span, group));
    }
    return pieces.map((o) => ({
      ...o,
      flags: [...(o.flags ?? []), BUFFER_REFILL_UNKNOWN],
    }));
  });
}

/** Cut points of the simulation: outage edges and recorded levels from the start on. */
function pointsOf(
  outages: readonly SupplyOutage[],
  levels: readonly BufferLevel[],
  start: number,
) {
  const times = [
    ...outages.flatMap((o) => [o.start, o.end]),
    ...levels.map((l) => l.at.getTime()),
  ];
  const points = new Set<number>([start, ...times.filter((t) => t > start)]);
  return [...points].sort((a, b) => a - b);
}

/** One step `[t0, t1)`: drain while supply is out (starved once empty), else refill up to the cap. */
function step(
  tank: Tank,
  span: { t0: number; t1: number; refill: Dec; draw: Dec },
  outages: readonly SupplyOutage[],
): SupplyOutage[] {
  const { t0, t1 } = span;
  const out = outOver(outages, t0, t1);
  const hours = new Dec(t1 - t0).div(MS_PER_HOUR);
  if (out.fraction.lte(ZERO)) {
    const filled = tank.level.plus(span.refill.mul(hours));
    tank.level = tank.cap ? Dec.min(tank.cap, filled) : filled;
    return [];
  }
  const rate = span.draw.mul(out.fraction);
  if (tank.level.gte(rate.mul(hours))) {
    tank.level = tank.level.minus(rate.mul(hours));
    return [];
  }
  const empty = t0 + msFor(tank.level, rate);
  tank.level = ZERO;
  return empty < t1
    ? out.active.map((o) => ({ ...o, start: empty, end: t1 }))
    : [];
}

/**
 * F05 (D-P7-7): the buffer simulation from the look-back start. It starts from the latest recorded level (not older
 * than the limit), else the usable inventory; drains at draw rate × out-fraction while supply is out; refills at the
 * refill rate while supply runs, capped at the usable inventory; a recorded level resets it. Starved pieces keep
 * their cause and fraction.
 */
function simulate(
  route: FlowRoute,
  outages: readonly SupplyOutage[],
  ctx: BufferContext,
  rates: { draw: Dec; refill: Dec },
): SupplyOutage[] {
  const levels = ofRoute(route, ctx.levels);
  const start = Math.min(ctx.from, ...outages.map((o) => o.start));
  const tank: Tank = {
    level: usableAt(route, ctx, start),
    cap: toDec(route.usableInventory),
  };
  const points = pointsOf(outages, levels, start);
  const pieces: SupplyOutage[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const reset = levels.filter((l) => l.at.getTime() === points[i]).pop();
    if (reset) tank.level = usableOfLevel(route, reset);
    const span = { t0: points[i], t1: points[i + 1], ...rates };
    pieces.push(...step(tank, span, outages));
  }
  return pieces;
}

/**
 * F05: the part of a feed route's supply outages that reaches the downstream unit after the route's buffer. Without
 * a buffer (no draw rate, no usable inventory and no recorded level) the outages pass through unchanged; a buffered
 * route without a refill rate keeps today's full cover per outage and says so (`refillUnknown`).
 */
export function bufferedOutages(
  route: FlowRoute,
  outages: readonly SupplyOutage[],
  ctx: BufferContext,
): { outages: SupplyOutage[]; refillUnknown: boolean } {
  const draw = toDec(route.drawRatePerHour);
  const stocked =
    (toDec(route.usableInventory) ?? ZERO).gt(ZERO) ||
    ofRoute(route, ctx.levels).length > 0;
  if (!draw || draw.lte(ZERO) || !stocked || outages.length === 0)
    return { outages: [...outages], refillUnknown: false };
  const refill = toDec(route.refillRatePerHour);
  if (!refill || refill.lte(ZERO))
    return {
      outages: fullCoverEach(route, outages, ctx, draw),
      refillUnknown: true,
    };
  return {
    outages: simulate(route, outages, ctx, { draw, refill }),
    refillUnknown: false,
  };
}
