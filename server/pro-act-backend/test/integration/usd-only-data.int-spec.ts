import { VALUATION_TABLES } from '../../src/database/migrations/1794900000000-UsdOnlyData';
import { RCA_POLICY_DEFAULT } from '../../src/domain/rca/rca-policy';
import {
  EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
  EXTRUDER1_STOP_MARGIN_USD,
  LEGACY_IRR_PER_USD,
} from '../fixtures/valuation/hdpe-usd';
import { A, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { approvedValuation } from './support/approved-valuation';
import { RcaWorld } from './support/rca-world';

const MIGRATION = 'UsdOnlyData1794900000000';
/** Task 2.5: its CHECKs run after this migration, in the same batch (undone with it by the legacy hook). */
const CHECKS_MIGRATION = 'UsdOnlyCurrencyChecks1794900100000';
/** The FX keys of a pre-USD valuation policy body (v3 contract default), test data. */
const LEGACY_FX_KEYS = {
  fxPolicy: 'snapshot',
  fxRateType: 'economic',
  fxDateRule: 'event_date',
  fxAverageMaxDeviation: '0.05',
};
const LEGACY_AMOUNTS = [
  {
    currency: 'IRR',
    amount: EXTRUDER1_STOP_MARGIN_IRR_LEGACY,
    status: 'valued',
  },
  { currency: 'USD', amount: EXTRUDER1_STOP_MARGIN_USD, status: 'valued' },
];
const USD_ONLY_AMOUNTS = [
  { currency: 'USD', amount: EXTRUDER1_STOP_MARGIN_USD, status: 'valued' },
];

type CurrencyCounts = Record<string, Record<string, number>>;

/**
 * Migration `UsdOnlyData` (P2 Task 2.6, owner decisions 9 / 10 + F3, lab environment): on a database with
 * USD rows in all four immutable valuation tables (an approved period A1 of the RCA world with an approved
 * valuation) and an in-review revision (period B1), the legacy pre-USD data is added while the migration is
 * not executed — an IRR twin of every valuation row, an approved USD→IRR FX rate, a draft IRR rate, an IRR
 * claim, IRR + FX policy content, an IRR cost limit and a proposal holding an IRR amount. `up` deletes and
 * rewrites exactly that, leaves the USD rows and the in-review revision as they are and re-enables the
 * immutability triggers; `down` recreates an empty `fx_rates` only (no IRR row comes back).
 */
describe('UsdOnlyData migration', () => {
  const env = new RcaWorld();
  let policyId = '';
  let rcaPolicyId = '';
  let proposalId = '';
  let irrAction = '';
  let usdAction = '';
  let inReview = '';
  let reason = '';
  let rcaId = '';
  let seeded: CurrencyCounts = {};
  let sample = { id: '', amount: '' };

  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const first = async <T>(sql: string, params: unknown[] = []) =>
    (await q<T>(sql, params))[0];
  const executed = async (name: string) =>
    (await q(`SELECT 1 FROM migrations WHERE name = $1`, [name])).length > 0;
  const present = async (name: string) =>
    (
      await first<{ found: string | null }>(
        `SELECT to_regclass($1)::text AS found`,
        [`public.${name}`],
      )
    ).found !== null;
  const currencies = async (table: string) =>
    (
      await q<{ currency: string }>(
        `SELECT DISTINCT "currency" FROM "${table}" WHERE "currency" IS NOT NULL ORDER BY 1`,
      )
    ).map((r) => r.currency);
  const claimOf = (id: string) =>
    first<{ claimed: number | null; currency: string | null }>(
      `SELECT "claimed_avoided_loss"::float8 AS claimed, "claimed_currency" AS currency FROM "rca_actions" WHERE id = $1`,
      [id],
    );
  const policyBody = async (id: string) =>
    (
      await first<{ body: Record<string, unknown> }>(
        `SELECT "body" FROM "accounting_policies" WHERE id = $1`,
        [id],
      )
    ).body;
  const proposalSides = (id: string) =>
    first<{ before: unknown; after: unknown }>(
      `SELECT "before"->'values'->'amounts' AS before, "after"->'values'->'amounts' AS after
         FROM "period_change_proposals" WHERE id = $1`,
      [id],
    );
  const enabledValuationTriggers = async () =>
    (
      await first<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = ANY($1) AND tgenabled = 'O'`,
        [VALUATION_TABLES.map((t) => `trg_${t}_immutable`)],
      )
    ).n;
  const irrRowCount = async () => {
    let total = 0;
    for (const table of [...VALUATION_TABLES, 'valuation_rates']) {
      const row = await first<{ n: number }>(
        `SELECT count(*)::int AS n FROM "${table}" WHERE "currency" = 'IRR'`,
      );
      total += row.n;
    }
    return total;
  };
  const currencyCounts = async (): Promise<CurrencyCounts> => {
    const counts: CurrencyCounts = {};
    for (const table of VALUATION_TABLES) {
      const rows = await q<{ currency: string; n: number }>(
        `SELECT "currency", count(*)::int AS n FROM "${table}" GROUP BY 1 ORDER BY 1`,
      );
      counts[table] = Object.fromEntries(rows.map((r) => [r.currency, r.n]));
    }
    return counts;
  };

  /** Period B1 saved with one manual line for its gap and submitted: an in-review revision. */
  const submitInReview = async (reason: string) => {
    const view = await env.view(env.periodB1);
    await env
      .saveLines(
        view,
        env.rejectAllPlus(view, view.slices[0].gap as string, reason),
        env.admin,
        env.periodB1,
      )
      .expect(200);
    await env
      .submit(await env.view(env.periodB1), env.admin, env.periodB1)
      .expect(200);
    const row = await first<{ id: string }>(
      `SELECT id FROM "accounting_revisions" WHERE period_id = $1 AND lifecycle = 'in_review'`,
      [env.periodB1],
    );
    return row.id;
  };

  /** The world of `rca-d17-cost-trigger.int-spec.ts`: a 1 h stop on A1 with a reason code, approved valuation. */
  const valuedWorld = async () => {
    await env.start();
    reason = await env.reasonCode('EXT');
    await env.lossEvent(env.world.unitA1, plus(A, HOUR), 1, {
      reasonCodeId: reason,
    });
    await env.settle();
    await approvedValuation(env);
    await env.settle();
  };

  /** An IRR twin (new id, amount × LEGACY_IRR_PER_USD) of every USD row of the four valuation tables. */
  const irrTwins = async () => {
    for (const table of VALUATION_TABLES) {
      await q(
        `INSERT INTO "${table}"
         SELECT (jsonb_populate_record(NULL::"${table}", to_jsonb(x) || jsonb_build_object(
                   'id', uuid_generate_v4(), 'currency', 'IRR', 'amount', x."amount" * $1::numeric))).*
           FROM "${table}" x WHERE x."currency" = 'USD'`,
        [LEGACY_IRR_PER_USD],
      );
    }
  };

  /** An approved USD→IRR FX rate and a draft IRR margin of 90,000,000 IRR/t next to the world's USD one. */
  const irrRates = async () => {
    await q(
      `INSERT INTO "fx_rates" (tenant_id, row_version, rate_type, from_currency, to_currency, rate,
              effective_from, version, state, approved_at)
       VALUES ($1, 1, 'economic', 'USD', 'IRR', $2::numeric, '2026-01-01T00:00:00Z', 1, 'approved', now())`,
      [env.world.tenantA, LEGACY_IRR_PER_USD],
    );
    await q(
      `INSERT INTO "valuation_rates" (tenant_id, row_version, profile_id, basis, value, currency, per_uom,
              effective_from, version, state)
       SELECT tenant_id, 1, profile_id, basis, 90000000, 'IRR', per_uom, effective_from, version + 1, 'draft'
         FROM "valuation_rates" WHERE "currency" = 'USD' AND "state" = 'approved' LIMIT 1`,
    );
  };

  /** One IRR claim (15,000,000,000) and one USD claim (25,000) on actions of the case. */
  const claims = async (caseId: string) => {
    const claim = async (amount: string, currency: string) =>
      (
        await first<{ id: string }>(
          `INSERT INTO "rca_actions" (tenant_id, row_version, rca_id, title, status, claimed_avoided_loss, claimed_currency)
           VALUES ($1, 1, $2, 'action', 'open', $3::numeric, $4) RETURNING id`,
          [env.world.tenantA, caseId, amount, currency],
        )
      ).id;
    irrAction = await claim('15000000000', 'IRR');
    usdAction = await claim('25000', 'USD');
  };

  /** IRR + FX keys in the approved valuation policy, an IRR cost limit on unit A2, an IRR proposal amount. */
  const legacyContent = async () => {
    policyId = (
      await first<{ id: string }>(
        `SELECT id FROM "accounting_policies"
          WHERE tenant_id = $1 AND policy_kind = 'valuation_basis' AND approved_at IS NOT NULL`,
        [env.world.tenantA],
      )
    ).id;
    await q(
      `UPDATE "accounting_policies" SET "body" = "body" || $2::jsonb WHERE id = $1`,
      [
        policyId,
        JSON.stringify({
          reportingCurrencies: ['IRR', 'USD'],
          ...LEGACY_FX_KEYS,
        }),
      ],
    );
    await env.unitRcaPolicy(env.world.unitA2, {
      ...RCA_POLICY_DEFAULT,
      costThreshold: 6000000000,
      costCurrency: 'IRR',
    });
    rcaPolicyId = (
      await first<{ id: string }>(
        `SELECT id FROM "accounting_policies" WHERE policy_kind = 'rca_policy' AND unit_id = $1`,
        [env.world.unitA2],
      )
    ).id;
    proposalId = await legacyProposal();
  };

  const legacyProposal = async () => {
    const values = JSON.stringify({
      values: {
        view: 'economic_impact',
        policyVersion: 1,
        amounts: LEGACY_AMOUNTS,
      },
    });
    const row = await first<{ id: string }>(
      `INSERT INTO "period_change_proposals" (tenant_id, row_version, period_id, unit_id, approved_revision_id,
              "trigger", state, "before", "after")
       SELECT r.tenant_id, 1, r.period_id, $2::uuid, r.id, 'valuation_change', 'open', $3::jsonb, $3::jsonb
         FROM "accounting_revisions" r WHERE r.period_id = $1 AND r.lifecycle = 'approved'
       RETURNING id`,
      [env.periodA1, env.world.unitA1, values],
    );
    return row.id;
  };

  // three hooks, each within the hook timeout on a loaded machine
  beforeAll(valuedWorld);
  // USD rows in all four valuation tables (approved A1), an in-review B1 and an RCA case
  beforeAll(async () => {
    await env.approvePeriodA1(reason);
    inReview = await submitInReview(reason);
    rcaId = (await env.createCase(env.example({ teamMemberIds: [] }))).id;
  });
  // the legacy pre-USD data, added (and committed) while UsdOnlyData is not executed
  beforeAll(async () => {
    while (await executed(MIGRATION))
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    await irrTwins();
    await irrRates();
    await claims(rcaId);
    await legacyContent();
    seeded = await currencyCounts();
    sample = await first<{ id: string; amount: string }>(
      `SELECT id, "amount"::text AS amount FROM "approved_valuation_totals"
        WHERE "currency" = 'USD' AND "amount" IS NOT NULL ORDER BY "amount" DESC LIMIT 1`,
    );
  });
  afterAll(() => env.stop());

  it('the legacy data is in place before up: an IRR twin of every USD valuation row, FX rate, IRR content', async () => {
    expect(await executed(MIGRATION)).toBe(false);
    expect(await executed(CHECKS_MIGRATION)).toBe(false);
    for (const table of VALUATION_TABLES) {
      expect(seeded[table].USD).toBeGreaterThan(0);
      expect(seeded[table]).toEqual({
        IRR: seeded[table].USD,
        USD: seeded[table].USD,
      });
    }
    expect(await currencies('valuation_rates')).toEqual(['IRR', 'USD']);
    expect(await q(`SELECT count(*)::int AS n FROM "fx_rates"`)).toEqual([
      { n: 1 },
    ]);
    expect(await proposalSides(proposalId)).toEqual({
      before: LEGACY_AMOUNTS,
      after: LEGACY_AMOUNTS,
    });
    expect(Number(sample.amount)).toBeGreaterThan(0);
  });

  it('up deletes IRR values and FX rates and leaves every USD row as it was', async () => {
    await env.harness.runMigrations();
    // one batch (transaction 'all', as on boot): the USD-only CHECKs validated the rows this migration left
    expect(await executed(MIGRATION)).toBe(true);
    expect(await executed(CHECKS_MIGRATION)).toBe(true);
    for (const table of VALUATION_TABLES)
      expect(await currencies(table)).toEqual(['USD']);
    expect(await currencyCounts()).toEqual(
      Object.fromEntries(
        VALUATION_TABLES.map((t) => [t, { USD: seeded[t].USD }]),
      ),
    );
    expect(
      await first(
        `SELECT "amount"::text AS amount FROM "approved_valuation_totals" WHERE id = $1`,
        [sample.id],
      ),
    ).toEqual({ amount: sample.amount });
    expect(await present('fx_rates')).toBe(false);
    expect(
      await first(`SELECT to_regtype('public.fx_rate_state')::text AS found`),
    ).toEqual({ found: null });
    expect(await currencies('valuation_rates')).toEqual(['USD']); // the world's USD margin kept
  });

  it('up rewrites claim, policy and proposal content to USD only and leaves the in-review revision', async () => {
    expect(await executed(MIGRATION)).toBe(true);
    expect(await claimOf(irrAction)).toEqual({ claimed: null, currency: null });
    expect(await claimOf(usdAction)).toEqual({
      claimed: 25000,
      currency: 'USD',
    });
    expect(await policyBody(policyId)).toMatchObject({
      reportingCurrencies: ['USD'],
    });
    expect(
      Object.keys(await policyBody(policyId)).filter((k) =>
        /^fx|^currency$/.test(k),
      ),
    ).toEqual([]);
    expect(await policyBody(rcaPolicyId)).toMatchObject({
      costThreshold: null,
      costCurrency: null,
    });
    expect(await proposalSides(proposalId)).toEqual({
      before: USD_ONLY_AMOUNTS,
      after: USD_ONLY_AMOUNTS,
    });
    expect(
      await first(
        `SELECT lifecycle::text AS lifecycle FROM "accounting_revisions" WHERE id = $1`,
        [inReview],
      ),
    ).toEqual({ lifecycle: 'in_review' });
  });

  it('the immutability triggers are enabled again: an UPDATE or DELETE on a valuation table is refused', async () => {
    expect(await enabledValuationTriggers()).toBe(4);
    for (const table of VALUATION_TABLES)
      await expect(q(`DELETE FROM "${table}"`)).rejects.toThrow(/immutable/);
    await expect(
      q(`UPDATE "approved_valuation_totals" SET "amount" = "amount"`),
    ).rejects.toThrow(/immutable/);
  });

  it('down recreates an empty fx_rates table only; up again drops it', async () => {
    while (await executed(MIGRATION))
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    expect(await present('fx_rates')).toBe(true);
    expect(await q(`SELECT count(*)::int AS n FROM "fx_rates"`)).toEqual([
      { n: 0 },
    ]);
    expect(await irrRowCount()).toBe(0);
    expect(await claimOf(irrAction)).toEqual({ claimed: null, currency: null });
    expect(await enabledValuationTriggers()).toBe(4);
    await env.harness.runMigrations();
    expect(await present('fx_rates')).toBe(false);
    expect(await enabledValuationTriggers()).toBe(4);
  });
});
