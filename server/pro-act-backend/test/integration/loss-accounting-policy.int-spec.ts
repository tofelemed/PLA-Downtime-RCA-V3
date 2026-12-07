import { randomUUID } from 'crypto';
import { ActualsWorld } from './support/actuals-world';
import { ApiError } from './support/plan-world';

interface VersionBody {
  id: string;
  version: number;
  state: string;
  inForce: boolean;
  basedOnId: string | null;
  policy: {
    lossBasis: string;
    identityTolerance: number;
    accountingProductId: string | null;
  };
}

interface InForceBody {
  policyId: string;
  policy: { lossBasis: string };
}

/**
 * Production loss accounting policy (declared mode, D1-D12) on real Postgres: versions are maker-checker like the
 * source authority. A version has no grain and no accounting unit (P4 4.2b): approving one publishes no calendar; the
 * per-unit PLA cadence cuts the periods (`unit-period-grains.int-spec.ts`). Test data only.
 */
describe('loss accounting policy (declared mode, D1-D12)', () => {
  const env = new ActualsWorld();
  let integration = '';
  let accountant = '';
  let checker = '';

  beforeAll(async () => {
    await env.start();
    await env.rows(
      `UPDATE sites SET timezone = 'Asia/Tehran' WHERE tenant_id = $1`,
      [env.world.tenantA],
    );
    const { unitA3 } = env.world;
    integration = await env.unitUser(unitA3, 'integration_admin');
    accountant = await env.unitUser(unitA3, 'production_accountant');
    checker = await env.unitUser(unitA3, 'production_accountant');
  });
  afterAll(() => env.stop());

  const draft = (token: string, body: Record<string, unknown>) =>
    env
      .post('loss-accounting/versions', body, token)
      .set('Idempotency-Key', randomUUID());
  const decide = (id: string, action: string, token: string, body = {}) =>
    env
      .post(`loss-accounting/versions/${id}/${action}`, body, token)
      .set('Idempotency-Key', randomUUID());
  const inForce = async (unitId = env.world.unitA3, token = accountant) =>
    (await env.get(`loss-accounting?unitId=${unitId}`, token).expect(200))
      .body as InForceBody;
  const calendars = (unitId: string) =>
    env.rows(
      `SELECT id FROM calendar_versions WHERE unit_id = $1 AND shift_templates @> '[{"name": "Day"}]'`,
      [unitId],
    );

  it('a draft is not in force; another approver approves it and it publishes no calendar', async () => {
    const before = await inForce();
    expect(before.policy).toMatchObject({ lossBasis: 'computed' });
    expect(before.policy).not.toHaveProperty('grain');
    expect(before.policy).not.toHaveProperty('accountingUnitId');
    const proposed = (
      await draft(integration, {
        unitId: env.world.unitA3,
        lossBasis: 'declared',
        targetSource: 'declared',
        identityTolerance: 0.5,
        accountingProductId: env.products.p1,
      }).expect(201)
    ).body as VersionBody;
    expect(proposed).toMatchObject({
      state: 'proposed',
      inForce: false,
      basedOnId: before.policyId,
      policy: {
        lossBasis: 'declared',
        accountingProductId: env.products.p1,
      },
    });
    expect((await inForce()).policyId).toBe(before.policyId);

    const role = await decide(proposed.id, 'approve', integration).expect(403);
    expect((role.body as ApiError).code).toBe('FORBIDDEN_ROLE');
    const own = (
      await draft(accountant, {
        unitId: env.world.unitA3,
        identityTolerance: 1,
      }).expect(201)
    ).body as VersionBody;
    const sod = await decide(own.id, 'approve', accountant).expect(403);
    expect((sod.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');

    const approved = (
      await decide(proposed.id, 'approve', checker, {
        reason: 'checked',
      }).expect(200)
    ).body as VersionBody;
    expect(approved).toMatchObject({ state: 'approved', inForce: true });
    expect((await inForce()).policyId).toBe(proposed.id);
    expect(await calendars(env.world.unitA3)).toHaveLength(0);
    const stale = await decide(own.id, 'approve', checker).expect(409);
    expect((stale.body as ApiError).code).toBe('STALE_DRAFT');
    const again = await decide(proposed.id, 'approve', checker).expect(409);
    expect((again.body as ApiError).code).toBe('INVALID_TRANSITION');
  });

  it('refuses grain, an accounting unit and a foreign product; a rejection keeps the version in force', async () => {
    for (const legacy of [
      { grain: 'day' },
      { accountingUnitId: randomUUID() },
    ]) {
      const refused = await draft(integration, {
        unitId: env.world.unitA3,
        ...legacy,
      }).expect(422);
      expect((refused.body as ApiError).code).toBe('VALIDATION_FAILED');
    }
    const product = await draft(integration, {
      unitId: env.world.unitA3,
      accountingProductId: randomUUID(),
    }).expect(422);
    expect((product.body as ApiError).code).toBe('INVALID_REFERENCE');
    expect((product.body as ApiError).message).toContain('accountingProductId');
    const notUuid = await draft(integration, {
      unitId: env.world.unitA3,
      accountingProductId: 'HD5502',
    }).expect(422);
    expect((notUuid.body as ApiError).code).toBe('VALIDATION_FAILED');

    const before = await inForce();
    const proposed = (
      await draft(integration, {
        unitId: env.world.unitA3,
        identityTolerance: 2,
      }).expect(201)
    ).body as VersionBody;
    const rejected = (
      await decide(proposed.id, 'reject', checker, {
        reason: 'not before month end',
      }).expect(200)
    ).body as VersionBody;
    expect(rejected).toMatchObject({ state: 'rejected', inForce: false });
    expect((await inForce()).policyId).toBe(before.policyId);
    expect(await calendars(env.world.unitA3)).toHaveLength(0);
    await env
      .get(`loss-accounting/versions/${proposed.id}`, env.adminB)
      .expect(404);
  });
});
