import { MigrationInterface, QueryRunner } from 'typeorm';

const FUNCTION_HEAD =
  `CREATE OR REPLACE FUNCTION "raw_observations_ensure_partition"(p_at timestamptz) RETURNS text ` +
  `LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$ `;

/** Shared declarations: the UTC month and day of `p_at` and their partition names. */
const DECLARE =
  `DECLARE v_utc timestamp := p_at AT TIME ZONE 'UTC'; ` +
  `v_month_start timestamp := date_trunc('month', v_utc); ` +
  `v_day_start timestamp := date_trunc('day', v_utc); ` +
  `v_month text := 'raw_observations_y' || to_char(v_utc, 'YYYY') || 'm' || to_char(v_utc, 'MM'); ` +
  `v_day text := 'raw_observations_d' || to_char(v_utc, 'YYYYMMDD'); `;

/** Creates partition `%1` over `[%2, %3)`; a concurrent creator of the same name wins quietly. */
const createPartition = (name: string, from: string, to: string) =>
  `BEGIN EXECUTE format('CREATE TABLE %I PARTITION OF "raw_observations" FOR VALUES FROM (%L) TO (%L)', ` +
  `${name}, (${from}) AT TIME ZONE 'UTC', (${to}) AT TIME ZONE 'UTC'); ` +
  `EXCEPTION WHEN duplicate_table OR unique_violation THEN NULL; END; `;

const CREATE_DAY = createPartition(
  'v_day',
  'v_day_start',
  `v_day_start + interval '1 day'`,
);

/** Daily: the monthly partition of `p_at` when one exists (created before this migration), else the UTC day. */
const DAILY_FUNCTION =
  FUNCTION_HEAD +
  DECLARE +
  `BEGIN IF to_regclass('public.' || v_month) IS NOT NULL THEN RETURN v_month; END IF; ` +
  `IF to_regclass('public.' || v_day) IS NULL THEN ${CREATE_DAY}END IF; ` +
  `RETURN v_day; END $fn$`;

/**
 * Monthly again (down): an existing daily partition of the day wins; a month that already has daily partitions
 * gets its missing day, never an overlapping month; otherwise the month as before.
 */
const MONTHLY_FUNCTION =
  FUNCTION_HEAD +
  DECLARE +
  `BEGIN IF to_regclass('public.' || v_day) IS NOT NULL THEN RETURN v_day; END IF; ` +
  `IF to_regclass('public.' || v_month) IS NOT NULL THEN RETURN v_month; END IF; ` +
  `IF EXISTS (SELECT 1 FROM pg_inherits i JOIN pg_class c ON c."oid" = i."inhrelid" ` +
  `WHERE i."inhparent" = 'raw_observations'::regclass ` +
  `AND starts_with(c."relname", 'raw_observations_d' || to_char(v_utc, 'YYYYMM'))) THEN ` +
  `${CREATE_DAY}RETURN v_day; END IF; ` +
  createPartition(
    'v_month',
    'v_month_start',
    `v_month_start + interval '1 month'`,
  ) +
  `RETURN v_month; END $fn$`;

/** Children of `raw_observations` whose name matches `$1` and whose lower bound lies after now. */
const FUTURE_PARTITIONS = `SELECT "name" FROM (
  SELECT c."relname" AS "name",
         (regexp_match(pg_get_expr(c."relpartbound", c."oid"), 'FROM \\(''([^'']+)''\\)'))[1]::timestamptz AS "lower"
    FROM pg_inherits i JOIN pg_class c ON c."oid" = i."inhrelid"
   WHERE i."inhparent" = 'raw_observations'::regclass AND c."relname" ~ $1) p
 WHERE p."lower" > now() ORDER BY p."lower"`;

const MONTHLY_NAME = '^raw_observations_y[0-9]{4}m[0-9]{2}$';
const DAILY_NAME = '^raw_observations_d[0-9]{8}$';

/**
 * P3 3.8a (I16, 06 §4.6): raw MQTT messages are kept 30 days, so `raw_observations` moves from monthly to UTC-day
 * partitions `raw_observations_dYYYYMMDD` and retention drops a day at a time. Existing monthly partitions stay until
 * retention drops them (the function returns the monthly partition covering a time when there is one); the empty
 * future ones are dropped so the coming days are daily. `raw_identities.received_at` and `source_objects.last_seen`
 * are indexed for their pruning at the same window. `down` drops the indexes and the empty future daily partitions and
 * restores a monthly function that never overlaps a daily partition still present.
 */
export class RawObservationsDailyPartitions1795000600000
  implements MigrationInterface
{
  name = 'RawObservationsDailyPartitions1795000600000';

  /**
   * The pruning indexes are built first (P3 phase fix wave): the partition drops lock `raw_observations`, and the
   * pruning at the same window must find its indexes as soon as the first daily partition exists.
   */
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_raw_identities_received_at" ON "raw_identities" ("received_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_source_objects_last_seen" ON "source_objects" ("last_seen") `,
    );
    await queryRunner.query(DAILY_FUNCTION);
    await this.dropEmptyFuture(queryRunner, MONTHLY_NAME);
    await queryRunner.query(
      `SELECT "raw_observations_ensure_partition"(now() + make_interval(days => d)) FROM generate_series(0, 7) AS d`,
    );
  }

  /** The reverse of `up`: partitions and function first, the indexes last. */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.dropEmptyFuture(queryRunner, DAILY_NAME);
    await queryRunner.query(MONTHLY_FUNCTION);
    await queryRunner.query(`DROP INDEX "IDX_source_objects_last_seen"`);
    await queryRunner.query(`DROP INDEX "IDX_raw_identities_received_at"`);
  }

  /** Drops the future partitions named like `pattern` that hold no row (a row is never thrown away). */
  private async dropEmptyFuture(
    queryRunner: QueryRunner,
    pattern: string,
  ): Promise<void> {
    const rows = (await queryRunner.query(FUTURE_PARTITIONS, [
      pattern,
    ])) as Array<{ name: string }>;
    for (const { name } of rows) {
      const [{ empty }] = (await queryRunner.query(
        `SELECT NOT EXISTS (SELECT 1 FROM "${name}") AS "empty"`,
      )) as Array<{ empty: boolean }>;
      if (empty) await queryRunner.query(`DROP TABLE "${name}"`);
    }
  }
}
