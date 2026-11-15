import { randomUUID } from 'crypto';
import { bearer, signToken } from './support/test-app';
import { json, RuleBody, RulesWorld } from './support/rules-world';
import {
  ApprovalChangesView,
  ApprovalItemView,
} from '../../src/v2/approvals/approval-inbox-v2.dto';

/**
 * UI review 42.5 (fix round 8) for rules: the retire dialog asked for a reason that was never stored, so a retired
 * rule's Decision card could not show it; and a decided activation read its version against nothing. Isolated
 * proact_test only.
 */
describe('rule decisions on the approval page (UI review 42.5, isolated test DB)', () => {
  const env = new RulesWorld();
  let superAdmin = '';
  const tokens = () => env.tokens;
  const created = async (name: string) =>
    json<RuleBody>(
      await env
        .post('rules', {
          kind: 'coding_default',
          name,
          definition: env.t22Definition(),
        })
        .expect(201),
    );
  const decided = async (id: string) =>
    json<ApprovalItemView>(
      await env.get(`approval-inbox/rule/${id}`, superAdmin).expect(200),
    );

  beforeAll(async () => {
    await env.start();
    const actor = randomUUID();
    await env.harness.dataSource.query(
      "INSERT INTO users (id,name,email,password_hash,role,tenant_id) VALUES ($1,'Rules SuperAdmin',$2,'x','SuperAdmin',$3)",
      [actor, `${actor}@test.local`, env.world.tenantA],
    );
    superAdmin = signToken(env.app, {
      userId: actor,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
  });
  afterAll(() => env.stop());

  it('a retire reason is stored with the rule and read on its Decision card', async () => {
    const rule = await created('Retired with a reason');
    await env
      .post(
        `rules/${rule.id}/retire`,
        { reason: ' Replaced by the stop-length rule ' },
        tokens().approver,
        rule.rowVersion,
      )
      .expect(200);
    const [stored] = await env.harness.dataSource.query<
      Array<{ reason: string | null }>
    >('SELECT retire_reason AS reason FROM rules WHERE id = $1', [rule.id]);
    expect(stored.reason).toBe('Replaced by the stop-length rule');
    expect((await decided(rule.id)).outcome).toMatchObject({
      decision: 'retired',
      reason: 'Replaced by the stop-length rule',
    });
  });

  it('a retire without a reason (and every rule retired before it was kept) reads no reason', async () => {
    const rule = await created('Retired without a reason');
    await env
      .post(`rules/${rule.id}/retire`, {}, tokens().approver, rule.rowVersion)
      .expect(200);
    expect((await decided(rule.id)).outcome).toMatchObject({
      decision: 'retired',
      reason: null,
    });
    await env
      .post(
        `rules/${randomUUID()}/retire`,
        { reason: 'x', extra: true },
        tokens().approver,
        1,
      )
      .expect(422);
  });

  it('a decided activation reads the version it activated against the version in force before it', async () => {
    let rule = await created('Activated twice');
    rule = json<RuleBody>(
      await env
        .post(
          `rules/${rule.id}/activate`,
          {},
          tokens().approver,
          rule.rowVersion,
        )
        .expect(200),
    );
    const draft = {
      ...env.t22Definition(),
      then: [{ set: 'scheduleClass', value: 'external' }],
    };
    rule = json<RuleBody>(
      await env
        .http()
        .put(`/api/v2/rules/${rule.id}`)
        .set(bearer(tokens().author))
        .set('If-Match', `"${rule.rowVersion}"`)
        .send({ definition: draft })
        .expect(200),
    );
    await env
      .post(`rules/${rule.id}/activate`, {}, tokens().approver, rule.rowVersion)
      .expect(200);
    expect((await decided(rule.id)).outcome?.decision).toBe('activated');
    const view = json<ApprovalChangesView>(
      await env
        .get(`approval-inbox/rule/${rule.id}/changes`, superAdmin)
        .expect(200),
    );
    expect(view).toMatchObject({
      mode: 'diff',
      beforeLabel: 'Previous version 1',
    });
    expect(
      view.fields.find((field) => field.key === 'definition.then.0.value'),
    ).toMatchObject({ before: 'unplanned', after: 'external', changed: true });
  });
});
