import { MigrationInterface, QueryRunner } from 'typeorm';
import { RLS_POLICY_EXPRESSION } from './1793910000000-RlsPolicyInitPlan';

/** The four immutable valuation tables, each guarded by `trg_<table>_immutable` (`accounting_lines_immutable`). */
export const VALUATION_TABLES = [
  'loss_line_valuations',
  'period_valuation_totals',
  'approved_loss_line_valuations',
  'approved_valuation_totals',
] as const;

const FX_KEYS = `- 'fxPolicy' - 'fxRateType' - 'fxDateRule' - 'fxAverageMaxDeviation'`;

/** A proposal side keeps only its USD amounts, in their order (D-P2-6: proposal content is not hash-protected). */
const proposalAmountsInUsd = (side: 'before' | 'after') =>
  `UPDATE "period_change_proposals" SET "${side}" = jsonb_set("${side}", '{values,amounts}', ` +
  `COALESCE((SELECT jsonb_agg(e.a ORDER BY e.i) FROM jsonb_array_elements("${side}"->'values'->'amounts') ` +
  `WITH ORDINALITY AS e(a, i) WHERE e.a->>'currency' = 'USD'), '[]'::jsonb)) ` +
  `WHERE jsonb_typeof("${side}"->'values'->'amounts') = 'array'`;

/** Rates, claims, policy and proposal content in USD only (D-P2-3, D-P2-4), then `fx_rates` goes (D-P2-10). */
const CONTENT_UP: readonly string[] = [
  `DELETE FROM "valuation_rates" WHERE "currency" IS NOT NULL AND "currency" <> 'USD'`,
  `UPDATE "rca_actions" SET "claimed_avoided_loss" = NULL, "claimed_currency" = NULL WHERE "claimed_currency" <> 'USD'`,
  `UPDATE "accounting_policies" SET "body" = CASE ` +
    `WHEN "body"->>'currency' = 'XXX' THEN "body" ${FX_KEYS} ` +
    `ELSE ("body" - 'currency' ${FX_KEYS}) || '{"reportingCurrencies":["USD"]}' END ` +
    `WHERE "policy_kind" = 'valuation_basis'`,
  `UPDATE "accounting_policies" SET "body" = "body" || '{"costThreshold":null,"costCurrency":null}' ` +
    `WHERE "policy_kind" = 'rca_policy' AND "body"->>'costCurrency' <> 'USD'`,
  proposalAmountsInUsd('before'),
  proposalAmountsInUsd('after'),
  `DROP TABLE "fx_rates"`,
  `DROP TYPE "public"."fx_rate_state"`,
];

const FX_EXCLUSION = (name: string, where: string) =>
  `ALTER TABLE "fx_rates" ADD CONSTRAINT "${name}" EXCLUDE USING gist ("tenant_id" WITH =, "rate_type" WITH =, ` +
  `"from_currency" WITH =, "to_currency" WITH =, tstzrange("effective_from", "effective_to", '[)') WITH &&) ` +
  `WHERE (${where})`;

/**
 * The head shape of `fx_rates` before this migration (captured with `pg_dump --schema-only -t fx_rates` on the
 * fully migrated test database): `Valuation` + `ValuationFinanceV3` (rate type) + `ProvisionalFxRates` +
 * `ApprovalInboxIndexes` + the RLS policy, flags and grant of `TenantRowLevelSecurity` / `RlsPolicyInitPlan`.
 * Replayed by `down` so the earlier `down`s that alter or drop the table still run.
 */
export const FX_RATES_DDL: readonly string[] = [
  `CREATE TYPE "public"."fx_rate_state" AS ENUM('draft', 'approved', 'retired')`,
  `CREATE TABLE "fx_rates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenant_id" uuid NOT NULL, ` +
    `"created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" uuid, ` +
    `"updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_by" uuid, "row_version" integer NOT NULL, ` +
    `"from_currency" character varying(3) NOT NULL, "to_currency" character varying(3) NOT NULL, ` +
    `"rate" numeric(24,10) NOT NULL, "effective_from" TIMESTAMP WITH TIME ZONE NOT NULL, ` +
    `"effective_to" TIMESTAMP WITH TIME ZONE, "version" integer NOT NULL, ` +
    `"state" "public"."fx_rate_state" NOT NULL DEFAULT 'draft', "source" text, "approved_by" uuid, ` +
    `"approved_at" TIMESTAMP WITH TIME ZONE, "rate_type" character varying(20) NOT NULL DEFAULT 'economic', ` +
    `"provisional" boolean NOT NULL DEFAULT false, ` +
    `CONSTRAINT "CHK_fx_rates_approved_at" CHECK ("state" <> 'approved' OR "approved_at" IS NOT NULL), ` +
    `CONSTRAINT "CHK_fx_rates_effective" CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from"), ` +
    `CONSTRAINT "CHK_fx_rates_rate_positive" CHECK ("rate" > 0), ` +
    `CONSTRAINT "CHK_fx_rates_currencies" CHECK ("from_currency" ~ '^[A-Z]{3}$' AND "to_currency" ~ '^[A-Z]{3}$' ` +
    `AND "from_currency" <> "to_currency"), ` +
    `CONSTRAINT "CHK_fx_rates_rate_type" CHECK ("rate_type" IN ('economic', 'group_reporting', 'budget')), ` +
    `CONSTRAINT "PK_94eb17e7eddb6df0cec5985ea5f" PRIMARY KEY ("id"))`,
  FX_EXCLUSION(
    'EX_fx_rates_approved_no_overlap',
    `"state" = 'approved' AND NOT "provisional"`,
  ),
  FX_EXCLUSION(
    'EX_fx_rates_provisional_no_overlap',
    `"state" = 'approved' AND "provisional"`,
  ),
  `CREATE INDEX "IDX_1b7a67348d189f9f49f6f8f99f" ON "fx_rates" ("tenant_id") `,
  `CREATE INDEX "IDX_fx_rates_tenant_type_pair_from" ON "fx_rates" ("tenant_id", "rate_type", "from_currency", "to_currency", "effective_from") `,
  `CREATE INDEX "IDX_approval_inbox_fx_rates" ON "fx_rates" (tenant_id, created_at, id) WHERE state = 'draft'`,
  `CREATE POLICY tenant_isolation ON "fx_rates" USING (${RLS_POLICY_EXPRESSION}) WITH CHECK (${RLS_POLICY_EXPRESSION})`,
  `ALTER TABLE "fx_rates" ENABLE ROW LEVEL SECURITY`,
  `ALTER TABLE "fx_rates" FORCE ROW LEVEL SECURITY`,
  `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "fx_rates" TO proact_rls_user`,
];

/**
 * USD only (P2 Task 2.6; owner decisions 9 and 10 + F3, lab environment): IRR values and FX rates are deleted
 * outright, with no archive.
 *
 * `up` (one transaction, refused outside one): the non-USD rows of the four immutable valuation tables are
 * deleted — the only place the immutability trigger is lifted (disabled, delete, enabled again, per table; approved
 * USD figures are never touched); non-USD valuation rates are deleted (D-P2-4); non-USD RCA claims are cleared;
 * `valuation_basis` bodies lose `currency` (except the `XXX` placeholder) and the FX keys and report `["USD"]`;
 * `rca_policy` bodies with a non-USD cost limit get `costThreshold` / `costCurrency` null (D-P2-3); change proposals
 * keep only their USD amounts; `fx_rates` and its enum are dropped (D-P2-10: the old API and worker stop first).
 *
 * DATA LOSS (accepted by the owner, F3): `down` recreates the **empty** `fx_rates` table in its head shape
 * (`FX_RATES_DDL`) and nothing else. Deleted IRR valuation rows, IRR rates, FX rates, IRR claims and the removed
 * policy / proposal content are not restored.
 */
export class UsdOnlyData1794900000000 implements MigrationInterface {
  name = 'UsdOnlyData1794900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!queryRunner.isTransactionActive) {
      throw new Error(
        'UsdOnlyData lifts the valuation immutability triggers and must run inside a transaction',
      );
    }
    for (const table of VALUATION_TABLES) {
      await queryRunner.query(
        `ALTER TABLE "${table}" DISABLE TRIGGER "trg_${table}_immutable"`,
      );
      await queryRunner.query(
        `DELETE FROM "${table}" WHERE "currency" <> 'USD'`,
      );
      await queryRunner.query(
        `ALTER TABLE "${table}" ENABLE TRIGGER "trg_${table}_immutable"`,
      );
    }
    for (const statement of CONTENT_UP) await queryRunner.query(statement);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const statement of FX_RATES_DDL) await queryRunner.query(statement);
  }
}
