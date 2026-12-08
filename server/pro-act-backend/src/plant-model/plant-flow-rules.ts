import { toDec } from '../domain/actuals/decimal';
import { invalid } from '../profiles/profile-errors';

/** SME E2 default: a recorded level is the cover of upstream stops starting up to 24 h after it. */
export const MAX_LEVEL_AGE_SECONDS = 86_400;

/** The quantities of a route body (decimal strings). */
export interface RouteQuantities {
  usableInventory?: string | null;
  minOperatingLevel?: string | null;
  maxOperatingLevel?: string | null;
  inventoryUom?: string | null;
  drawRatePerHour?: string | null;
  /** F04: share of the downstream unit's supply, (0, 1]; null = a required feed */
  feedShare?: string | null;
  /** F05: buffer refill rate per hour (> 0), required with a buffer on a new version */
  refillRatePerHour?: string | null;
}

/**
 * SME E2 route rules (422): a buffer (usable inventory or an upper operating level) needs its inventory
 * unit and the downstream draw rate (> 0) that turns it into cover, and (F05, 7.7b) its refill rate; limits are
 * ordered.
 */
export function assertRouteQuantities(input: RouteQuantities): void {
  const buffered =
    input.usableInventory != null || input.maxOperatingLevel != null;
  const draw = toDec(input.drawRatePerHour ?? null);
  if (buffered && (!input.inventoryUom?.trim() || !draw || draw.lte(0))) {
    throw invalid(
      'BUFFER_INCOMPLETE',
      'a buffer needs inventoryUom and a drawRatePerHour > 0',
    );
  }
  const refill = toDec(input.refillRatePerHour ?? null);
  if (buffered && (!refill || refill.lte(0))) {
    throw invalid(
      'BUFFER_REFILL_REQUIRED',
      'a buffer needs a refillRatePerHour > 0 (how fast it fills again while supply runs)',
    );
  }
  const min = toDec(input.minOperatingLevel ?? null);
  const max = toDec(input.maxOperatingLevel ?? null);
  if (min && max && !max.gt(min)) {
    throw invalid(
      'INVALID_LIMITS',
      'maxOperatingLevel must be above minOperatingLevel',
    );
  }
}

/**
 * F04 (7.7b): $1 tenant, $2 to-unit, $3 the route's from-unit, $4 / $5 its validity — Σ of the partial shares of the
 * other approved feed routes into the unit overlapping that validity (a conservative bound on the shares in force).
 */
export const OTHER_FEED_SHARES_SQL = `SELECT COALESCE(SUM("feed_share"), 0)::text AS "total"
  FROM "plant_flow_routes"
 WHERE "tenant_id" = $1 AND "to_unit_id" = $2 AND "from_unit_id" <> $3 AND "state" = 'approved'
   AND "route_role" = 'feed' AND "feed_share" IS NOT NULL
   AND tstzrange("effective_from", "effective_to", '[)') && tstzrange($4, $5, '[)')`;

/** $1 tenant, $2 the new route's to-unit, $3 its from-unit, $4 / $5 its validity: a path back closes a cycle. */
export const CYCLE_SQL = `WITH RECURSIVE reach("unit_id", "depth") AS (
    SELECT $2::uuid, 0
  UNION
    SELECT r."to_unit_id", reach."depth" + 1
      FROM "plant_flow_routes" r JOIN reach ON r."from_unit_id" = reach."unit_id"
     WHERE r."tenant_id" = $1 AND r."state" = 'approved' AND reach."depth" < 32
       AND tstzrange(r."effective_from", r."effective_to", '[)') && tstzrange($4, $5, '[)'))
SELECT 1 FROM reach WHERE "unit_id" = $3::uuid LIMIT 1`;
