import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLE = 'period_signal_summaries';

/**
 * P3 phase fix wave (3.11, P3 phase review part 2 minors): `period_signal_summaries` keeps every signal of a policy
 * source group and the candidates of the SME E7 hierarchy's boundary lags, so a run past the sample horizon sees the
 * same ambiguity and lag ranks as the samples did. `lag_seconds` (0 = the slice window) joins the unique key, which
 * still starts with `tenant_id`; `label` keeps the candidate's label as computed (null on older rows). `down` drops
 * the lag rows first (they would collide under the old key), then restores the old key and columns.
 */
export class SignalSummaryLagAndLabel1795001000000
  implements MigrationInterface
{
  name = 'SignalSummaryLagAndLabel1795001000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD "lag_seconds" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD "label" character varying(128)`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "UQ_period_signal_summaries_slice_signal"`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "UQ_period_signal_summaries_slice_signal_lag" ` +
        `UNIQUE ("tenant_id", "slice_id", "signal_id", "lag_seconds")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "${TABLE}" WHERE "lag_seconds" <> 0`);
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" DROP CONSTRAINT "UQ_period_signal_summaries_slice_signal_lag"`,
    );
    await queryRunner.query(
      `ALTER TABLE "${TABLE}" ADD CONSTRAINT "UQ_period_signal_summaries_slice_signal" ` +
        `UNIQUE ("tenant_id", "slice_id", "signal_id")`,
    );
    await queryRunner.query(`ALTER TABLE "${TABLE}" DROP COLUMN "label"`);
    await queryRunner.query(`ALTER TABLE "${TABLE}" DROP COLUMN "lag_seconds"`);
  }
}
