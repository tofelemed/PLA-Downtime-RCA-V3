import { randomUUID } from 'crypto';
import { VALUATION_TABLES } from '../../src/database/migrations/1794900000000-UsdOnlyData';
import { A, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { approvedValuation } from './support/approved-valuation';
import { RcaWorld } from './support/rca-world';

const DATA_MIGRATION = 'UsdOnlyData1794900000000';
const CHECKS_MIGRATION = 'UsdOnlyCurrencyChecks1794900100000';
/** The six USD-only CHECKs, in the form Postgres stores them (`pg_get_constraintdef`), by name. */
const USD_CHECKS = [
  ['approved_loss_line_valuations', 'currency'],
  ['approved_valuation_totals', 'currency'],
  ['loss_line_valuations', 'currency'],
  ['period_valuation_totals', 'currency'],
  ['rca_actions', 'claimed_currency'],
  ['valuation_rates', 'currency'],
].map(([table, column]) => ({
  table,
  name: `CHK_${table}_${column}_usd`,
  definition: `CHECK (((${column} IS NULL) OR ((${column})::text = 'USD'::text)))`,
}));
const CURRENCY_TABLES = [...VALUATION_TABLES, 'valuation_rates'];
/** A draft copy of the world's approved 300 USD/t margin, priced in IRR (test data). */
const IRR_DRAFT_RATE = { currency: 'IRR', state: 'draft' };
/** Setup hooks on the shared, CPU-bound test machine: `start()` alone has exceeded the 300 s default. */
const SETUP_HOOK_MS = 900_000;

/**
 * Migration `UsdOnlyCurrencyChecks` (P2 Task 2.5, owner decision 9): every currency column refuses anything but
 * USD — the four valuation tables, valuation rates and RCA claims — while a null currency (a rework yield, an
 * action without a claim) still passes. World: the RCA world of Task 2.6 (a 1 h stop on A1, approved
 * valuation); before period A1 is approved its run's stored context lists IRR again (review focus 2), so
 * the approval must write USD rows only under the CHECKs. A database holding IRR rows migrates from before
 * `UsdOnlyData` through the CHECKs in one batch; `down` drops the CHECKs with the rows in place.
 */
describe('UsdOnlyCurrencyChecks migration', () => {
  const env = new RcaWorld();
  let reason = '';
  let runId = '';
  let actionId = '';
  let reworkYield: Record<string, string> = {};

  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const first = async <T>(sql: string, params: unknown[] = []) =>
    (await q<T>(sql, params))[0];
  const executed = async (name: string) =>
    (await q(`SELECT 1 FROM migrations WHERE name = $1`, [name])).length > 0;
  const currencies = async (table: string) =>
    (
      await q<{ currency: string }>(
        `SELECT DISTINCT "currency" FROM "${table}" WHERE "currency" IS NOT NULL ORDER BY 1`,
      )
    ).map((r) => r.currency);
  const usdChecks = () =>
    q(
      `SELECT conrelid::regclass::text AS "table", conname AS name, pg_get_constraintdef(oid) AS definition
         FROM pg_constraint WHERE contype = 'c' AND conname = ANY($1) ORDER BY conname COLLATE "C"`,
      [USD_CHECKS.map((check) => check.name)],
    );
  /** One existing USD row of `table`, copied with a new id and the overrides. */
  const insertCopy = (table: string, overrides: Record<string, unknown>) =>
    q(
      `INSERT INTO "${table}"
       SELECT (jsonb_populate_record(NULL::"${table}", to_jsonb(x) || $1::jsonb)).*
         FROM "${table}" x WHERE x."currency" = 'USD' LIMIT 1`,
      [JSON.stringify({ id: randomUUID(), ...overrides })],
    );
  const claimOf = (id: string) =>
    first<{ claimed: number | null; currency: string | null }>(
      `SELECT "claimed_avoided_loss"::float8 AS claimed, "claimed_currency" AS currency FROM "rca_actions" WHERE id = $1`,
      [id],
    );
  const rowCounts = async () => {
    const counts: Record<string, number> = {};
    for (const table of [...CURRENCY_TABLES, 'rca_actions']) {
      const row = await first<{ n: number }>(
        `SELECT count(*)::int AS n FROM "${table}"`,
      );
      counts[table] = row.n;
    }
    return counts;
  };
  const enabledValuationTriggers = async () =>
    (
      await first<{ n: number }>(
        `SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = ANY($1) AND tgenabled = 'O'`,
        [VALUATION_TABLES.map((t) => `trg_${t}_immutable`)],
      )
    ).n;

  /** The world of Task 2.6 (after `env.start()`): a 1 h stop on A1 with a reason code, approved valuation. */
  const valuedWorld = async () => {
    reason = await env.reasonCode('EXT');
    await env.lossEvent(env.world.unitA1, plus(A, HOUR), 1, {
      reasonCodeId: reason,
    });
    await env.settle();
    await approvedValuation(env);
    await env.settle();
  };

  /** Review focus 2: the run period A1 shows lists IRR again in its stored context (a run frozen before 2.9.0). */
  const legacyRunContext = async () => {
    const run = await first<{ id: string }>(
      `SELECT "current_run_id" AS id FROM "accounting_revisions"
        WHERE "period_id" = $1 AND "lifecycle" IN ('draft', 'in_review')`,
      [env.periodA1],
    );
    await q(
      `UPDATE "calculation_runs"
          SET "valuation_context" = jsonb_set("valuation_context", '{policy,currencies}', '["IRR","USD"]')
        WHERE "id" = $1`,
      [run.id],
    );
    return run.id;
  };

  /** A USD claim on an action of a new case (inserted as `rca-portfolio.int-spec.ts` does) and a rework yield body. */
  const actionAndYield = async () => {
    const caseId = (await env.createCase(env.example({ teamMemberIds: [] })))
      .id;
    actionId = (
      await first<{ id: string }>(
        `INSERT INTO "rca_actions" (tenant_id, row_version, rca_id, title, status, claimed_avoided_loss, claimed_currency)
         VALUES ($1, 1, $2, 'action', 'open', 25000, 'USD') RETURNING id`,
        [env.world.tenantA, caseId],
      )
    ).id;
    const slice = await first<{ profile_id: string }>(
      `SELECT profile_id FROM period_product_slices WHERE period_id = $1 AND superseded_at IS NULL`,
      [env.periodA1],
    );
    reworkYield = {
      profileId: slice.profile_id,
      basis: 'rework_yield',
      value: '0.9',
      effectiveFrom: '2027-03-01T00:00:00Z',
    };
  };

  // three hooks; start() runs every migration, the CHECKs included
  beforeAll(() => env.start(), SETUP_HOOK_MS);
  beforeAll(valuedWorld, SETUP_HOOK_MS);
  // under the CHECKs: approvePeriodA1 asserts 200 on save, submit and approve
  beforeAll(async () => {
    runId = await legacyRunContext();
    await env.approvePeriodA1(reason);
    await actionAndYield();
  }, SETUP_HOOK_MS);
  afterAll(() => env.stop());

  it('approving a revision whose stored run context still lists IRR wrote USD rows only (review focus 2)', async () => {
    // beforeAll's approvePeriodA1 already asserted 200: no CHECK violation (500)
    expect(
      await first(
        `SELECT r."current_run_id" AS id, c."valuation_context"->'policy'->'currencies' AS currencies
           FROM "accounting_revisions" r JOIN "calculation_runs" c ON c."id" = r."current_run_id"
          WHERE r."period_id" = $1 AND r."lifecycle" = 'approved'`,
        [env.periodA1],
      ),
    ).toEqual({ id: runId, currencies: ['IRR', 'USD'] });
    expect(await currencies('approved_loss_line_valuations')).toEqual(['USD']);
    expect(await currencies('approved_valuation_totals')).toEqual(['USD']);
  });

  it('a database holding IRR rows migrates from before UsdOnlyData through the CHECKs in one batch', async () => {
    while (await executed(DATA_MIGRATION))
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    expect(await executed(CHECKS_MIGRATION)).toBe(false);
    expect(await usdChecks()).toEqual([]);
    for (const table of VALUATION_TABLES)
      await insertCopy(table, { currency: 'IRR' });
    await insertCopy('valuation_rates', IRR_DRAFT_RATE);
    await q(
      `UPDATE "rca_actions" SET "claimed_avoided_loss" = 15000000000, "claimed_currency" = 'IRR' WHERE "id" = $1`,
      [actionId],
    );
    for (const table of CURRENCY_TABLES)
      expect(await currencies(table)).toEqual(['IRR', 'USD']);
    // UsdOnlyData, then UsdOnlyCurrencyChecks: one runMigrations call, transaction 'all' (as on boot)
    expect(await env.harness.runMigrations()).toBe(2);
    expect(await executed(DATA_MIGRATION)).toBe(true);
    expect(await executed(CHECKS_MIGRATION)).toBe(true);
    for (const table of CURRENCY_TABLES)
      expect(await currencies(table)).toEqual(['USD']);
    expect(await claimOf(actionId)).toEqual({ claimed: null, currency: null });
    expect(await usdChecks()).toEqual(USD_CHECKS);
    expect(await enabledValuationTriggers()).toBe(4);
  });

  it.each([
    'loss_line_valuations',
    'period_valuation_totals',
    'approved_loss_line_valuations',
    'approved_valuation_totals',
  ])('%s refuses an IRR row', async (table) => {
    await expect(insertCopy(table, { currency: 'IRR' })).rejects.toThrow(
      `CHK_${table}_currency_usd`,
    );
  });

  it('a draft valuation rate in IRR and an IRR claim are refused; a rework yield without currency passes', async () => {
    await expect(insertCopy('valuation_rates', IRR_DRAFT_RATE)).rejects.toThrow(
      'CHK_valuation_rates_currency_usd',
    );
    await expect(
      q(
        `UPDATE "rca_actions" SET "claimed_avoided_loss" = 15000000000, "claimed_currency" = 'IRR' WHERE "id" = $1`,
        [actionId],
      ),
    ).rejects.toThrow('CHK_rca_actions_claimed_currency_usd');
    const created = await env
      .post('valuation-rates', reworkYield, env.finance)
      .expect(201);
    expect(created.body).toMatchObject({
      basis: 'rework_yield',
      currency: null,
    });
    // a USD claim and a cleared claim (null currency) still pass
    const claim = `UPDATE "rca_actions" SET "claimed_avoided_loss" = $2, "claimed_currency" = $3 WHERE "id" = $1`;
    await q(claim, [actionId, '25000', 'USD']);
    expect(await claimOf(actionId)).toEqual({
      claimed: 25000,
      currency: 'USD',
    });
    await q(claim, [actionId, null, null]);
    expect(await claimOf(actionId)).toEqual({ claimed: null, currency: null });
  });

  it('down drops the six CHECKs with the rows in place; up adds them again', async () => {
    const before = await rowCounts();
    expect(Object.values(before).every((n) => n > 0)).toBe(true);
    await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    expect(await executed(CHECKS_MIGRATION)).toBe(false);
    expect(await executed(DATA_MIGRATION)).toBe(true);
    expect(await usdChecks()).toEqual([]);
    expect(await rowCounts()).toEqual(before);
    // without its CHECK an IRR rate is stored again; removed before up, which would refuse it
    await insertCopy('valuation_rates', IRR_DRAFT_RATE);
    expect(await currencies('valuation_rates')).toEqual(['IRR', 'USD']);
    await q(`DELETE FROM "valuation_rates" WHERE "currency" = 'IRR'`);
    expect(await env.harness.runMigrations()).toBe(1);
    expect(await usdChecks()).toEqual(USD_CHECKS);
    expect(await rowCounts()).toEqual(before);
  });
});
