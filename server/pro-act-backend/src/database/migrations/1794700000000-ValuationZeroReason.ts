import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLES = ['loss_line_valuations', 'approved_loss_line_valuations'];

/**
 * Owner decision D30 (15 Nov 2026, UI review 30.7): a valued zero says why. `zero_reason` on the normalized line
 * valuations of a run and of an approved revision, written with the row (`demand_not_constrained`: the loss's only
 * part was a lost sale and the product's approved demand status says demand was not constrained, SME V3).
 * Nullable, no index (never filtered); existing (immutable) rows keep null and get the reason when recalculated.
 */
export class ValuationZeroReason1794700000000 implements MigrationInterface {
  name = 'ValuationZeroReason1794700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "zero_reason" character varying(64)`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of [...TABLES].reverse()) {
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP COLUMN IF EXISTS "zero_reason"`,
      );
    }
  }
}
