import { randomUUID } from 'crypto';
import { PeriodSweepJob } from '../../src/periods/period-sweep.job';
import { ActualsWorld } from './support/actuals-world';
import { signToken } from './support/test-app';

/** The shifts of 1 and 2 Mar 2027 (Asia/Tehran, 06:00 day start, 3 × 8 h), in UTC. */
const SHIFT_A = '2027-03-01T02:30:00.000Z';
const DAY2_A = '2027-03-02T02:30:00.000Z';

/**
 * Plant PP, 11 Dec 2026, on real Postgres: source priority was approved after the period start, so every sweep of the
 * plant failed and it had no period at all. Since the MQTT simplification (owner decision 12 Dec 2026) source priority
 * needs no approval: without an approved version the default applies and the slice pins no version
 * (`actuals_policy_id` null); an approved version is still pinned. Unit A3 makes one product, so its periods get a
 * slice. Test data only.
 */
describe('period sweep without an approved source priority (MQTT simplification, 12 Dec 2026)', () => {
  const env = new ActualsWorld();

  const slicePolicy = async (unitId: string, start: string) =>
    (
      await env.rows<{ policy: string | null }>(
        `SELECT s.actuals_policy_id::text AS policy FROM period_product_slices s
           JOIN current_production_periods p ON p.id = s.period_id
          WHERE p.unit_id = $1 AND p.utc_start = $2 AND s.superseded_at IS NULL`,
        [unitId, start],
      )
    ).map((row) => row.policy);
  const sweepAt = (at: string) =>
    env.app.get(PeriodSweepJob).sweep(new Date(at));
  let versionId = '';

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('a draft source priority holds back no period: the slice pins no version', async () => {
    const [draft] = await env.rows<{ id: string }>(
      `SELECT id FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'source_authority'`,
      [env.world.tenantA],
    );
    versionId = draft.id;
    await env.rows(
      `UPDATE accounting_policies SET approved_at = NULL, approved_by = NULL, effective_from = '2027-03-01T06:52:00Z'
        WHERE id = $1`,
      [draft.id],
    );
    await sweepAt('2027-03-01T08:00:00Z');
    expect(await slicePolicy(env.world.unitA3, SHIFT_A)).toEqual([null]);
  });

  it('an approved version is pinned on the slices of later periods', async () => {
    const accountant = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantA,
      role: 'production_accountant',
    });
    await env
      .post(`source-authority/versions/${versionId}/approve`, {}, accountant)
      .expect(200);
    await sweepAt('2027-03-02T08:00:00Z');
    expect(await slicePolicy(env.world.unitA3, DAY2_A)).toEqual([versionId]);
  });
});
