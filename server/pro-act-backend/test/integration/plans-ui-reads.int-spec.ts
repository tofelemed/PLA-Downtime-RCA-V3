import { randomUUID } from 'crypto';
import { bearer, signToken } from './support/test-app';
import { DAY2, DAY3, PlanWorld, VersionBody } from './support/plan-world';

interface ListBody<T> {
  items: T[];
  nextCursor: string | null;
  scope: { tenantId: string; unitIds?: string[] };
}

interface ProductBody {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

/**
 * Plan 3.4 reads added for the plans / profiles UI: `GET /api/v2/products` (tenant master data for the
 * pickers; tenant from the identity, no `tenantId` parameter, no legacy cost) and
 * `GET /api/v2/production-plans/{id}/versions` (history newest first, supersession visible, keyset
 * pages, foreign and out-of-scope plans 404).
 */
describe('v2 reads for the plans / profiles UI (plan 3.4)', () => {
  const env = new PlanWorld();
  let unitOperator = '';

  beforeAll(async () => {
    await env.start();
    const operatorId = randomUUID();
    await env.rows(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, 'unit operator', $2, 'x', 'Operator', $3)`,
      [operatorId, `${operatorId}@test.local`, env.world.tenantA],
    );
    await env.rows(
      `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version) VALUES ($1, $2, 'unit', $3, 'operator', 1)`,
      [env.world.tenantA, operatorId, env.world.unitA2],
    );
    unitOperator = signToken(env.app, {
      userId: operatorId,
      tenantId: env.world.tenantA,
      role: 'Operator',
    });
  });
  afterAll(() => env.stop());

  it('lists the tenant products only, without the legacy cost', async () => {
    const mine = (await env.get('products').expect(200))
      .body as ListBody<ProductBody>;
    expect(mine.items.map((p) => p.id).sort()).toEqual(
      [env.products.p1, env.products.p2].sort(),
    );
    const [item] = mine.items;
    // P5 5.3a: the organisation grade catalogue adds family, spec and whether this plant makes the grade
    expect(Object.keys(item).sort()).toEqual([
      'availability',
      'code',
      'createdAt',
      'description',
      'enabledAtPlant',
      'family',
      'id',
      'isActive',
      'name',
      'rowVersion',
      'spec',
      'updatedAt',
    ]);
    expect(item).not.toHaveProperty('legacyStandardCost');
    expect(item.code).toMatch(/^HDPE-/);
    expect(item).toMatchObject({ isActive: true });
    expect(mine.scope).toEqual({ tenantId: env.world.tenantA });
    const other = (await env.get('products', env.adminB).expect(200))
      .body as ListBody<ProductBody>;
    expect(other.items.map((p) => p.id)).toEqual([env.products.pB]);
  });

  it('pages products with a keyset cursor; tenantId in the query is 400, no token 401', async () => {
    const first = (await env.get('products?limit=1').expect(200))
      .body as ListBody<ProductBody>;
    expect(first.items).toHaveLength(1);
    const second = (
      await env
        .get(
          `products?limit=1&cursor=${encodeURIComponent(first.nextCursor ?? '')}`,
        )
        .expect(200)
    ).body as ListBody<ProductBody>;
    expect(second.items[0].id).not.toBe(first.items[0].id);
    expect(second.nextCursor).toBeNull();
    await env.get(`products?tenantId=${env.world.tenantB}`).expect(400);
    await env.http().get('/api/v2/products').expect(401);
  });

  it('lists plan versions newest first with supersession; pages; foreign plans 404', async () => {
    const plan = await env.createPlan({ name: 'history' });
    await env.generate(plan.id, 1);
    await env
      .post(
        `production-plans/${plan.id}/approve`,
        { expectedVersion: 1 },
        env.approver,
      )
      .expect(200);
    await env
      .post(`production-plans/${plan.id}/versions`, {
        headerTarget: '900',
        changeReason: 'less demand',
      })
      .expect(201);
    const history = (
      await env.get(`production-plans/${plan.id}/versions`).expect(200)
    ).body as ListBody<VersionBody & { changeReason: string | null }>;
    expect(
      history.items.map((v) => [v.version, v.approvalState, v.headerTarget]),
    ).toEqual([
      [2, 'draft', '900'],
      [1, 'approved', '1000'],
    ]);
    expect(history.items[0]).not.toHaveProperty('slices');
    const page = (
      await env.get(`production-plans/${plan.id}/versions?limit=1`).expect(200)
    ).body as ListBody<VersionBody>;
    expect(page.items.map((v) => v.version)).toEqual([2]);
    const rest = (
      await env
        .get(
          `production-plans/${plan.id}/versions?limit=1&cursor=${encodeURIComponent(page.nextCursor ?? '')}`,
        )
        .expect(200)
    ).body as ListBody<VersionBody>;
    expect(rest.items.map((v) => v.version)).toEqual([1]);
    await env
      .get(`production-plans/${plan.id}/versions`, env.adminB)
      .expect(404);
    await env
      .get(`production-plans/${plan.id}/versions`, unitOperator)
      .expect(404);
    await env
      .http()
      .get(`/api/v2/production-plans/${plan.id}/versions?sort=version`)
      .set(bearer(env.admin))
      .expect(422);
  });
  it('lists plans newest window first, each with its approved version in force (owner D21, D25; page 33)', async () => {
    const later = await env.createPlan({
      name: 'in force later window',
      validFrom: DAY2,
      validTo: DAY3,
    });
    await env.generate(later.id, 1);
    await env
      .post(
        `production-plans/${later.id}/approve`,
        { expectedVersion: 1 },
        env.approver,
      )
      .expect(200);
    const earlier = await env.createPlan({ name: 'earlier window' });
    type Row = {
      id: string;
      currentVersion: number;
      inForceVersion: number | null;
    };
    const listed = async () =>
      (
        (await env.get('production-plans?limit=200').expect(200))
          .body as ListBody<Row>
      ).items
        .filter((p) => p.id === later.id || p.id === earlier.id)
        .map((p) => [p.id, p.currentVersion, p.inForceVersion]);
    // the later window leads although its plan was created first
    expect(await listed()).toEqual([
      [later.id, 1, 1],
      [earlier.id, 1, null],
    ]);
    await env
      .post(`production-plans/${later.id}/versions`, {
        headerTarget: '900',
        changeReason: 'less demand',
      })
      .expect(201);
    // a new version of the same window keeps the plan's place
    expect(await listed()).toEqual([
      [later.id, 2, 1],
      [earlier.id, 1, null],
    ]);
    const one = await env.get(`production-plans/${later.id}`).expect(200);
    expect(one.body).toMatchObject({ currentVersion: 2, inForceVersion: 1 });
  });

  it('pages plans by window start, ties on the plan id, each plan once (owner D25)', async () => {
    const unitId = env.world.unitA2;
    const created = [
      await env.createPlan({
        name: 'tie one',
        unitId,
        validFrom: DAY2,
        validTo: DAY3,
      }),
      await env.createPlan({
        name: 'tie two',
        unitId,
        validFrom: DAY2,
        validTo: DAY3,
      }),
      await env.createPlan({ name: 'first day', unitId }),
    ];
    const ties = created
      .slice(0, 2)
      .map((plan) => plan.id)
      .sort()
      .reverse();
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = `production-plans?unitId=${unitId}&limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const page = (await env.get(query).expect(200)).body as ListBody<{
        id: string;
      }>;
      seen.push(...page.items.map((plan) => plan.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toEqual([...ties, created[2].id]);
    await env.get(`production-plans?sort=createdAt`).expect(422);
  });
});
