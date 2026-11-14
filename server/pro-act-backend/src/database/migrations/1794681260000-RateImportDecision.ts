import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Owner D24, page 53 Ask 53.2: who approved or returned a rate import, when, and the reason of a return. Nullable
 * columns (expand only): imports applied before the approval step have none.
 */
export class RateImportDecision1794681260000 implements MigrationInterface {
  name = 'RateImportDecision1794681260000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rate_imports" ADD "decided_by" uuid, ADD "decided_at" TIMESTAMP WITH TIME ZONE, ADD "return_reason" text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rate_imports" DROP COLUMN "return_reason", DROP COLUMN "decided_at", DROP COLUMN "decided_by"`,
    );
  }
}
