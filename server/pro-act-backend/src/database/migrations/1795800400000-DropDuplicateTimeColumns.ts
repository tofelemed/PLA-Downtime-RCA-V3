import { MigrationInterface, QueryRunner } from 'typeorm';

const VERSION_TRIGGER = 'trg_calendar_versions_published_immutable';

/** The definition columns `calendar_versions_published_immutable` guards after this migration (`Calendars` less `timezone`). */
const DEFINITION_COLUMNS = [
  'state',
  'site_id',
  'unit_id',
  'version',
  'operational_day_start',
  'shift_templates',
  'working_intervals',
  'holidays',
  'exclusions',
  'effective_from',
  'effective_to',
];

/** The trigger function of `Calendars` over the given definition columns (CREATE OR REPLACE keeps the trigger bound). */
const immutableFunction = (columns: readonly string[]) =>
  `CREATE OR REPLACE FUNCTION "calendar_versions_published_immutable"() RETURNS trigger LANGUAGE plpgsql AS $fn$ ` +
  `BEGIN IF OLD."state" = 'published' AND (TG_OP = 'DELETE' OR ` +
  columns.map((c) => `NEW."${c}" IS DISTINCT FROM OLD."${c}"`).join(' OR ') +
  `) THEN RAISE EXCEPTION 'published calendar versions are immutable (publish a new version)'; END IF; ` +
  `IF TG_OP = 'DELETE' THEN RETURN OLD; END IF; RETURN NEW; END $fn$`;

/**
 * Phase 8 (8.2c, P1 C09): the duplicated time columns go — `sites.timezone`, `sites.timezone_fallback`,
 * `sites.operational_day_start` and `calendar_versions.timezone`. The plant (tenant) owns the zone since Task 1.4 and
 * the calendar version in force owns the day start since Task 1.5: nothing reads these copies, the views show the
 * plant clock's zone. `up` is DDL only, so the calendar-version immutability trigger stays on; its function stops
 * comparing `timezone` (it read `NEW."timezone"`, so every update would fail once the column is gone).
 *
 * DATA LOSS: none — P1 wrote every zone copy equal to the plant zone (8.0 fact m: 0 differences) and stopped writing
 * the site day start. `down` re-adds the columns with the DDL of `Calendars` / `SiteDayStartDerived`: the site zone is
 * the plant's IANA zone (`UTC` with `timezone_fallback` when the plant has none, the `Calendars` rule), the calendar
 * version zone its site's, and `operational_day_start` stays NULL (nullable since `SiteDayStartDerived`). The version
 * fill runs with `trg_calendar_versions_published_immutable` disabled, only inside `down`, and the trigger function
 * compares `timezone` again.
 */
export class DropDuplicateTimeColumns1795800400000
  implements MigrationInterface
{
  name = 'DropDuplicateTimeColumns1795800400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(immutableFunction(DEFINITION_COLUMNS));
    await queryRunner.query(
      `ALTER TABLE "sites" DROP COLUMN "timezone", DROP COLUMN "timezone_fallback", ` +
        `DROP COLUMN "operational_day_start"`,
    );
    await queryRunner.query(
      `ALTER TABLE "calendar_versions" DROP COLUMN "timezone"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (!queryRunner.isTransactionActive) {
      throw new Error(
        'DropDuplicateTimeColumns down lifts the calendar-version immutability trigger and must run inside a transaction',
      );
    }
    await queryRunner.query(
      `ALTER TABLE "sites" ADD "timezone" character varying(64), ` +
        `ADD "timezone_fallback" boolean NOT NULL DEFAULT false, ADD "operational_day_start" TIME`,
    );
    await queryRunner.query(
      `UPDATE "sites" s SET "timezone" = COALESCE(tz."name", 'UTC'), "timezone_fallback" = tz."name" IS NULL ` +
        `FROM "tenants" t LEFT JOIN LATERAL (SELECT z."name" FROM pg_timezone_names z ` +
        `WHERE z."name" = btrim(t."timezone") LIMIT 1) tz ON true WHERE t."id" = s."tenant_id"`,
    );
    await queryRunner.query(
      `UPDATE "sites" SET "timezone" = 'UTC', "timezone_fallback" = true WHERE "timezone" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sites" ALTER COLUMN "timezone" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "calendar_versions" ADD "timezone" character varying(64)`,
    );
    await queryRunner.query(
      immutableFunction([
        ...DEFINITION_COLUMNS.slice(0, 4),
        'timezone',
        ...DEFINITION_COLUMNS.slice(4),
      ]),
    );
    await queryRunner.query(
      `ALTER TABLE "calendar_versions" DISABLE TRIGGER "${VERSION_TRIGGER}"`,
    );
    await queryRunner.query(
      `UPDATE "calendar_versions" v SET "timezone" = s."timezone" FROM "sites" s WHERE s."id" = v."site_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "calendar_versions" ENABLE TRIGGER "${VERSION_TRIGGER}"`,
    );
    await queryRunner.query(
      `ALTER TABLE "calendar_versions" ALTER COLUMN "timezone" SET NOT NULL`,
    );
  }
}
