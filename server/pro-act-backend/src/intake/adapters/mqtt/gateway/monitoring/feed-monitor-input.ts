import { EntityManager } from 'typeorm';
import { buildPeriods } from '../../../../../domain/periods/period-builder';
import { readGrains } from '../../../../../periods/period-grain-lookup';
import { loadPieces } from '../../../../../periods/period-pieces.loader';
import { GatewayState } from '../entities/gateway-status.entity';
import { GatewayProfile } from '../gateway-profile';
import { FeedMonitorInput, FeedPlaEvent, FeedSlot } from './feed-conditions';

const HOUR_MS = 3_600_000;
/** a PLA event of a slot's date ends at most a day before the slot end; one day of margin */
const EVENT_MARGIN_MS = 24 * HOUR_MS;
/** a period ending in the span starts at most a day and a DST hour before it; pieces are read from two days back */
const PIECE_MARGIN_MS = 48 * HOUR_MS;

/** One active gateway connection the monitor watches. */
export interface MonitoredConnection {
  tenantId: string;
  connectionId: string;
  monitoring: GatewayProfile['monitoring'];
}

/** The span the monitor reads: slots ending in `[from, to)` (half-open). */
export interface FeedSpan {
  from: Date;
  to: Date;
}

/** The connection's PLA events of the units, with their production date and shift (I10). */
const PLA_EVENTS_SQL = `SELECT e."id"::text AS "id", n."code" AS "unitCode", e."start_time" AS "start", e."end_time" AS "end",
       e."declared_figures"->>'sourceStatus' AS "sourceStatus", e."retracted_at" IS NOT NULL AS "retracted",
       to_char(e."production_date", 'YYYY-MM-DD') AS "productionDate", e."shift_name" AS "shiftName"
  FROM "production_events" e JOIN "units" n ON n."id" = e."unit_id"
 WHERE e."tenant_id" = $1 AND e."source_connection_id" = $2 AND e."event_id" LIKE 'pla:%'
   AND n."code" = ANY($3::text[]) AND e."end_time" IS NOT NULL AND e."end_time" >= $4 AND e."start_time" <= $5
 ORDER BY e."start_time", e."id"`;

const GATEWAYS_SQL = `SELECT "gateway_id" AS "gatewayId", "state", "received_at" AS "receivedAt",
       "heartbeat_interval_s" AS "heartbeatIntervalS", "offline_since" AS "offlineSince"
  FROM "gateway_status" WHERE "tenant_id" = $1 AND "connection_id" = $2 ORDER BY "gateway_id"`;

interface GatewayRow {
  gatewayId: string;
  state: GatewayState;
  receivedAt: Date;
  heartbeatIntervalS: number;
  offlineSince: Date | null;
}

/** The span of a run at `now`: slots that ended within the look-back. */
export function feedSpanOf(now: Date, lookbackHours: number): FeedSpan {
  return { from: new Date(now.getTime() - lookbackHours * HOUR_MS), to: now };
}

/**
 * What `feedConditions` needs for one connection: its gateways, the slots of its PLA units that ended in the span
 * (P4 4.6b: the periods the calendar and the PLA cadence give, one per shift or per day; fully excluded ones left
 * out), and its PLA events of those units around the span (retracted ones included: they cover nothing).
 */
export async function loadFeedInput(
  manager: EntityManager,
  connection: MonitoredConnection,
  span: FeedSpan,
): Promise<FeedMonitorInput> {
  const { tenantId, connectionId, monitoring } = connection;
  const units = monitoring.plaUnits;
  const gateways = await manager.query<GatewayRow[]>(GATEWAYS_SQL, [
    tenantId,
    connectionId,
  ]);
  if (units.length === 0) {
    return { connectionId, monitoring, gateways, slots: [], plaEvents: [] };
  }
  const slots = await loadSlots(manager, tenantId, units, span);
  const plaEvents = await manager.query<FeedPlaEvent[]>(PLA_EVENTS_SQL, [
    tenantId,
    connectionId,
    units,
    new Date(span.from.getTime() - EVENT_MARGIN_MS),
    span.to,
  ]);
  return { connectionId, monitoring, gateways, slots, plaEvents };
}

/**
 * The non-excluded periods of the units that end in the span, as the cadence builds them (P4 4.4): none on a date no
 * approved loss accounting version covers, where no period is created.
 */
async function loadSlots(
  manager: EntityManager,
  tenantId: string,
  units: readonly string[],
  span: FeedSpan,
): Promise<FeedSlot[]> {
  const ids = await unitIdsByCode(manager, tenantId, units);
  const codeOf = new Map([...ids].map(([code, id]) => [id, code]));
  const pieces = await loadPieces(manager, {
    tenantId,
    unitIds: [...ids.values()],
    from: new Date(span.from.getTime() - PIECE_MARGIN_MS),
    to: span.to,
  });
  const { grainOf, uncovered } = await readGrains(manager, tenantId, pieces);
  const noPeriods = new Set(uncovered.map((p) => `${p.unitId}|${p.localDate}`));
  return buildPeriods(pieces, grainOf)
    .filter((p) => !noPeriods.has(`${p.unitId}|${p.localDate}`))
    .filter((p) => !p.isExcluded && p.utcEnd >= span.from && p.utcEnd < span.to)
    .map((p) => ({
      unitCode: codeOf.get(p.unitId) ?? p.unitId,
      localDate: p.localDate,
      shiftName: p.shiftName,
      utcStart: p.utcStart,
      utcEnd: p.utcEnd,
    }))
    .sort(
      (a, b) =>
        a.utcEnd.getTime() - b.utcEnd.getTime() ||
        a.unitCode.localeCompare(b.unitCode),
    );
}

/** Unit code → unit id of the tenant's units with those codes. */
export async function unitIdsByCode(
  manager: EntityManager,
  tenantId: string,
  codes: readonly string[],
): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map();
  const rows = await manager.query<Array<{ id: string; code: string }>>(
    `SELECT "id"::text AS "id", "code" FROM "units" WHERE "tenant_id" = $1 AND "code" = ANY($2::text[])`,
    [tenantId, [...codes]],
  );
  return new Map(rows.map((row) => [row.code, row.id]));
}
