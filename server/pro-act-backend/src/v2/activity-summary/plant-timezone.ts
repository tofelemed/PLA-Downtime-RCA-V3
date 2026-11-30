import { EntityManager } from 'typeorm';

/** The plant's own zone: the plant owns it (Task 1.4); sites only carry a copy. */
const PLANT_ZONE_SQL = `SELECT t."timezone" FROM "tenants" t WHERE t."id" = $1 LIMIT 1`;

/**
 * Whether Postgres knows a zone name, asked once per name and process: `pg_timezone_names` is built by
 * scanning the zone files (~45 ms per query, perf audit P05), and its contents only change with a server
 * upgrade, which restarts the application too.
 */
const knownZones = new Map<string, Promise<boolean>>();

function postgresKnowsZone(
  manager: EntityManager,
  zone: string,
): Promise<boolean> {
  let known = knownZones.get(zone);
  if (!known) {
    known = manager
      .query<
        Array<{ known: boolean }>
      >('SELECT EXISTS (SELECT 1 FROM pg_timezone_names WHERE "name" = $1) AS "known"', [zone])
      .then((rows) => rows[0]?.known === true);
    // a failed lookup is retried on the next call instead of being remembered
    known.catch(() => knownZones.delete(zone));
    knownZones.set(zone, known);
  }
  return known;
}

/**
 * Plant timezone for plant-local days: the plant's (Task 1.5 hygiene: no site copy), else UTC for a plant
 * without one — only zones Postgres knows, since callers pass it to `AT TIME ZONE`.
 */
export async function plantTimezone(
  manager: EntityManager,
  tenantId: string,
): Promise<string> {
  const [row] = await manager.query<Array<{ timezone: string | null }>>(
    PLANT_ZONE_SQL,
    [tenantId],
  );
  const zone = row?.timezone;
  if (zone && (await postgresKnowsZone(manager, zone))) return zone;
  return 'UTC';
}
