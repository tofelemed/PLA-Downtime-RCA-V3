import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

const TABLE = 'period_signal_summaries';
const TENANT_INDEX = 'IDX_8ee61aaca590f871a9f86f8558';

const CREATE =
  `CREATE TABLE "${TABLE}" (` +
  `"id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
  `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
  `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, ` +
  `"period_id" uuid NOT NULL, "slice_id" uuid NOT NULL, "signal_id" uuid NOT NULL, ` +
  `"source" character varying(32) NOT NULL, "method" character varying(32) NOT NULL, ` +
  `"quantity" numeric, "measured" numeric NOT NULL, "estimated" numeric NOT NULL, ` +
  `"uom" character varying(32), "available" boolean NOT NULL, ` +
  `"observed" jsonb NOT NULL, "segments" jsonb NOT NULL, "findings" jsonb NOT NULL, ` +
  `"computed_from_samples" integer NOT NULL, "computed_at" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
  `CONSTRAINT "UQ_period_signal_summaries_slice_signal" UNIQUE ("tenant_id", "slice_id", "signal_id"), ` +
  `CONSTRAINT "PK_162e7725798b30cc702c65df197" PRIMARY KEY ("id"))`;

const FOREIGN_KEY =
  `ALTER TABLE "${TABLE}" ADD CONSTRAINT "FK_period_signal_summaries_period" ` +
  `FOREIGN KEY ("period_id") REFERENCES "production_periods"("id") ON DELETE CASCADE ON UPDATE NO ACTION`;

/**
 * P3 3.8b (I13, F2): `period_signal_summaries`, one row per product slice and authoritative counter / rate
 * signal of a period, written by every sample-based actuals run, so a period that ended before the sample
 * horizon (`SAMPLE_RETENTION_DAYS`) is recomputed from the summaries instead of expired samples. Tenant-scoped
 * with row-level security; the unique key starts with `tenant_id`; the period FK is indexed and cascades.
 * Expand only: one new table.
 */
export class PeriodSignalSummaries1795000700000 implements MigrationInterface {
  name = 'PeriodSignalSummaries1795000700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(CREATE);
    await queryRunner.query(
      `CREATE INDEX "${TENANT_INDEX}" ON "${TABLE}" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_period_signal_summaries_period" ON "${TABLE}" ("period_id") `,
    );
    await queryRunner.query(FOREIGN_KEY);
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "${TABLE}" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" ENABLE ROW LEVEL SECURITY`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" FORCE ROW LEVEL SECURITY`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP POLICY tenant_isolation ON "${TABLE}"`);
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "FK_period_signal_summaries_period"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_period_signal_summaries_period"`,
    );
    await queryRunner.query(`DROP INDEX "public"."${TENANT_INDEX}"`);
    await queryRunner.query(`DROP TABLE "${TABLE}"`);
  }
}
