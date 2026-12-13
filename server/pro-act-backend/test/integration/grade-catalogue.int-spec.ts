import { randomUUID } from 'crypto';
import { ApiError, PlanWorld } from './support/plan-world';

const GRADE_CATALOGUE = 'GradeCatalogue1795200100000';

interface ProductItem {
  id: string;
  code: string;
  family: string | null;
  enabledAtPlant: boolean;
}

/**
 * P5 5.3a (F1): the organisation grade catalogue. An organisation grade (TRAIN-B, family "HDPE film") is usable at
 * a plant only once the plant enables it: a profile for it is 422 PRODUCT_NOT_ENABLED before, 201 after; pickers
 * (`enabledOnly`) list it with `enabledAtPlant`; an approved profile keeps it enabled (409 PRODUCT_IN_USE); a plant
 * product is never enabled (422 PRODUCT_IS_PLANT_PRODUCT). The migration enables every organisation grade a plant
 * already references. Test data only.
 */
describe('organisation grade catalogue and plant enablement (5.3a, F1)', () => {
  const env = new PlanWorld();
  const trainB = randomUUID();
  let profileId = '';

  beforeAll(async () => {
    await env.start();
    await env.rows(
      `INSERT INTO products (id, name, code, tenant_id, organization_id, family)
       SELECT $1, 'TRAIN-B', $3, NULL, t.organization_id::text, 'HDPE film' FROM tenants t WHERE t.id = $2`,
      [trainB, env.world.tenantA, `TRAIN-B-${trainB.slice(0, 6)}`],
    );
  });
  afterAll(() => env.stop());

  const profileBody = () => ({
    unitId: env.world.unitA3,
    productId: trainB,
    quantityUom: 't',
    rateTimebase: 'h',
    effectiveFrom: '2026-01-01T00:00:00Z',
  });
  const enablement = (method: 'put' | 'delete', token = env.admin) =>
    env
      .http()
      [method](`/api/v2/products/${trainB}/plant-enablement`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', randomUUID());
  const items = async (query: string): Promise<ProductItem[]> =>
    (
      (await env.get(`products?${query}`).expect(200)).body as {
        items: ProductItem[];
      }
    ).items;

  it('a profile for an organisation grade the plant has not enabled is 422 PRODUCT_NOT_ENABLED', async () => {
    const res = await env.post('profiles', profileBody()).expect(422);
    expect(res.body).toMatchObject({
      code: 'PRODUCT_NOT_ENABLED',
      details: { productId: trainB },
    });
    expect((await items('enabledOnly=true')).map((p) => p.id)).not.toContain(
      trainB,
    );
    expect(
      (await items('includeOrganization=true')).find((p) => p.id === trainB),
    ).toMatchObject({
      family: 'HDPE film',
      enabledAtPlant: false,
    });
  });

  it('enabling the grade lets the profile through and the picker list says enabledAtPlant', async () => {
    const enabled = await enablement('put').expect(200);
    expect(enabled.body).toMatchObject({
      id: trainB,
      enabledAtPlant: true,
      family: 'HDPE film',
    });
    await enablement('put').expect(200);
    const created = await env.post('profiles', profileBody()).expect(201);
    profileId = (created.body as { id: string }).id;
    const picker = await items('enabledOnly=true');
    expect(picker.find((p) => p.id === trainB)).toMatchObject({
      enabledAtPlant: true,
    });
    expect(picker.map((p) => p.id)).toContain(env.products.p1);
  });

  it('disabling a grade an approved profile uses is 409 PRODUCT_IN_USE', async () => {
    await env.draftPlanningRate(profileId, profileBody().effectiveFrom);
    await env
      .post(`profiles/${profileId}/approve`, {}, env.approver)
      .expect(200);
    const res = await enablement('delete').expect(409);
    expect(res.body).toMatchObject({
      code: 'PRODUCT_IN_USE',
      details: { uses: ['profile'] },
    });
  });

  it('a demand status or a loss-accounting policy that names the grade also keeps it enabled (P5 review M12)', async () => {
    const trainC = randomUUID();
    await env.rows(
      `INSERT INTO products (id, name, code, tenant_id, organization_id, family)
       SELECT $1, 'TRAIN-C', $3, NULL, t.organization_id::text, 'HDPE film' FROM tenants t WHERE t.id = $2`,
      [trainC, env.world.tenantA, `TRAIN-C-${trainC.slice(0, 6)}`],
    );
    const path = `/api/v2/products/${trainC}/plant-enablement`;
    const call = (method: 'put' | 'delete') =>
      env
        .http()
        [method](path)
        .set('Authorization', `Bearer ${env.admin}`)
        .set('Idempotency-Key', randomUUID());
    await call('put').expect(200);
    await env.rows(
      `INSERT INTO demand_statuses (tenant_id, row_version, product_id, status, evidence, effective_from, version, state, approved_at)
       VALUES ($1, 1, $2, 'demand_constrained', 'test', '2026-01-01T00:00:00Z', 1, 'approved', now())`,
      [env.world.tenantA, trainC],
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body, effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, 'm12-' || $2::text, 99, jsonb_build_object('accountingProductId', $3::text),
               '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, env.world.unitA3, trainC],
    );
    const res = await call('delete').expect(409);
    expect(res.body).toMatchObject({
      code: 'PRODUCT_IN_USE',
      details: { uses: ['demand_status', 'loss_accounting'] },
    });
  });

  it('a plant product is never enabled per plant (422 PRODUCT_IS_PLANT_PRODUCT)', async () => {
    const res = await env
      .http()
      .put(`/api/v2/products/${env.products.p1}/plant-enablement`)
      .set('Authorization', `Bearer ${env.admin}`)
      .set('Idempotency-Key', randomUUID())
      .expect(422);
    expect((res.body as ApiError).code).toBe('PRODUCT_IS_PLANT_PRODUCT');
  });

  it('the migration enables every organisation grade a plant already references', async () => {
    const ds = env.harness.dataSource;
    while (await executed(GRADE_CATALOGUE)) {
      await ds.undoLastMigration({ transaction: 'all' });
    }
    await env.harness.runMigrations();
    const rows = await env.rows<{ tenant_id: string; product_id: string }>(
      `SELECT tenant_id, product_id FROM plant_products WHERE product_id = $1`,
      [trainB],
    );
    expect(rows).toEqual([
      { tenant_id: env.world.tenantA, product_id: trainB },
    ]);
    expect(await env.harness.pendingSchemaChanges()).toEqual([]);
  });

  async function executed(name: string): Promise<boolean> {
    const rows = await env.rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM migrations WHERE name = $1`,
      [name],
    );
    return rows[0].n > 0;
  }
});
