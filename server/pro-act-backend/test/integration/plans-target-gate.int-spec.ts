import { randomUUID } from 'crypto';
import { ApiError, PlanBody, PlanWorld } from './support/plan-world';

/**
 * S2 (owner 10 Dec 2026): a plan version whose scheduled periods were generated without a planning rate has
 * no target there, so it is not approved (422 PERIODS_WITHOUT_TARGET) until the rate exists and the periods
 * are generated again.
 */
describe('production plans v2: no approval while a period has no target (S2)', () => {
  const env = new PlanWorld();
  const unrated = randomUUID();
  let plan: PlanBody;

  beforeAll(async () => {
    await env.start();
    await env.rows(
      `INSERT INTO products (id, name, code, tenant_id) VALUES ($1, 'HDPE-C', $2, $3)`,
      [unrated, `HDPE-C-${unrated.slice(0, 8)}`, env.world.tenantA],
    );
  });
  afterAll(() => env.stop());

  it('refuses the approval while the generated periods of a product without a rate have no target', async () => {
    plan = await env.createPlan({
      basis: 'time',
      headerTarget: null,
      slices: [{ productId: unrated }],
    });
    await env.generate(plan.id, 1);
    const periods = await env.periods(plan.id, 1);
    expect(periods.length).toBeGreaterThan(0);
    const response = await env
      .post(
        `production-plans/${plan.id}/approve`,
        { expectedVersion: 1 },
        env.approver,
      )
      .expect(422);
    expect((response.body as ApiError).code).toBe('PERIODS_WITHOUT_TARGET');
  });

  it('approves once the planning rate exists and the periods are generated again', async () => {
    await env.profile(env.world.unitA1, unrated);
    await env.generate(plan.id, 1);
    const response = await env
      .post(
        `production-plans/${plan.id}/approve`,
        { expectedVersion: 1 },
        env.approver,
      )
      .expect(200);
    expect(response.body).toMatchObject({ approvalState: 'approved' });
  });

  it('approves without targets while the plant books declared targets (declared basis, declared target source)', async () => {
    const product = randomUUID();
    await env.rows(
      `INSERT INTO products (id, name, code, tenant_id) VALUES ($1, 'HDPE-D', $2, $3)`,
      [product, `HDPE-D-${product.slice(0, 8)}`, env.world.tenantA],
    );
    const body = {
      lossBasis: 'declared',
      targetSource: 'declared',
      accountingProductId: null,
      stopsCrossCheck: true,
      identityTolerance: 0,
    };
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body, effective_from, approved_at)
       SELECT $1, 1, 'loss_accounting', NULL, 'tenant', coalesce(max(version), 0) + 1, $2::jsonb, '1970-01-01T00:00:00Z', now()
         FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'loss_accounting' AND scope_key = 'tenant'`,
      [env.world.tenantA, JSON.stringify(body)],
    );
    const declared = await env.createPlan({
      unitId: env.world.unitA2,
      basis: 'time',
      headerTarget: null,
      slices: [{ productId: product }],
    });
    await env.generate(declared.id, 1);
    await env
      .post(
        `production-plans/${declared.id}/approve`,
        { expectedVersion: 1 },
        env.approver,
      )
      .expect(200);
  });
});
