import { randomUUID } from 'crypto';
import { seedPlantPolicyDrafts } from '../../src/policies/plant-policy-seeds';
import { ActualsWorld } from './support/actuals-world';

interface PolicyBody {
  id: string;
  unitId: string | null;
  version: number;
  state: string;
  durationThresholdSeconds: number;
  costThreshold: number | null;
  repeatCount: number;
  repeatWindowDays: number;
  autoCreate: string;
  effectiveTo: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
}

/**
 * `rca_policy` over `/v2/rca-policies` (plan 3.9, D13) on real Postgres: no version before a sign-off (422, owner N4),
 * the plant's seeded template draft approved by a second person, new versions proposed by one manager and approved by another (C02) closing the previous one, the unit
 * override, roles and scope. Test data only.
 */
describe('RCA trigger policy API (plan 3.9)', () => {
  const env = new ActualsWorld();
  env.plantRules = false;
  let unitManager = '';

  const change = {
    durationThresholdSeconds: 1800,
    repeatCount: 2,
    repeatWindowDays: 14,
    autoCreate: 'create',
    costThreshold: 5000,
    costCurrency: 'USD',
    notes: 'tighter after audit',
  };
  const current = async (query = '', token = env.admin) =>
    (await env.get(`rca-policies/current${query}`, token).expect(200))
      .body as PolicyBody;

  /** A second manager approver signs the draft off (C02). */
  const approve = (id: string, token = env.approver) =>
    env.post(`policy-versions/${id}/approve`, {}, token).expect(200);

  beforeAll(async () => {
    await env.start();
    unitManager = await env.unitUser(env.world.unitA1);
  });
  afterAll(() => env.stop());

  it('current answers 422 POLICY_NOT_APPROVED before any approval; a seeded draft approved by a second person is current', async () => {
    const tenantId = env.world.tenantA;
    // rca_policy rows only: the world pins its own source_authority v1 for every tenant (pinSourceAuthority, P3 3.10)
    const count = async () =>
      (
        await env.rows<{ n: number }>(
          `SELECT count(*)::int AS n FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'rca_policy'`,
          [tenantId],
        )
      )[0].n;
    expect(
      (await env.get('rca-policies/current', env.analyst).expect(422)).body,
    ).toMatchObject({
      code: 'POLICY_NOT_APPROVED',
      details: { kind: 'rca_policy', unitId: null },
    });
    // the list no longer seeds either
    expect((await env.get('rca-policies').expect(200)).body).toMatchObject({
      items: [],
    });
    expect(await count()).toBe(0);
    // the drafts a plant gets at creation (seedPlantPolicyDrafts), then a manager signs the RCA one off
    await seedPlantPolicyDrafts(env.harness.dataSource.manager, {
      tenantId,
      createdBy: null,
      at: new Date(),
    });
    const [seeded] = await env.rows<{ id: string }>(
      `SELECT id FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'rca_policy'`,
      [tenantId],
    );
    await approve(seeded.id);
    expect(await current('', env.analyst)).toMatchObject({
      id: seeded.id,
      unitId: null,
      version: 1,
      state: 'approved',
      durationThresholdSeconds: 7200,
      lostQuantityShareOfDailyPlan: 0.01,
      repeatMatch: 'asset_and_mode',
      criticalAssets: { thresholdFactor: 0.5 },
      repeatCount: 3,
      repeatWindowDays: 30,
      autoCreate: 'recommend',
      costThreshold: null,
      effectiveTo: null,
    });
  });

  it('a manager proposes version 2; once another manager approves it current returns it and version 1 is closed', async () => {
    const created = (await env.post('rca-policies', change).expect(201))
      .body as PolicyBody;
    expect(created).toMatchObject({
      version: 2,
      unitId: null,
      durationThresholdSeconds: 1800,
      costThreshold: 5000,
      costCurrency: 'USD',
      autoCreate: 'create',
      // D17 options the body left out keep the values of the version in force
      repeatMatch: 'asset_and_mode',
      lostQuantityShareOfDailyPlan: 0.01,
    });
    expect(created).toMatchObject({
      state: 'proposed',
      approvedBy: null,
      approvedAt: null,
    });
    expect(await current()).toMatchObject({ version: 1 });
    await approve(created.id);
    expect(await current()).toMatchObject({
      id: created.id,
      version: 2,
      state: 'approved',
    });
    const list = (await env.get('rca-policies').expect(200)).body as {
      items: PolicyBody[];
    };
    expect(list.items.map((p) => p.version)).toEqual([2, 1]);
    expect(list.items[1].effectiveTo).not.toBeNull();
  });

  it('pages newest version first with a cursor', async () => {
    const first = (await env.get('rca-policies?limit=1').expect(200)).body as {
      items: PolicyBody[];
      nextCursor: string;
    };
    expect(first.items.map((p) => p.version)).toEqual([2]);
    const second = (
      await env
        .get(`rca-policies?limit=1&cursor=${first.nextCursor}`)
        .expect(200)
    ).body as { items: PolicyBody[]; nextCursor: string | null };
    expect(second.items.map((p) => p.version)).toEqual([1]);
    expect(second.nextCursor).toBeNull();
  });

  it('403 for a non-manager and for a unit-limited manager on the tenant-wide policy', async () => {
    await env.post('rca-policies', change, env.analyst).expect(403);
    const limited = await env
      .post('rca-policies', change, unitManager)
      .expect(403);
    expect((limited.body as { code: string }).code).toBe(
      'TENANT_SCOPE_REQUIRED',
    );
  });

  it('a unit override wins for that unit only', async () => {
    const unit = env.world.unitA1;
    const override = (
      await env
        .post(
          'rca-policies',
          { ...change, unitId: unit, durationThresholdSeconds: 600 },
          unitManager,
        )
        .expect(201)
    ).body as PolicyBody;
    expect(override).toMatchObject({ unitId: unit, version: 1 });
    await approve(override.id, await env.unitUser(unit));
    expect(await current(`?unitId=${unit}`)).toMatchObject({
      id: override.id,
      durationThresholdSeconds: 600,
    });
    expect(await current(`?unitId=${env.world.unitA2}`)).toMatchObject({
      unitId: null,
      version: 2,
    });
    const units = (await env.get(`rca-policies?unitId=${unit}`).expect(200))
      .body as { items: PolicyBody[] };
    expect(units.items.map((p) => p.id)).toEqual([override.id]);
  });

  it('422 for a unit of another tenant or outside the caller scope, and for an invalid body', async () => {
    const foreign = await env
      .get(`rca-policies/current?unitId=${env.world.unitB1}`)
      .expect(422);
    expect((foreign.body as { code: string }).code).toBe('INVALID_REFERENCE');
    await env
      .post(
        'rca-policies',
        { ...change, unitId: env.world.unitA2 },
        unitManager,
      )
      .expect(422);
    await env
      .post('rca-policies', { ...change, unitId: randomUUID() })
      .expect(422);
    await env
      .post('rca-policies', { ...change, repeatWindowDays: 400 })
      .expect(422);
    await env.post('rca-policies', { ...change, extra: true }).expect(422);
    const noCurrency = await env
      .post('rca-policies', { ...change, costCurrency: null })
      .expect(422);
    expect((noCurrency.body as { code: string }).code).toBe('INVALID_POLICY');
    await env
      .post('rca-policies', { ...change, fmea: { method: 'rpn' } })
      .expect(422);
  });

  it('raising the RCA duration trigger to 3 h needs a second approver', async () => {
    const draft = (
      await env
        .post('rca-policies', { ...change, durationThresholdSeconds: 10800 })
        .expect(201)
    ).body as PolicyBody;
    expect((await current()).durationThresholdSeconds).toBe(1800);
    const refused = await env
      .post(`policy-versions/${draft.id}/approve`, {}, env.admin)
      .expect(403);
    expect((refused.body as { code: string }).code).toBe(
      'SEPARATION_OF_DUTIES',
    );
    await approve(draft.id);
    expect((await current()).durationThresholdSeconds).toBe(10800);
  });
});
