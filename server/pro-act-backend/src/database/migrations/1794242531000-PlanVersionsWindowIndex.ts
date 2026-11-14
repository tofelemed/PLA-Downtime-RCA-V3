import { MigrationInterface, QueryRunner } from 'typeorm';

const INDEX = 'IDX_plan_versions_tenant_window';

/**
 * The plans list orders by the current version's window start, newest first, ties on the plan id (owner D25, UI review
 * 33.1). This index serves that keyset per tenant, read backwards: `(tenant_id, valid_from, plan_id)`.
 */
export class PlanVersionsWindowIndex1794242531000
  implements MigrationInterface
{
  name = 'PlanVersionsWindowIndex1794242531000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "${INDEX}" ON "plan_versions" ("tenant_id", "valid_from", "plan_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."${INDEX}"`);
  }
}
