import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';
import { PlanWorld } from './support/plan-world';

const PERIODS_ACTUALS = 'PeriodsActuals1792448000000';
const TABLES = [
  'accounting_policies',
  'production_periods',
  'period_product_slices',
  'actuals_runs',
  'actuals_results',
  'actuals_adjustments',
  // external_production_reports is created here too and dropped again by DropExternalReports (P8 8.1b)
  'actuals_jobs',
];

/**
 * Plan 2.4 step 1: the `PeriodsActuals` migration creates the period / actuals tables, the immutability
 * triggers and the `production_losses_v` view, seeds the D05 `coverage_gate` and `source_authority`
 * defaults (version 1, tenant-wide) for every existing tenant, and `down()` removes all of it.
 */
describe('PeriodsActuals migration', () => {
  const harness = new IntegrationHarness();
  const org = randomUUID();
  const tenants = [randomUUID(), randomUUID()];
  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => harness.dataSource.query<T[]>(sql, params);
  const executed = async (name: string) =>
    (await q(`SELECT 1 FROM migrations WHERE name = $1`, [name])).length > 0;
  const present = async (name: string) =>
    (
      await q<{ found: string | null }>(
        `SELECT to_regclass($1)::text AS found`,
        [`public.${name}`],
      )
    )[0].found !== null;

  beforeAll(async () => {
    await harness.start();
    while (await executed(PERIODS_ACTUALS)) {
      await harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    await q(
      `INSERT INTO organizations (id, code, name, is_active) VALUES ($1, $2, 'Org', true)`,
      [org, `ORG-${org.slice(0, 8)}`],
    );
    for (const [index, id] of tenants.entries()) {
      await q(
        `INSERT INTO tenants (id, code, name, organization_id, is_active) VALUES ($1, $2, $2, $3, true)`,
        [id, `T-${index}-${org.slice(0, 6)}`, org],
      );
    }
  });
  afterAll(() => harness.stop());

  it('before: none of the plan 2.4 objects exist', async () => {
    for (const table of [...TABLES, 'production_losses_v'])
      expect(await present(table)).toBe(false);
  });

  it('up: creates the tables and seeds the D05 defaults per tenant', async () => {
    await harness.runMigrations();
    for (const table of TABLES) expect(await present(table)).toBe(true);
    // the view it creates is dropped again by DropLegacyReportViews (P8 8.2d)
    expect(await present('production_losses_v')).toBe(false);
    const policies = await q<{
      tenant_id: string;
      policy_kind: string;
      version: number;
      body: Record<string, unknown>;
    }>(
      `SELECT tenant_id, policy_kind, version, body FROM accounting_policies
        WHERE unit_id IS NULL AND policy_kind IN ('coverage_gate', 'source_authority') ORDER BY policy_kind`,
    );
    for (const tenant of tenants) {
      const own = policies.filter((p) => p.tenant_id === tenant);
      expect(own.map((p) => [p.policy_kind, p.version])).toEqual([
        ['coverage_gate', 1],
        ['source_authority', 1],
      ]);
      expect(own[1].body).toMatchObject({
        primarySource: 'pi_output_ef',
        fallback: { source: 'pi_counter' },
      });
    }
    expect(await harness.pendingSchemaChanges()).toEqual([]);
  });

  it('down: removes everything; up again restores it', async () => {
    // later migrations (AccountingEngine, …) are undone first
    while (await executed(PERIODS_ACTUALS)) {
      await harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    for (const table of [...TABLES, 'production_losses_v'])
      expect(await present(table)).toBe(false);
    const functions = await q(
      `SELECT 1 FROM pg_proc WHERE proname = 'actuals_immutable'`,
    );
    expect(functions).toEqual([]);
    await harness.runMigrations();
    expect(await present('production_periods')).toBe(true);
  });
});

/**
 * P4 4.3 (A07): `PeriodGrainRetired` gives stored periods a grain by today's `spansOperationalDay` rule — 23 h or
 * longer is a day, anything shorter a shift — so they read as before. Undo back past it, seed by raw SQL, migrate again.
 */
describe('PeriodGrainRetired migration', () => {
  const env = new PlanWorld();
  const ids = [randomUUID(), randomUUID()];
  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const executed = async (name: string) =>
    (await q(`SELECT 1 FROM migrations WHERE name = $1`, [name])).length > 0;
  const grainsByLength = async () =>
    (
      await q<{ length: string; grain: string }>(
        `SELECT (extract(epoch FROM utc_end - utc_start) / 3600)::int || ' h' AS length, grain
           FROM production_periods WHERE id = ANY($1::uuid[]) ORDER BY 1`,
        [ids],
      )
    ).map((row) => [row.length, row.grain]);

  beforeAll(async () => {
    await env.start();
    while (await executed('PeriodGrainRetired1795100100000')) {
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    await q(
      `INSERT INTO production_periods (id, tenant_id, row_version, unit_id, utc_start, utc_end, local_date)
       VALUES ($1, $3, 1, $4, '2027-04-01T02:30:00Z', '2027-04-02T02:30:00Z', '2027-04-01'),
              ($2, $3, 1, $4, '2027-04-05T02:30:00Z', '2027-04-05T10:30:00Z', '2027-04-05')`,
      [ids[0], ids[1], env.world.tenantA, env.world.unitA1],
    );
    await env.harness.runMigrations();
  });
  afterAll(() => env.stop());

  it('the backfill gives grain day to the 24 h period and shift to the 8 h one', async () => {
    expect(await grainsByLength()).toEqual([
      ['24 h', 'day'],
      ['8 h', 'shift'],
    ]);
  });
});
