import {
  BufferLevel,
  FlowInput,
  FlowRoute,
  LossEvent,
  PeriodAccounting,
} from '../../../src/domain/accounting/accounting.types';
import { Dec } from '../../../src/domain/actuals/decimal';
import { DAY_WIN, eightDp, stop } from './hdpe-engine';

/**
 * Shared P7 flow fixture (7.7a; 7.7b adds feed shares, refill rates and the parallel R1 / R2 plant). F6 / decision 30: POLY1 → DRY1 → Extruder1 → BAG1, feed
 * routes from 2026-10-30T20:30:00Z (31 Oct 00:00 Tehran), no buffer (silo unknown, 06 open point 6). Builds
 * `FlowInput`s for P5's `hdpeShift({ flow })` (Day shift of 3 Nov, 28 t/h). Not a spec.
 */
export const POLY1 = 'u-poly1';
export const DRY1 = 'u-dry1';
export const EXT1 = 'u-ext1';
export const BAG1 = 'u-bag1';

const ROUTES_FROM = new Date('2026-10-30T20:30:00Z');
const DAY_MS = 86_400_000;

type RouteKey = 'poly1Dry1' | 'dry1Ext1' | 'ext1Bag1';

function feed(fromUnitId: string, toUnitId: string): FlowRoute {
  return {
    fromUnitId,
    toUnitId,
    role: 'feed',
    usableInventory: null,
    minLevel: null,
    drawRatePerHour: null,
    feedShare: null,
    refillRatePerHour: null,
    from: ROUTES_FROM,
    to: null,
  };
}

/** the HDPE feed routes, no buffer on any of them */
export function hdpeRoutes(
  over: Partial<Record<RouteKey, Partial<FlowRoute>>> = {},
): FlowRoute[] {
  return [
    { ...feed(POLY1, DRY1), ...over.poly1Dry1 },
    { ...feed(DRY1, EXT1), ...over.dry1Ext1 },
    { ...feed(EXT1, BAG1), ...over.ext1Bag1 },
  ];
}

/** a full unplanned stop of an upstream unit, Tehran HH:MM on 3 Nov; `to` null = still open; occurrenceId = id */
export function upstream(
  unitId: string,
  id: string,
  from: string,
  to: string | null,
  over: Partial<LossEvent> = {},
): { unitId: string; event: LossEvent } {
  const event = stop(id, from, to ?? from, over);
  return { unitId, event: to === null ? { ...event, end: null } : event };
}

/** Extruder1's flow input: maxDepth 8, stops ending before `from` (default 7 days before the shift) left out */
export function flowInput(
  over: {
    routes?: FlowRoute[];
    stops?: Array<{ unitId: string; event: LossEvent }>;
    levels?: BufferLevel[];
    unitId?: string;
    from?: Date;
  } = {},
): FlowInput {
  const from = over.from ?? new Date(DAY_WIN.start.getTime() - 7 * DAY_MS);
  return {
    unitId: over.unitId ?? EXT1,
    routes: over.routes ?? hdpeRoutes(),
    upstreamStops: (over.stops ?? []).filter(
      (s) => s.event.end === null || s.event.end > from,
    ),
    levels: over.levels ?? [],
    maxLevelAgeSeconds: 86_400,
    maxDepth: 8,
    from,
  };
}

/** Generic parallel plant (not HDPE, 7.7b): reactors R1 and R2 each feed EXT1, no buffer. */
export const R1 = 'u-r1';
export const R2 = 'u-r2';

/** R1 → EXT1 and R2 → EXT1 at the given feed share (null = both required feeds) */
export function parallelRoutes(share: string | null): FlowRoute[] {
  return [
    { ...feed(R1, EXT1), feedShare: share },
    { ...feed(R2, EXT1), feedShare: share },
  ];
}

/** cause eventId → Σ line quantity of one ledger, 8 dp (lines without a cause left out) */
export function quantityByCause(
  r: PeriodAccounting,
  ledger: 'plan' | 'capacity',
): Record<string, string> {
  const sums = new Map<string, Dec>();
  for (const line of r.lines) {
    const id = line.cause?.eventId;
    if (line.ledger !== ledger || !id || new Dec(line.quantity).isZero())
      continue;
    sums.set(id, (sums.get(id) ?? new Dec(0)).plus(line.quantity));
  }
  return Object.fromEntries([...sums].map(([id, q]) => [id, eightDp(q)]));
}
