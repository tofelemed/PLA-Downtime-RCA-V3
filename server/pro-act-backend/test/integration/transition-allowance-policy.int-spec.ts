import { AccountingWorld } from './support/accounting-world';
import { ApiError } from './support/plan-world';

interface AllowanceBody {
  id: string;
  state: string;
  unitId: string | null;
  version: number;
  transitionAllowanceInPlan: 'planned' | 'loss';
  notes: string | null;
}

/**
 * Engine 2.5.6 on real Postgres: the transition-allowance option of a unit as a proposed oee_policy version that
 * another manager approves (C02) — the rest of the body (micro-stop settings) is carried forward, the plant keeps its own
 * version, the previous unit version ends, and only manager approvers with the right scope may write it.
 */
describe('transition allowance policy (engine 2.5.6)', () => {
  const env = new AccountingWorld();

  const body = async (unitId: string) => {
    const [row] = await env.rows<{
      body: Record<string, unknown>;
      effective_to: Date | null;
    }>(
      `SELECT "body", "effective_to" FROM "accounting_policies"
        WHERE "tenant_id" = $1 AND "policy_kind" = 'oee_policy' AND "scope_key" = $2
        ORDER BY "version" DESC LIMIT 1`,
      [env.world.tenantA, unitId],
    );
    return row;
  };

  /** A second manager approver signs the draft off (C02). */
  const approve = async (response: { body: unknown }) => {
    const { id } = response.body as AllowanceBody;
    await env
      .post(`policy-versions/${id}/approve`, {}, env.approver)
      .expect(200);
  };

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('reads the approved plant version and records a unit version that keeps the other fields', async () => {
    // the world approved the template plant rules first (approvedPlantRules): reads never seed (Task 6.3a)
    const plant = await env
      .get('transition-allowance-policies/current')
      .expect(200);
    // 5.1 (decision 20): the template plant version books transition time as a plan loss
    expect((plant.body as AllowanceBody).transitionAllowanceInPlan).toBe(
      'loss',
    );
    await approve(
      await env
        .post('micro-stop-policies', {
          unitId: env.world.unitA1,
          microStopSeconds: 90,
          tripReasonCodes: ['PROC-TRIP'],
        })
        .expect(201),
    );
    const created = await env
      .post('transition-allowance-policies', {
        unitId: env.world.unitA1,
        transitionAllowanceInPlan: 'loss',
        notes: 'plans spread campaign targets evenly',
      })
      .expect(201);
    expect(created.body as AllowanceBody).toMatchObject({
      unitId: env.world.unitA1,
      version: 2,
      state: 'proposed',
      transitionAllowanceInPlan: 'loss',
      notes: 'plans spread campaign targets evenly',
    });
    await approve(created);
    const stored = await body(env.world.unitA1);
    expect(stored.body).toMatchObject({
      transitionAllowanceInPlan: 'loss',
      microStopSeconds: 90,
      tripReasonCodes: ['PROC-TRIP'],
    });
    const [previous] = await env.rows<{ effective_to: Date | null }>(
      `SELECT "effective_to" FROM "accounting_policies"
        WHERE "tenant_id" = $1 AND "policy_kind" = 'oee_policy' AND "scope_key" = $2 AND "version" = 1`,
      [env.world.tenantA, env.world.unitA1],
    );
    expect(previous.effective_to).not.toBeNull();
    const unit = await env
      .get(`transition-allowance-policies/current?unitId=${env.world.unitA1}`)
      .expect(200);
    expect((unit.body as AllowanceBody).transitionAllowanceInPlan).toBe('loss');
    const after = await env
      .get('transition-allowance-policies/current')
      .expect(200);
    expect(after.body as AllowanceBody).toMatchObject({
      unitId: null,
      transitionAllowanceInPlan: 'loss',
    });
  });

  it('refuses an unknown option, a non-approver and a plant-wide write of a unit-scoped approver', async () => {
    await env
      .post('transition-allowance-policies', {
        unitId: env.world.unitA1,
        transitionAllowanceInPlan: 'sometimes',
      })
      .expect(422);
    const engineer = await env.unitUser(
      env.world.unitA1,
      'reliability_engineer',
    );
    await env
      .post(
        'transition-allowance-policies',
        { unitId: env.world.unitA1, transitionAllowanceInPlan: 'loss' },
        engineer,
      )
      .expect(403);
    const approver = await env.unitUser(env.world.unitA1);
    const plantWide = await env
      .post(
        'transition-allowance-policies',
        { transitionAllowanceInPlan: 'loss' },
        approver,
      )
      .expect(403);
    expect((plantWide.body as ApiError).code).toBe('TENANT_SCOPE_REQUIRED');
    await env
      .post(
        'transition-allowance-policies',
        { unitId: env.world.unitA2, transitionAllowanceInPlan: 'loss' },
        approver,
      )
      .expect(422);
    expect((await body(env.world.unitA1)).body).toMatchObject({
      transitionAllowanceInPlan: 'loss',
    });
  });

  it('5.1: a new planned version is refused naming the field; loss is accepted as a proposal', async () => {
    const refused = await env
      .post('transition-allowance-policies', {
        unitId: env.world.unitA2,
        transitionAllowanceInPlan: 'planned',
      })
      .expect(422);
    expect(JSON.stringify(refused.body)).toContain('transitionAllowanceInPlan');
    const created = await env
      .post('transition-allowance-policies', {
        unitId: env.world.unitA2,
        transitionAllowanceInPlan: 'loss',
      })
      .expect(201);
    expect(created.body as AllowanceBody).toMatchObject({
      state: 'proposed',
      transitionAllowanceInPlan: 'loss',
    });
  });

  it('5.1 review focus 1: a loss draft its author approves is 403 SEPARATION_OF_DUTIES', async () => {
    const draft = await env
      .post('transition-allowance-policies', {
        unitId: env.world.unitA1,
        transitionAllowanceInPlan: 'loss',
        notes: 'self-approval attempt',
      })
      .expect(201);
    const { id } = draft.body as AllowanceBody;
    const refused = await env
      .post(`policy-versions/${id}/approve`, {}, env.admin)
      .expect(403);
    expect((refused.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
  });

  it('5.1 review focus 1: a stored planned version still reads planned after the deploy', async () => {
    // a plant version written before P5 (approved, planned): kept as stored, never rewritten
    await env.rows(
      `UPDATE "accounting_policies"
          SET "body" = "body" || '{"transitionAllowanceInPlan": "planned"}'::jsonb
        WHERE "tenant_id" = $1 AND "policy_kind" = 'oee_policy' AND "unit_id" IS NULL
          AND "approved_at" IS NOT NULL`,
      [env.world.tenantA],
    );
    const plant = await env
      .get('transition-allowance-policies/current')
      .expect(200);
    expect((plant.body as AllowanceBody).transitionAllowanceInPlan).toBe(
      'planned',
    );
  });
});
