import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** `feature_flags` as `1792966400000-FeatureFlags.ts` created it. */
const RECREATE: readonly string[] = [
  `CREATE TABLE "feature_flags" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, "key" character varying(64) NOT NULL, "enabled" boolean NOT NULL, CONSTRAINT "PK_db657d344e9caacfc9d5cf8bbac" PRIMARY KEY ("id"))`,
  `CREATE INDEX "IDX_b0564fcd9cfb5b4b9bd00429de" ON "feature_flags" ("tenant_id") `,
  `CREATE UNIQUE INDEX "UQ_feature_flags_tenant_key" ON "feature_flags" ("tenant_id", "key") `,
];

/**
 * P6 Task 6.7a: per-tenant feature flags are deleted. Every screen is v2 for every plant, nothing reads
 * a flag any more, and the plant-access check probes the sites query instead. `down` restores the
 * structure only (table, indexes, the tenant row-level security policy); deleted rows do not come back
 * (D-P6-6).
 */
export class DropFeatureFlags1795300800000 implements MigrationInterface {
  name = 'DropFeatureFlags1795300800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "feature_flags"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const sql of RECREATE) await queryRunner.query(sql);
    await queryRunner.query(
      `CREATE POLICY tenant_isolation ON "feature_flags" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
    );
    await queryRunner.query(
      `ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY`,
    );
    await queryRunner.query(
      `ALTER TABLE "feature_flags" FORCE ROW LEVEL SECURITY`,
    );
  }
}
