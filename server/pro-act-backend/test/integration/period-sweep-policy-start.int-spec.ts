import { randomUUID } from 'crypto';
import { PeriodSweepJob } from '../../src/periods/period-sweep.job';
import { ActualsWorld } from './support/actuals-world';
import { signToken } from './support/test-app';

/** The shifts of 1 and 2 Mar 2027 (Asia/Tehran, 06:00 day start, 3 × 8 h), in UTC. */
const SHIFT_A = '2027-03-01T02:30:00.000Z';
const DAY2_A = '2027-03-02T02:30:00.000Z';
const DAY2_B = '2027-03-02T10:30:00.000Z';

/**
 * Plant PP, 11 Dec 2026, on real Postgres: source priority was approved after the period start, so every sweep of the
 * plant failed and it had no period at all. The first approved version now applies from the plant's beginning, and a
 * rule that does start late refuses only the periods it does not cover. Unit A3 makes one product, so its periods get a
 * slice, which pins the source priority; A1 makes two and gets none without a plan. Test data only.
 */
describe('period sweep and the start of the plant rules (owner, 11 Dec 2026)', () => {
  const env = new ActualsWorld();

  const starts = async (unitId: string): Promise<string[]> =>
    (
      await env.rows<{ utc_start: Date }>(
        `SELECT utc_start FROM current_production_periods WHERE unit_id = $1 ORDER BY utc_start`,
        [unitId],
      )
    ).map((row) => row.utc_start.toISOString());
  const sweepAt = (at: string) =>
    env.app.get(PeriodSweepJob).sweep(new Date(at));

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('creates the periods that began before the first source priority was approved', async () => {
    const [draft] = await env.rows<{ id: string }>(
      `SELECT id FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'source_authority'`,
      [env.world.tenantA],
    );
    // a draft again, whose start lies after the shift: approval must not leave it there
    await env.rows(
      `UPDATE accounting_policies SET approved_at = NULL, approved_by = NULL, effective_from = '2027-03-01T06:52:00Z'
        WHERE id = $1`,
      [draft.id],
    );
    await sweepAt('2027-03-01T08:00:00Z');
    expect(await starts(env.world.unitA3)).toEqual([]);

    const accountant = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantA,
      role: 'production_accountant',
    });
    await env
      .post(`source-authority/versions/${draft.id}/approve`, {}, accountant)
      .expect(200);
    await sweepAt('2027-03-01T08:05:00Z');
    expect(await starts(env.world.unitA3)).toContain(SHIFT_A);
  });

  it('one refused period holds back neither the later periods of its unit nor the other units', async () => {
    await env.rows(
      `UPDATE accounting_policies SET effective_from = '2027-03-02T08:00:00Z'
        WHERE tenant_id = $1 AND policy_kind = 'source_authority' AND unit_id IS NULL`,
      [env.world.tenantA],
    );
    await sweepAt('2027-03-02T12:00:00Z');
    const refused = await starts(env.world.unitA3);
    expect(refused).toContain(DAY2_B);
    expect(refused).not.toContain(DAY2_A);
    expect(await starts(env.world.unitA1)).toEqual(
      expect.arrayContaining([DAY2_A, DAY2_B]),
    );
  });

  it('a refused period is created once a rule covers it, here the unit own version', async () => {
    // a version of the unit's own from the beginning covers the refused start: the next sweep creates it
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       SELECT tenant_id, 1, policy_kind, $2::uuid, $2::text, 1, body, '1970-01-01T00:00:00Z', now()
         FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'source_authority' AND unit_id IS NULL`,
      [env.world.tenantA, env.world.unitA3],
    );
    await sweepAt('2027-03-02T12:05:00Z');
    expect(await starts(env.world.unitA3)).toContain(DAY2_A);
  });
});
