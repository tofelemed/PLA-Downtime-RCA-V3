import { MigrationInterface, QueryRunner } from 'typeorm';

/** One USD-only CHECK per currency column: table, column and constraint name (`CHK_<table>_<column>_usd`). */
export const USD_ONLY_CHECKS = [
  ['valuation_rates', 'currency'],
  ['loss_line_valuations', 'currency'],
  ['period_valuation_totals', 'currency'],
  ['approved_loss_line_valuations', 'currency'],
  ['approved_valuation_totals', 'currency'],
  ['rca_actions', 'claimed_currency'],
].map(([table, column]) => ({
  table,
  column,
  name: `CHK_${table}_${column}_usd`,
  expression: `"${column}" IS NULL OR "${column}" = 'USD'`,
}));

/**
 * USD only (P2 Task 2.5, owner decision 9): every currency column refuses anything but USD. Null stays allowed where
 * the column is nullable (a rework yield has no currency, an action may claim no avoided loss). Runs after
 * `UsdOnlyData`, which removed every non-USD value (D-P2-7: a CHECK cannot be added while IRR rows exist); both run
 * in one `transaction: 'all'` batch on boot. Adding a CHECK scans the rows and changes none, so the immutability
 * triggers of the valuation tables stay enabled. Each CHECK is mirrored by `@Check` on its entity. `down` drops them.
 */
export class UsdOnlyCurrencyChecks1794900100000 implements MigrationInterface {
  name = 'UsdOnlyCurrencyChecks1794900100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const { table, name, expression } of USD_ONLY_CHECKS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ADD CONSTRAINT "${name}" CHECK (${expression})`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const { table, name } of [...USD_ONLY_CHECKS].reverse()) {
      await queryRunner.query(
        `ALTER TABLE "${table}" DROP CONSTRAINT "${name}"`,
      );
    }
  }
}
