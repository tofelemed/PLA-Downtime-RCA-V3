import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P4 Task 4.2b (R10): `calculation_runs.loss_basis`, the basis a run accounted its unit with (declared only where a
 * PLA cadence row applies, D-P4-2). Null on runs calculated before P4: readers fall back to the legacy accounting-unit
 * rule of the run's policy snapshot. Expand only; `down` drops the column.
 */
export class CalculationRunLossBasis1795100300000
  implements MigrationInterface
{
  name = 'CalculationRunLossBasis1795100300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "calculation_runs" ADD "loss_basis" character varying(16)`,
    );
    await queryRunner.query(
      `ALTER TABLE "calculation_runs" ADD CONSTRAINT "CHK_calculation_runs_loss_basis" CHECK ("loss_basis" IS NULL OR "loss_basis" IN ('declared','computed'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "calculation_runs" DROP CONSTRAINT "CHK_calculation_runs_loss_basis"`,
    );
    await queryRunner.query(
      `ALTER TABLE "calculation_runs" DROP COLUMN "loss_basis"`,
    );
  }
}
