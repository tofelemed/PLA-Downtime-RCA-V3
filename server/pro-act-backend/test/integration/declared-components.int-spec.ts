import { randomUUID } from 'crypto';
import { A, B, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';
import { insertCadenceRows } from './support/cadence-world';

const POLICY = {
  lossBasis: 'declared',
  targetSource: 'declared',
  stopsCrossCheck: false,
  identityTolerance: 0,
};
const CADENCE_FROM = '2027-02-01';
/** the code's first version (availability) is in force from 1 Jan 2027, before the period (1 Mar 2027) */
const CODE_FROM = '2027-01-01T00:00:00Z';
const DAY = 24 * HOUR;

/**
 * P5 5.5 (D02) on real Postgres: a declared share takes the loss component in force at its event start — the
 * user's override on a single-reason event, else the `reason_to_oee` rule in force, else the code version's
 * default in force — and a code that is not the plant's books `unaccounted_classified`, flagged
 * `reason_not_plant_code`. Each case restores what it changed. Test data only.
 */
describe('declared components as of the event start (5.5, D02)', () => {
  const env = new AccountingWorld();
  let periodId = '';
  let lossId = '';

  const lineKinds = async (): Promise<string[]> => {
    const body = await env.accounting(periodId);
    return body.data.lines
      .filter((l) => l.kind !== 'residual')
      .map((l) => l.kind);
  };
  const periodFlags = async (): Promise<string[]> =>
    env.totals(await env.accounting(periodId), 'plan').flags;

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA2;
    await env.approvedPlan(unit);
    await env.materialize([unit]);
    periodId = await env.periodId(unit, A);
    await env.newCodeVersion(
      env.world.reasonR1,
      { oeeComponent: 'availability' },
      CODE_FROM,
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, unit, JSON.stringify(POLICY)],
    );
    await insertCadenceRows(env, unit, [
      { fromDate: CADENCE_FROM, grain: 'shift' },
    ]);
    const created = await env
      .post('production-events', {
        unitId: unit,
        startTime: A,
        endTime: B,
        physicalType: 'production_loss',
        reasonCodeId: env.world.reasonR1,
        declaredFigures: {
          planned: 120,
          actual: 112.5,
          shortfall: 7.5,
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    lossId = (created.body as { id: string }).id;
    await env.settle();
  });
  afterAll(() => env.stop());

  it('re-running the day after the default changed later keeps availability (D02)', async () => {
    await env.newCodeVersion(
      env.world.reasonR1,
      { oeeComponent: 'performance' },
      plus(B, 20 * DAY),
    );
    await env.recompute(periodId);
    expect(await lineKinds()).toEqual(['availability']);
  });

  it('a reason_to_oee rule in force at the event start wins over the version default', async () => {
    const ruleId = randomUUID();
    await env.rows(
      `INSERT INTO code_mapping_rules (id, tenant_id, row_version, rule_kind, source_code_id, target_value, version,
              effective_from)
       VALUES ($1, $2, 1, 'reason_to_oee', $3, 'quality', 1, '2027-02-01T00:00:00Z')`,
      [ruleId, env.world.tenantA, env.world.reasonR1],
    );
    await env.recompute(periodId);
    expect(await lineKinds()).toEqual(['quality']);
    await env.rows(`DELETE FROM code_mapping_rules WHERE id = $1`, [ruleId]);
  });

  it('a user override on a single-reason event wins', async () => {
    // the stored shape a user's explicit component leaves (classification_basis source `user`)
    await env.rows(
      `UPDATE production_events SET oee_component = 'quality',
              classification_basis = jsonb_build_object('oeeComponent', jsonb_build_object('source', 'user',
                'ruleId', NULL, 'ruleVersion', NULL, 'defaultValue', 'availability', 'overridesDefault', true))
        WHERE id = $1`,
      [lossId],
    );
    await env.recompute(periodId);
    expect(await lineKinds()).toEqual(['quality']);
    await env.rows(
      `UPDATE production_events SET oee_component = 'none', classification_basis = NULL WHERE id = $1`,
      [lossId],
    );
  });

  it('a code without a tenant books unaccounted_classified with reason_not_plant_code', async () => {
    const shared = randomUUID();
    await env.rows(
      `INSERT INTO reason_codes (id, code, name, tenant_id, is_active, default_oee_component)
       VALUES ($1, $2, $2, NULL, true, 'availability')`,
      [shared, `SHARED-${shared.slice(0, 6)}`],
    );
    await env.rows(
      `UPDATE production_events SET reason_code_id = $2 WHERE id = $1`,
      [lossId, shared],
    );
    await env.recompute(periodId);
    expect(await lineKinds()).toEqual(['unaccounted_classified']);
    expect(await periodFlags()).toContain('reason_not_plant_code');
  });
});
