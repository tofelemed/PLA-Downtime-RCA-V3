import { EntityManager } from 'typeorm';
import { GatewayState } from '../entities/gateway-status.entity';
import { GatewayProfile } from '../gateway-profile';
import { FeedMonitorInput, FeedPlaEvent, FeedShift } from './feed-conditions';

const HOUR_MS = 3_600_000;
/** a PLA event covering a shift ends after its midpoint, at most a shift before the shift end; one day of margin */
const EVENT_MARGIN_MS = 24 * HOUR_MS;

/** One active gateway connection the monitor watches. */
export interface MonitoredConnection {
  tenantId: string;
  connectionId: string;
  monitoring: GatewayProfile['monitoring'];
}

/** The span the monitor reads: shifts ending in `[from, to)` (half-open). */
export interface FeedSpan {
  from: Date;
  to: Date;
}

const SHIFTS_SQL = `SELECT n."code" AS "unitCode", to_char(s."local_date", 'YYYY-MM-DD') AS "localDate",
       s."shift_name" AS "shiftName", s."utc_start" AS "utcStart", s."utc_end" AS "utcEnd"
  FROM "shift_instances" s JOIN "units" n ON n."id" = s."unit_id"
 WHERE s."tenant_id" = $1 AND n."tenant_id" = $1 AND n."code" = ANY($2::text[])
   AND s."is_excluded" = false AND s."utc_end" >= $3 AND s."utc_end" < $4
 ORDER BY s."utc_end", n."code"`;

/** The connection's PLA events of the units, with the production date and shift of their newest source revision. */
const PLA_EVENTS_SQL = `SELECT e."id"::text AS "id", n."code" AS "unitCode", e."start_time" AS "start", e."end_time" AS "end",
       e."declared_figures"->>'sourceStatus' AS "sourceStatus", e."retracted_at" IS NOT NULL AS "retracted",
       f."source_facts"->>'productionDate' AS "productionDate", f."source_facts"->>'shiftName' AS "shiftName"
  FROM "production_events" e JOIN "units" n ON n."id" = e."unit_id"
  LEFT JOIN LATERAL (
    SELECT r."source_facts" FROM "event_revisions" r
     WHERE r."event_id" = e."id" AND r."kind" = 'source' ORDER BY r."revision" DESC LIMIT 1
  ) f ON true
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

/** The span of a run at `now`: shifts that ended within the look-back. */
export function feedSpanOf(now: Date, lookbackHours: number): FeedSpan {
  return { from: new Date(now.getTime() - lookbackHours * HOUR_MS), to: now };
}

/**
 * What `feedConditions` needs for one connection: its gateways, the non-excluded shift instances of its PLA units
 * that ended in the span, and its PLA events of those units around the span (retracted ones included: they cover
 * nothing).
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
    return { connectionId, monitoring, gateways, shifts: [], plaEvents: [] };
  }
  const shifts = await manager.query<FeedShift[]>(SHIFTS_SQL, [
    tenantId,
    units,
    span.from,
    span.to,
  ]);
  const plaEvents = await manager.query<FeedPlaEvent[]>(PLA_EVENTS_SQL, [
    tenantId,
    connectionId,
    units,
    new Date(span.from.getTime() - EVENT_MARGIN_MS),
    span.to,
  ]);
  return { connectionId, monitoring, gateways, shifts, plaEvents };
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
