import { MigrationInterface, QueryRunner } from 'typeorm';

/** The removed kinds as a SQL literal list: migrations bind no parameters (db/README.md release recipe). */
const REMOVED_KINDS = `'status_derivation', 'validation'`;
const KEPT_KINDS = ['coding_default', 'rca_trigger_hint'];
const ALL_KINDS = [
  'coding_default',
  'status_derivation',
  'rca_trigger_hint',
  'validation',
];

/**
 * P6 Task 6.4a (C07, decision 22): rule kinds nothing applies (`status_derivation`, `validation`) and the
 * route yield nothing reads (`plant_flow_routes.yield_factor`) are deleted. The 6.0 check found no rule of
 * either kind and no route with a yield other than 1, so no live data is lost. The rules' versions and runs
 * go first (both foreign keys are ON DELETE RESTRICT). `down` restores the structure only: deleted rules,
 * versions and runs do not come back (D-P6-6).
 */
export class DropUnreadPolicyConfig1795300100000 implements MigrationInterface {
  name = 'DropUnreadPolicyConfig1795300100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const removed = `SELECT "id" FROM "rules" WHERE "kind"::text IN (${REMOVED_KINDS})`;
    await queryRunner.query(
      `DELETE FROM "rule_runs" WHERE "rule_id" IN (${removed})`,
    );
    await queryRunner.query(
      `DELETE FROM "rule_versions" WHERE "rule_id" IN (${removed})`,
    );
    await queryRunner.query(
      `DELETE FROM "rules" WHERE "kind"::text IN (${REMOVED_KINDS})`,
    );
    await rebuildRuleKind(queryRunner, KEPT_KINDS);
    await queryRunner.query(
      `ALTER TABLE "plant_flow_routes" DROP CONSTRAINT "CHK_plant_flow_routes_yield"`,
    );
    await queryRunner.query(
      `ALTER TABLE "plant_flow_routes" DROP COLUMN "yield_factor"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plant_flow_routes" ADD "yield_factor" numeric(12,8) NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "plant_flow_routes" ADD CONSTRAINT "CHK_plant_flow_routes_yield" CHECK ("yield_factor" > 0)`,
    );
    await rebuildRuleKind(queryRunner, ALL_KINDS);
  }
}

/**
 * Rebuilds enum `rule_kind` with `values` (rename / create / retype / drop, as `policy-kind-enum.ts`);
 * the column type change rebuilds `IDX_rules_tenant_kind_state`. Type names are unqualified so the same SQL
 * runs in `public` (dev) and `forge` (production export).
 */
async function rebuildRuleKind(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  const list = values.map((value) => `'${value}'`).join(', ');
  await queryRunner.query(`ALTER TYPE "rule_kind" RENAME TO "rule_kind_old"`);
  await queryRunner.query(`CREATE TYPE "rule_kind" AS ENUM(${list})`);
  await queryRunner.query(
    `ALTER TABLE "rules" ALTER COLUMN "kind" TYPE "rule_kind" USING "kind"::"text"::"rule_kind"`,
  );
  await queryRunner.query(`DROP TYPE "rule_kind_old"`);
}
