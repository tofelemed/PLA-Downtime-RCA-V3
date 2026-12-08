import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P7 7.5 (D-P7-4, D14): `failure_events_v` counts a confirmed functional failure on an unplanned **or not classified**
 * (`unknown`, the MQTT default) stop, as the TS rule `isFunctionalFailure` (`domain/reliability/stop-definition.ts`)
 * does. The view is rebuilt from FailureDetail's definition (`1793921000000`, as `1794070000000-CoreTenantUuid`
 * recreated it from `pg_get_viewdef`); only the unplanned predicate changes. The RLS role keeps its grant.
 * `down` restores the unplanned-only view.
 */
const RLS_ROLE = 'proact_rls_user';
const ACTIVE = `e."physical_state" IN ('open', 'closed') AND (e."event_type" = 'FailureWO' OR e."physical_type" = 'downtime')`;
const CODED = `NULLIF(btrim(e."failure_mode"), '') IS NOT NULL`;
const SEVERITY = `, (array_agg(e."failure_severity" ORDER BY e."start_time", e."id") FILTER (WHERE e."failure_severity" IS NOT NULL))[1] AS "failure_severity"`;

const confirmed = (unplanned: string) =>
  `${unplanned} AND (e."failure_severity" IN ('critical', 'degraded') OR (e."failure_severity" IS NULL AND ${CODED}))`;

const viewSql = (failureStop: string) =>
  `CREATE VIEW "failure_events_v" AS SELECT e."tenant_id", e."unit_id", e."occurrence_id", ` +
  `(array_agg(e."asset_id" ORDER BY e."start_time", e."id") FILTER (WHERE e."asset_id" IS NOT NULL))[1] AS "asset_id", ` +
  `min(e."start_time") AS "start_time", ` +
  `CASE WHEN bool_or(e."end_time" IS NULL) THEN NULL ELSE max(e."end_time") END AS "restored_at", ` +
  `NULL::timestamptz AS "repair_start", NULL::timestamptz AS "repair_end", ` +
  `CASE WHEN bool_or(${failureStop}) THEN 'unplanned_stop_with_failure_code' ELSE 'failure_work_order' END AS "source", ` +
  `min(NULLIF(btrim(e."failure_mode"), '')) AS "failure_mode", min(e."work_order_id") AS "work_order_id"${SEVERITY} ` +
  `FROM "production_events" e WHERE ${ACTIVE} ` +
  `GROUP BY e."tenant_id", e."unit_id", e."occurrence_id" ` +
  `HAVING bool_or(e."event_type" = 'FailureWO') OR bool_or(${failureStop})`;

const UNPLANNED_OR_UNKNOWN = `e."physical_type" = 'downtime' AND e."schedule_class" IN ('unplanned', 'unknown')`;
const UNPLANNED_ONLY = `e."physical_type" = 'downtime' AND e."schedule_class" = 'unplanned'`;

export class FailureEventsUnplannedOrUnknown1795510100000
  implements MigrationInterface
{
  name = 'FailureEventsUnplannedOrUnknown1795510100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.replaceView(queryRunner, confirmed(UNPLANNED_OR_UNKNOWN));
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.replaceView(queryRunner, confirmed(UNPLANNED_ONLY));
  }

  private async replaceView(
    queryRunner: QueryRunner,
    failureStop: string,
  ): Promise<void> {
    await queryRunner.query(`DROP VIEW "failure_events_v"`);
    await queryRunner.query(viewSql(failureStop));
    const roles = (await queryRunner.query(
      `SELECT 1 FROM pg_roles WHERE rolname = $1`,
      [RLS_ROLE],
    )) as unknown[];
    if (roles.length > 0) {
      await queryRunner.query(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON "failure_events_v" TO ${RLS_ROLE}`,
      );
    }
  }
}
