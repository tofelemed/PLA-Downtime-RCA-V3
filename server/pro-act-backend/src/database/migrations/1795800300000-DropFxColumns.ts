import { MigrationInterface, QueryRunner } from 'typeorm';

/** The two immutable totals tables (`trg_<table>_immutable`, `accounting_lines_immutable`). */
const TOTALS_TABLES = [
  'period_valuation_totals',
  'approved_valuation_totals',
] as const;

/** The FX columns of each table, as `down` restores them (DDL captured from the migrated dev database). */
const RESTORED_COLUMNS: ReadonlyArray<readonly [string, string]> = [
  ['loss_line_valuations', `"native" boolean NOT NULL DEFAULT false`],
  ['loss_line_valuations', `"provisional" boolean NOT NULL DEFAULT false`],
  ['loss_line_valuations', `"fx_rate_ids" jsonb NOT NULL DEFAULT '[]'`],
  [
    'approved_loss_line_valuations',
    `"provisional" boolean NOT NULL DEFAULT false`,
  ],
  ...TOTALS_TABLES.flatMap((table) => [
    [table, `"native_amount" numeric(28,8) NOT NULL DEFAULT 0`] as const,
    [table, `"fx_missing_lines" integer NOT NULL DEFAULT 0`] as const,
    [table, `"fx_provisional_lines" integer NOT NULL DEFAULT 0`] as const,
    [table, `"fx_rate_ids" jsonb NOT NULL DEFAULT '[]'`] as const,
  ]),
];

/** Defaults the captured DDL does not have: `down` uses them to fill, then drops them. */
const FILL_ONLY_DEFAULTS: ReadonlyArray<readonly [string, string]> = [
  ['loss_line_valuations', 'native'],
  ...TOTALS_TABLES.flatMap((table) => [
    [table, 'native_amount'] as const,
    [table, 'fx_missing_lines'] as const,
  ]),
];

/** P2-era values that need another column: `native` = the amount exists, `native_amount` = the amount (0 if none). */
const FILLS: ReadonlyArray<readonly [string, string]> = [
  ['loss_line_valuations', `"native" = ("amount" IS NOT NULL)`],
  ...TOTALS_TABLES.map(
    (table) => [table, `"native_amount" = COALESCE("amount", 0)`] as const,
  ),
];

/**
 * USD only, Phase 8 (8.2a, D-P2-2, D-P8-5): the FX columns P2 froze go — `loss_line_valuations.native`, `.provisional`,
 * `.fx_rate_ids`; `approved_loss_line_valuations.provisional`; `period_valuation_totals` and
 * `approved_valuation_totals` `.native_amount`, `.fx_missing_lines`, `.fx_provisional_lines`, `.fx_rate_ids`. Nothing
 * reads them since valuation 2.10.0; reviewed content of earlier runs keeps its FX keys from the frozen context, never
 * from these columns (D-P8-6). `up` is DDL only, so the immutability triggers stay on.
 *
 * DATA LOSS: none that matters — `down` re-adds the columns with their P2-era meaning, exact for every row written after
 * P2 (no conversion since 2.9.0): `native` = amount present, `provisional` = false, `fx_rate_ids` = `[]`,
 * `fx_missing_lines` = 0, `fx_provisional_lines` = 0, `native_amount` = amount (0 when null). The fill runs with the
 * three filled tables' `trg_<table>_immutable` triggers disabled, only inside `down` (P2 `UsdOnlyData` pattern). Rows written
 * before P2 with IRR conversions were deleted by `UsdOnlyData`.
 */
export class DropFxColumns1795800300000 implements MigrationInterface {
  name = 'DropFxColumns1795800300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, column] of RESTORED_COLUMNS) {
      const name = column.split('"')[1];
      await queryRunner.query(`ALTER TABLE "${table}" DROP COLUMN "${name}"`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    if (!queryRunner.isTransactionActive) {
      throw new Error(
        'DropFxColumns down lifts the valuation immutability triggers and must run inside a transaction',
      );
    }
    for (const [table, column] of RESTORED_COLUMNS) {
      await queryRunner.query(`ALTER TABLE "${table}" ADD ${column}`);
    }
    for (const [table, assignment] of FILLS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" DISABLE TRIGGER "trg_${table}_immutable"`,
      );
      await queryRunner.query(`UPDATE "${table}" SET ${assignment}`);
      await queryRunner.query(
        `ALTER TABLE "${table}" ENABLE TRIGGER "trg_${table}_immutable"`,
      );
    }
    for (const [table, column] of FILL_ONLY_DEFAULTS) {
      await queryRunner.query(
        `ALTER TABLE "${table}" ALTER COLUMN "${column}" DROP DEFAULT`,
      );
    }
  }
}
