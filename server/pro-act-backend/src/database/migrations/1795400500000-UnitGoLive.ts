import { MigrationInterface, QueryRunner } from 'typeorm';

const NAME = 'UnitGoLive1795400500000';
const ACTION = 'unit.went_live';

/** A SQL string literal: migrations bind no parameters (db/README.md release recipe). */
const lit = (value: string): string => `'${value.replace(/'/g, "''")}'`;

/**
 * P7 7.8 (D-P7-10, OD3): a unit's live state. `live_from`, `live_by` and `live_readiness` on `units`; `live_by` has no
 * foreign key, like every actor column (users are never deleted and the history names the actor). Units that are not
 * retired, with an approved production profile and at least one current period, are backfilled live from their first
 * period start with `live_readiness = {"basis":"migration"}` (never NULL, which would read as a passed gate) and one
 * "System (migration)" history entry each. `down` removes those entries (under a retention cutoff: `audit_log` is
 * append-only), then the columns.
 */
export class UnitGoLive1795400500000 implements MigrationInterface {
  name = NAME;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "units" ADD "live_from" TIMESTAMP WITH TIME ZONE, ADD "live_by" uuid, ADD "live_readiness" jsonb`,
    );
    await queryRunner.query(
      `UPDATE "units" u SET "live_from" = f."first_start", "live_by" = NULL,
              "live_readiness" = '{"basis":"migration"}'::jsonb
         FROM (SELECT p."unit_id", min(p."utc_start") AS "first_start"
                 FROM "current_production_periods" p GROUP BY p."unit_id") f
        WHERE f."unit_id" = u."id" AND u."retired_at" IS NULL
          AND EXISTS (SELECT 1 FROM "production_profiles" pr
                       WHERE pr."unit_id" = u."id" AND pr."state" = 'approved')`,
    );
    await queryRunner.query(
      `INSERT INTO "audit_log" ("tenant_id", "actor_id", "service", "action", "entity_type", "entity_id",
              "revision", "reason", "detail", "at")
       SELECT u."tenant_id", NULL, 'migration', ${lit(ACTION)}, 'unit', u."id", u."row_version",
              'Live before the go-live gate (checks not run)',
              jsonb_build_object('migration', ${lit(NAME)}::text, 'liveFrom', u."live_from"), now()
         FROM "units" u
        WHERE u."live_readiness" ->> 'basis' = 'migration'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await removeHistory(queryRunner);
    await queryRunner.query(
      `ALTER TABLE "units" DROP COLUMN "live_readiness", DROP COLUMN "live_by", DROP COLUMN "live_from"`,
    );
  }
}

/** The backfill's history entries, deleted under a retention cutoff declared for this transaction only. */
async function removeHistory(queryRunner: QueryRunner): Promise<void> {
  const own = !queryRunner.isTransactionActive;
  if (own) await queryRunner.startTransaction();
  try {
    await queryRunner.query(
      `SELECT set_config('app.audit_retention_cutoff', 'infinity', true)`,
    );
    await queryRunner.query(
      `DELETE FROM "audit_log" WHERE "entity_type" = 'unit' AND "action" = ${lit(ACTION)}
          AND "service" = 'migration' AND "detail" ->> 'migration' = ${lit(NAME)}`,
    );
    await queryRunner.query(
      `SELECT set_config('app.audit_retention_cutoff', '', true)`,
    );
    if (own) await queryRunner.commitTransaction();
  } catch (error) {
    if (own) await queryRunner.rollbackTransaction();
    throw error;
  }
}
