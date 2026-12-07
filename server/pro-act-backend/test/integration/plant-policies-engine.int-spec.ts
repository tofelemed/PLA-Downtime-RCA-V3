import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AccountingPoliciesService } from '../../src/periods/accounting-policies.service';
import {
  OEE_POLICY_DEFAULT,
  RECONCILIATION_TOLERANCE_DEFAULT,
} from '../../src/periods/engine-policy-bodies';
import { DEFAULT_REVERSIBLE_KINDS } from '../../src/periods/reconciliation-options';
import {
  HDPE_OEE_CORE,
  HDPE_TOLERANCE,
} from '../fixtures/policies/hdpe-plant-rules';
import { ReconciliationWorld } from './support/reconciliation-world';

interface VersionBody {
  id: string;
  state: string;
}

/**
 * C01 / decision 25 on real Postgres: the tolerance with its coding gates and bridge limits, and the OEE core rules,
 * get a maker-checker write path. A draft changes nothing until a second person approves it; the fields the route
 * does not edit are carried over from the version in force. World: tenant A; sara (production_accountant), reza and
 * reza2 (manager_approver), each on the whole plant. A3 stands for Extruder1, which has an approved `oee_policy`
 * unit version (bagger micro-stops 120 s, trip code TRIP-EXT) and an approved tolerance unit version (mode `zero`)
 * whose bridge limit of 2.4 t is justified by an uncertainty budget. Test data only.
 */
describe('plant rules: tolerance, coding gates, bridge limits and OEE core (C01, decision 25)', () => {
  const env = new ReconciliationWorld();
  let sara = '';
  let reza = '';
  let reza2 = '';
  let extruder1 = '';
  const budgetId = randomUUID();

  const policies = () => env.app.get(AccountingPoliciesService);
  const manager = () => env.app.get(DataSource).manager;
  const engine = (unitId = extruder1) =>
    policies().resolveEngine(
      manager(),
      { tenantId: env.world.tenantA, unitId },
      new Date(),
    );

  const draft = async (
    route: string,
    body: object,
    by: string,
  ): Promise<VersionBody> =>
    (await env.post(route, body, by).expect(201)).body as VersionBody;

  const approveDraft = async (
    route: string,
    body: object,
    people: { by: string; approver: string },
  ): Promise<VersionBody> => {
    const proposed = await draft(route, body, people.by);
    await env
      .post(`policy-versions/${proposed.id}/approve`, {}, people.approver)
      .expect(200);
    return proposed;
  };

  /** Extruder1's own approved `oee_policy` version with the SME D6 micro-stop options. */
  const extruderOeePolicy = async (): Promise<void> => {
    const body = {
      ...OEE_POLICY_DEFAULT,
      microStopSecondsByAssetClass: { bagger: 120 },
      tripReasonCodes: ['TRIP-EXT'],
    };
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'oee_policy', $2::uuid, $2::text, 1, $3::jsonb, '1970-01-01T00:00:00Z', now())`,
      [env.world.tenantA, extruder1, JSON.stringify(body)],
    );
  };

  /** A tolerance (mode `zero`) whose bridge limit of 2.4 t is justified by the uncertainty budget. */
  const budgetedTolerance = () => ({
    ...RECONCILIATION_TOLERANCE_DEFAULT,
    bridgeLimits: {
      absolute: 2.4,
      relative: null,
      overLimit: 'second_review',
      uncertaintyBudgetId: budgetId,
    },
  });

  beforeAll(async () => {
    await env.start();
    extruder1 = env.world.unitA3;
    sara = await env.scopedUser('production_accountant');
    reza = await env.scopedUser('manager_approver');
    reza2 = await env.scopedUser('manager_approver');
    await extruderOeePolicy();
    await env.tolerancePolicy(extruder1, budgetedTolerance());
  });
  afterAll(() => env.stop());

  it("Extruder1 tolerance 0.5 % with a blocking submit gate is in force only after reza approves sara's draft", async () => {
    const d = await draft(
      'reconciliation-tolerance-policies',
      { ...HDPE_TOLERANCE, unitId: extruder1 },
      sara,
    );
    expect(d.state).toBe('proposed');
    expect((await engine()).tolerance.mode).toBe('zero');
    await env.post(`policy-versions/${d.id}/approve`, {}, reza).expect(200);
    const { tolerance } = await engine();
    expect(tolerance).toMatchObject({
      mode: 'percent',
      value: 0.5,
      submitGate: { mode: 'block', codedRatioTarget: 0.95 },
      dayGate: { mode: 'warn', codedRatioTarget: 0.99 },
    });
    expect(tolerance.reversibleKinds).toEqual(DEFAULT_REVERSIBLE_KINDS); // carried over, not editable here
  });

  it('a drafted tolerance keeps the bridge-limit budget while absolute stays set, and drops it when absolute is cleared', async () => {
    // Poly1 (A2), not Extruder1: the case above already replaced Extruder1's budgeted version
    const poly1 = env.world.unitA2;
    await env.tolerancePolicy(poly1, budgetedTolerance());
    await approveDraft(
      'reconciliation-tolerance-policies',
      {
        ...HDPE_TOLERANCE,
        unitId: poly1,
        bridgeLimits: {
          absolute: 3,
          relative: null,
          overLimit: 'second_review',
        },
      },
      { by: sara, approver: reza },
    );
    // Poly1's in-force tolerance carried bridgeLimits.uncertaintyBudgetId = budgetId
    expect((await engine(poly1)).tolerance.bridgeLimits).toMatchObject({
      absolute: 3,
      uncertaintyBudgetId: budgetId,
    });
    await approveDraft(
      'reconciliation-tolerance-policies',
      {
        ...HDPE_TOLERANCE,
        unitId: poly1,
        bridgeLimits: { absolute: null, relative: 0.01, overLimit: 'refuse' },
      },
      { by: sara, approver: reza },
    );
    expect((await engine(poly1)).tolerance.bridgeLimits).not.toHaveProperty(
      'uncertaintyBudgetId',
    );
  });

  it('OEE core: derate as availability for Extruder1 keeps its micro-stop 120 s and trip codes', async () => {
    await approveDraft(
      'oee-core-policies',
      { ...HDPE_OEE_CORE, unitId: extruder1 },
      { by: reza, approver: reza2 },
    );
    const { oee } = await engine();
    expect(oee).toMatchObject({
      derateComponent: 'availability',
      overlapAllocation: 'first_out',
      microStopSecondsByAssetClass: { bagger: 120 },
      tripReasonCodes: ['TRIP-EXT'],
    });
  });

  it('a production accountant cannot draft the OEE core rules (manager_approver only)', async () => {
    await env
      .post('oee-core-policies', { ...HDPE_OEE_CORE, unitId: extruder1 }, sara)
      .expect(403);
  });
});
