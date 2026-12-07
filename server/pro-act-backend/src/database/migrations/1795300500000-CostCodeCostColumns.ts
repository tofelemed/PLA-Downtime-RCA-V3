import { MigrationInterface, QueryRunner } from 'typeorm';

const KEPT_KINDS = [
  'reason_to_oee',
  'reason_to_schedule_class',
  'reason_to_impact',
];
const ALL_KINDS = [...KEPT_KINDS, 'impact_to_valuation'];

/**
 * P6 Task 6.5 (decision 23): impact codes become cost codes, and cost per hour lives only in valuation
 * rates. The cost columns of `impact_codes` (`cost_per_unit`, `cost_per_hour`, `cost_basis`) and the
 * mapping-rule kind `impact_to_valuation` are deleted; valuation never read either. The 6.0 check found no
 * code with a cost set, so no live data is lost. `down` restores the structure only (Baseline types, enum
 * value last): deleted rules do not come back.
 */
export class CostCodeCostColumns1795300500000 implements MigrationInterface {
  name = 'CostCodeCostColumns1795300500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "code_mapping_rules" WHERE "rule_kind"::text = 'impact_to_valuation'`,
    );
    await rebuildMappingRuleKind(queryRunner, KEPT_KINDS);
    await queryRunner.query(
      `ALTER TABLE "impact_codes" DROP COLUMN "cost_basis"`,
    );
    await queryRunner.query(
      `ALTER TABLE "impact_codes" DROP COLUMN "cost_per_hour"`,
    );
    await queryRunner.query(
      `ALTER TABLE "impact_codes" DROP COLUMN "cost_per_unit"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "impact_codes" ADD "cost_per_unit" numeric(15,4)`,
    );
    await queryRunner.query(
      `ALTER TABLE "impact_codes" ADD "cost_per_hour" numeric(15,4)`,
    );
    await queryRunner.query(
      `ALTER TABLE "impact_codes" ADD "cost_basis" character varying(20)`,
    );
    await rebuildMappingRuleKind(queryRunner, ALL_KINDS);
  }
}

/**
 * Rebuilds enum `code_mapping_rule_kind` with `values` (rename / create / retype / drop, as
 * `policy-kind-enum.ts`); the column type change rebuilds the unique constraint on (tenant, kind, source,
 * version). Type names are unqualified so the same SQL runs in `public` (dev) and `forge` (production export).
 */
async function rebuildMappingRuleKind(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  const list = values.map((value) => `'${value}'`).join(', ');
  await queryRunner.query(
    `ALTER TYPE "code_mapping_rule_kind" RENAME TO "code_mapping_rule_kind_old"`,
  );
  await queryRunner.query(
    `CREATE TYPE "code_mapping_rule_kind" AS ENUM(${list})`,
  );
  await queryRunner.query(
    `ALTER TABLE "code_mapping_rules" ALTER COLUMN "rule_kind" TYPE "code_mapping_rule_kind" ` +
      `USING "rule_kind"::"text"::"code_mapping_rule_kind"`,
  );
  await queryRunner.query(`DROP TYPE "code_mapping_rule_kind_old"`);
}
