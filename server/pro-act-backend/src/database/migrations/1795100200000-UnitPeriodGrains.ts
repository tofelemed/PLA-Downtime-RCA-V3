import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLE = 'unit_period_grains';
/** `TenantScopedEntity`'s tenant index and the primary key (TypeORM's generated names). */
const TENANT_INDEX = 'IDX_8af5b558c6bd109436721f3bba';
const PRIMARY_KEY = 'PK_95d38cf7bb292845d1760477ccf';

const CREATE =
  `CREATE TABLE "${TABLE}" (` +
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, ` +
  `"unit_id" uuid NOT NULL, "from_date" date NOT NULL, "grain" character varying(8) NOT NULL, "reason" text NOT NULL, ` +
  `"request_id" uuid NOT NULL, "until_date" date, "state" character varying(16) NOT NULL, "review_item_id" uuid, ` +
  `"approved_by" uuid, "approved_at" TIMESTAMP WITH TIME ZONE, "rejected_by" uuid, "rejected_at" TIMESTAMP WITH TIME ZONE, ` +
  `"rejection_reason" text, "superseded_by_id" uuid, "preview" jsonb, ` +
  `CONSTRAINT "CHK_unit_period_grains_grain" CHECK ("grain" IN ('shift','day')), ` +
  `CONSTRAINT "CHK_unit_period_grains_reason" CHECK (length(trim("reason")) > 0), ` +
  `CONSTRAINT "CHK_unit_period_grains_state" CHECK ("state" IN ('proposed','approved','rejected','superseded')), ` +
  `CONSTRAINT "${PRIMARY_KEY}" PRIMARY KEY ("id"))`;

const INDEXES: readonly string[] = [
  `CREATE INDEX "${TENANT_INDEX}" ON "${TABLE}" ("tenant_id") `,
  `CREATE UNIQUE INDEX "UQ_unit_period_grains_approved" ON "${TABLE}" ("tenant_id", "unit_id", "from_date") WHERE "state" = 'approved'`,
  `CREATE UNIQUE INDEX "UQ_unit_period_grains_proposed" ON "${TABLE}" ("tenant_id", "unit_id", "from_date") WHERE "state" = 'proposed'`,
  `CREATE INDEX "IDX_unit_period_grains_unit_date" ON "${TABLE}" ("tenant_id", "unit_id", "from_date" DESC, "created_at" DESC)`,
  `CREATE INDEX "IDX_unit_period_grains_request" ON "${TABLE}" ("tenant_id", "request_id") `,
  `CREATE INDEX "IDX_unit_period_grains_review_item" ON "${TABLE}" ("review_item_id") `,
  `CREATE INDEX "IDX_unit_period_grains_superseded_by" ON "${TABLE}" ("superseded_by_id") `,
];

const FOREIGN_KEYS: readonly string[] = [
  `ALTER TABLE "${TABLE}" ADD CONSTRAINT "FK_unit_period_grains_unit" FOREIGN KEY ("unit_id") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
  `ALTER TABLE "${TABLE}" ADD CONSTRAINT "FK_unit_period_grains_review_item" FOREIGN KEY ("review_item_id") REFERENCES "event_review_items"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
  `ALTER TABLE "${TABLE}" ADD CONSTRAINT "FK_unit_period_grains_superseded_by" FOREIGN KEY ("superseded_by_id") REFERENCES "${TABLE}"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
];

/**
 * D-P4-2 / A12 backfill, every tenant: each unit an approved declared `loss_accounting` version declares under the
 * legacy rule (`lossBasisForUnit`: its `accountingUnitId`; else a unit-scoped version's own unit; else every unit of
 * the tenant with a current period from the version's start) gets an approved row at its first current period on or
 * after the first such version's start, and one at every date where its periods' grain changes. Who and when come
 * from the latest declared version of the unit; one request id per unit.
 */
const BACKFILL = `
WITH declared AS (
  SELECT ap."tenant_id", ap."unit_id" AS "scope_unit", NULLIF(ap."body"->>'accountingUnitId', '')::uuid AS "accounting_unit",
         ap."effective_from", ap."created_by", ap."approved_by", ap."approved_at"
    FROM "accounting_policies" ap
   WHERE ap."policy_kind"::text = 'loss_accounting' AND ap."approved_at" IS NOT NULL AND ap."body"->>'lossBasis' = 'declared'
), declared_units AS (
  SELECT d.*, u."unit_id"
    FROM declared d
    CROSS JOIN LATERAL (
      SELECT d."accounting_unit" AS "unit_id" WHERE d."accounting_unit" IS NOT NULL
      UNION
      SELECT d."scope_unit" WHERE d."accounting_unit" IS NULL AND d."scope_unit" IS NOT NULL
      UNION
      SELECT p."unit_id" FROM "current_production_periods" p
       WHERE d."accounting_unit" IS NULL AND d."scope_unit" IS NULL
         AND p."tenant_id" = d."tenant_id" AND p."utc_end" > d."effective_from"
    ) u
), units AS MATERIALIZED (
  SELECT DISTINCT ON (du."tenant_id", du."unit_id") du."tenant_id", du."unit_id",
         min(du."effective_from") OVER (PARTITION BY du."tenant_id", du."unit_id") AS "first_from",
         du."created_by", du."approved_by", du."approved_at", uuid_generate_v4() AS "request_id"
    FROM declared_units du
   ORDER BY du."tenant_id", du."unit_id", du."approved_at" DESC
), graded AS (
  SELECT p."tenant_id", p."unit_id", p."local_date", p."grain",
         lag(p."grain") OVER (PARTITION BY p."tenant_id", p."unit_id" ORDER BY p."local_date", p."utc_start") AS "previous"
    FROM "current_production_periods" p
    JOIN units u ON u."tenant_id" = p."tenant_id" AND u."unit_id" = p."unit_id"
   WHERE p."utc_end" > u."first_from"
), changes AS (
  SELECT DISTINCT ON (g."tenant_id", g."unit_id", g."local_date") g."tenant_id", g."unit_id", g."local_date", g."grain"
    FROM graded g
   WHERE g."previous" IS NULL OR g."previous" <> g."grain"
   ORDER BY g."tenant_id", g."unit_id", g."local_date"
)
INSERT INTO "${TABLE}" ("tenant_id", "row_version", "unit_id", "from_date", "grain", "reason", "request_id", "state",
                        "created_by", "approved_by", "approved_at")
SELECT c."tenant_id", 1, c."unit_id", c."local_date", c."grain", 'Migrated (P4): the grain the periods were built with',
       u."request_id", 'approved', u."created_by", u."approved_by", u."approved_at"
  FROM changes c
  JOIN units u ON u."tenant_id" = c."tenant_id" AND u."unit_id" = c."unit_id"
ON CONFLICT DO NOTHING`;

/**
 * P4 Task 4.2a: `unit_period_grains`, the per-unit PLA cadence (shift or production-day periods from a date),
 * requested and approved by two people. Tenant-scoped with row-level security. The backfill gives every unit the
 * legacy rule accounts declared the grain its periods were built with (4.3), so nothing changes on migration.
 * Expand only; `down` drops the table.
 */
export class UnitPeriodGrains1795100200000 implements MigrationInterface {
  name = 'UnitPeriodGrains1795100200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(CREATE);
    for (const sql of INDEXES) await queryRunner.query(sql);
    for (const sql of FOREIGN_KEYS) await queryRunner.query(sql);
    await queryRunner.query(BACKFILL);
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
  }
}
