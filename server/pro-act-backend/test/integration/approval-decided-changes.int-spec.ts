import { randomUUID } from 'crypto';
import { ActualsWorld } from './support/actuals-world';
import { VersionBody } from './support/plan-world';
import { signToken } from './support/test-app';
import { ApprovalChangesView } from '../../src/v2/approvals/approval-inbox-v2.dto';

/**
 * UI review 42.5 (fix round 8): What changes of a decided version read against the predecessor approved today. Once
 * the predecessor was retired the version read "New record", and a version approved later stood in as the
 * "predecessor". A decided record now reads against the predecessor in force when it was decided. Isolated
 * proact_test only.
 */
describe('decided What changes: the predecessor in force at the decision (UI review 42.5, isolated test DB)', () => {
  const env = new ActualsWorld();
  let superAdmin = '';
  let profileId = '';
  const created = async (path: string, body: object) =>
    (
      (await env.post(path, body, superAdmin).expect(201)).body as {
        id: string;
      }
    ).id;
  const changes = async (kind: string, id: string) =>
    (
      await env
        .get(`approval-inbox/${kind}/${id}/changes`, superAdmin)
        .expect(200)
    ).body as ApprovalChangesView;
  const rateField = (view: ApprovalChangesView) =>
    view.fields.find((field) => field.key === 'rate');
  const rate = (value: string, effectiveFrom: string) =>
    created(`profiles/${profileId}/rates`, {
      rateKind: 'planning',
      rate: value,
      timebase: 'h',
      effectiveFrom,
    });
  const approve = (id: string, supersede = false) =>
    env.post(`rates/${id}/approve`, { supersede }, superAdmin).expect(200);
  const retire = (id: string) =>
    env.post(`rates/${id}/retire`, {}, superAdmin).expect(200);

  beforeAll(async () => {
    await env.start();
    const actor = randomUUID();
    await env.rows(
      "INSERT INTO users (id,name,email,password_hash,role,tenant_id) VALUES ($1,'Changes SuperAdmin',$2,'x','SuperAdmin',$3)",
      [actor, actor + '@test.local', env.world.tenantA],
    );
    superAdmin = signToken(env.app, {
      userId: actor,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
    profileId = await created('profiles', {
      unitId: env.world.unitA1,
      productId: env.products.p1,
      operatingMode: 'decided-changes',
      quantityUom: 't',
      rateTimebase: 'h',
      effectiveFrom: '2027-01-01T00:00:00Z',
    });
  });
  afterAll(() => env.stop());

  it('after a Supersede, a decided version still reads against the version it replaced, even once that is retired', async () => {
    const first = await rate('28', '2027-01-01T00:00:00Z');
    await approve(first);
    const second = await rate('29', '2027-02-01T00:00:00Z');
    await approve(second, true);
    const before = await changes('rate', second);
    expect(before.mode).toBe('diff');
    expect(Number(rateField(before)?.before)).toBe(28);
    await retire(first);
    const after = await changes('rate', second);
    expect(after.mode).toBe('diff');
    expect(Number(rateField(after)?.before)).toBe(28);
    expect(Number(rateField(after)?.after)).toBe(29);
    // fix round 9: a decided record's value column reads its decision, never "Pending"
    expect(after.afterLabel).toBe('Approved');
  });

  it('a retired draft reads against the version then in force, never one approved after it', async () => {
    const draft = await rate('30', '2027-04-01T00:00:00Z');
    await retire(draft);
    const later = await rate('31', '2027-03-01T00:00:00Z');
    await approve(later, true);
    const view = await changes('rate', draft);
    expect(view.mode).toBe('diff');
    expect(Number(rateField(view)?.before)).toBe(29);
    expect(Number(rateField(view)?.after)).toBe(30);
    expect(view.afterLabel).toBe('Value');
  });

  it('plan: the first approved version has no predecessor, never its successor; the next reads against it', async () => {
    const plan = await env.approvedPlan(env.world.unitA2);
    const [first] = await env.rows<{ id: string }>(
      'SELECT id FROM plan_versions WHERE plan_id = $1 AND version = 1',
      [plan.id],
    );
    await env
      .post(`production-plans/${plan.id}/versions`, {
        headerTarget: '1200',
        changeReason: 'more demand',
      })
      .expect(201);
    await env.generate(plan.id, 2);
    const second = (
      await env
        .post(
          `production-plans/${plan.id}/approve`,
          { expectedVersion: 2 },
          env.approver,
        )
        .expect(200)
    ).body as VersionBody;
    const firstView = await changes('plan', first.id);
    expect(firstView.mode).toBe('full');
    expect(firstView.afterLabel).toBe('Approved');
    const secondView = await changes('plan', second.id);
    expect(secondView.mode).toBe('diff');
    const target = secondView.fields.find(
      (field) => field.key === 'headerTarget',
    );
    expect(Number(target?.before)).toBe(1000);
    expect(Number(target?.after)).toBe(1200);
  });
});
