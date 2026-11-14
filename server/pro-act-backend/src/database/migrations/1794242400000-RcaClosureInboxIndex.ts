import { MigrationInterface, QueryRunner } from 'typeorm';

const INDEX = 'IDX_approval_inbox_rcas';

async function recreate(
  queryRunner: QueryRunner,
  predicate: string,
): Promise<void> {
  await queryRunner.query(`DROP INDEX IF EXISTS "public"."${INDEX}"`);
  await queryRunner.query(
    `CREATE INDEX "${INDEX}" ON "rcas" (tenant_id, created_at, id) WHERE ${predicate}`,
  );
}

/**
 * The approval inbox's pending RCA closures are cases in `Closure Review`, the status the case workflow stores.
 * `ApprovalInboxIndexes` built this partial index on `status = 'closure_review'`, which no case ever has, so the
 * index matched nothing and the planner could not use it for the inbox query. Recreated on the stored value.
 */
export class RcaClosureInboxIndex1794242400000 implements MigrationInterface {
  name = 'RcaClosureInboxIndex1794242400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await recreate(queryRunner, "status = 'Closure Review'");
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await recreate(queryRunner, "status = 'closure_review'");
  }
}
