import { HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { addCodedRootCause } from './support/rca-causes';
import { CaseBody, RcaWorld } from './support/rca-world';
import { signToken } from './support/test-app';
import {
  ApprovalInboxView,
  ApprovalItemView,
} from '../../src/v2/approvals/approval-inbox-v2.dto';

interface Person {
  id: string;
  token: string;
}

/**
 * Closure requests reach the approval inbox (defect: the inbox looked for `closure_review`, the workflow stores
 * `Closure Review`): a case in closure review is listed to manager approvers with its separation-of-duties rule
 * (the requester sees it, cannot decide it, and it is not in their decidable list) and leaves the inbox once
 * an independent approver closes it. Isolated proact_test only.
 */
describe('RCA closure requests in the approval inbox (isolated proact_test)', () => {
  const env = new RcaWorld();
  let caseId = '';
  let lead: Person = { id: '', token: '' };
  let approver: Person = { id: '', token: '' };

  async function manager(): Promise<Person> {
    const id = await env.member();
    await env.rows(
      `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version)
       VALUES ($1, $2, 'tenant', $1, 'manager_approver', 1)`,
      [env.world.tenantA, id],
    );
    const token = signToken(env.app, {
      userId: id,
      tenantId: env.world.tenantA,
      role: 'manager_approver',
    });
    return { id, token };
  }

  const inbox = async (token: string, extra = '') =>
    (
      (
        await env
          .get(`approval-inbox?kind=rca-closure&limit=100${extra}`, token)
          .expect(200)
      ).body as ApprovalInboxView
    ).items;
  const listed = async (token: string, extra = '') =>
    (await inbox(token, extra)).find(
      (item: ApprovalItemView) => item.id === caseId,
    );
  const transition = async (body: object, token: string) => {
    const current = (await env.get(`rcas/${caseId}`).expect(200))
      .body as CaseBody;
    return env
      .http()
      .post(`/api/v2/rcas/${caseId}/transitions`)
      .set('Authorization', `Bearer ${token}`)
      .set('If-Match', `"${current.rowVersion}"`)
      .send(body);
  };

  async function verifiedAction(): Promise<void> {
    const now = new Date().toISOString();
    const action = (
      await env
        .post(`rcas/${caseId}/actions`, {
          title: 'Shorten the lubrication interval',
          actionType: 'procedure_change',
          status: 'done',
          completionEvidenceRef: 'PM task revision PM-GB-12 rev 3',
          verificationWindowStart: plus(now, -40 * 24 * HOUR),
          verificationWindowEnd: plus(now, -24 * HOUR),
          baseline: { metric: 'recurrences' },
        })
        .expect(201)
    ).body as { id: string; rowVersion: number };
    await env
      .http()
      .post(`/api/v2/rca-actions/${action.id}/verify`)
      .set('Authorization', `Bearer ${env.admin}`)
      .set('Idempotency-Key', `verify-${action.id}`)
      .set('If-Match', `"${action.rowVersion}"`)
      .expect(200);
  }

  beforeAll(async () => {
    await env.start();
    lead = await manager();
    approver = await manager();
    const created = await env.createCase({
      title: 'Extruder gearbox bearing',
      unitId: env.world.unitA1,
      status: 'In Progress',
      consequenceClass: 'minor',
      rootCause: 'Lubrication interval too long for the duty',
      teamLeadId: lead.id,
      teamMemberIds: [],
      logicTree: [
        {
          id: 'n1',
          parentId: null,
          label: 'Gearbox trip',
          kind: 'event',
          status: 'open',
          notes: null,
        },
        {
          id: 'n2',
          parentId: 'n1',
          label: 'Bearing distress',
          kind: 'hypothesis',
          status: 'verified',
          notes: null,
        },
      ],
    });
    caseId = created.id;
    await verifiedAction();
    for (const step of [{ to: 'Analysis' }, { to: 'Monitoring' }]) {
      const moved = await transition(step, lead.token);
      expect({ status: moved.status, body: moved.body as unknown }).toEqual({
        status: 200,
        body: expect.anything() as unknown,
      });
    }
    await addCodedRootCause(env, env.world.tenantA, caseId);
  });
  afterAll(() => env.stop());

  it('a case in Monitoring is not pending', async () => {
    expect(await listed(approver.token)).toBeUndefined();
  });

  it('a closure request is listed to an independent manager approver, who may decide it', async () => {
    const requested = await transition(
      {
        to: 'Closure Review',
        residualRisk: 'Residual wear on vibration route',
      },
      lead.token,
    );
    expect({
      status: requested.status,
      body: requested.body as unknown,
    }).toEqual({ status: 200, body: expect.anything() as unknown });
    const [stored] = await env.rows<{ status: string }>(
      'SELECT status FROM rcas WHERE id = $1',
      [caseId],
    );
    expect(stored.status).toBe('Closure Review');
    expect(await listed(approver.token)).toMatchObject({
      kind: 'rca-closure',
      title: 'Extruder gearbox bearing',
      state: 'Closure Review',
      unitId: env.world.unitA1,
      authorId: lead.id,
      requiredRoles: ['manager_approver'],
      reviewHref: `/rca/${caseId}#rca-workflow`,
      canDecide: true,
      decisionBlockedReason: null,
      outcome: null,
    });
    expect(await listed(approver.token, '&decidable=true')).toBeDefined();
  });

  it('the requester sees the request but may not decide it (separation of duties)', async () => {
    expect(await listed(lead.token)).toMatchObject({
      canDecide: false,
      decisionBlockedReason:
        'A different approver must decide your own request.',
    });
    expect(await listed(lead.token, '&decidable=true')).toBeUndefined();
  });

  it('is not listed to a role that does not approve closures', async () => {
    expect(await inbox(env.reliability)).toEqual([]);
  });

  it('leaves the inbox once the independent approver closes the case', async () => {
    expect((await transition({ to: 'Closed' }, approver.token)).status).toBe(
      200,
    );
    expect(await listed(approver.token)).toBeUndefined();
    expect(await listed(lead.token)).toBeUndefined();
    const decided = (
      await env
        .get(`approval-inbox/rca-closure/${caseId}`, approver.token)
        .expect(200)
    ).body as ApprovalItemView;
    expect(decided.outcome).toMatchObject({
      decision: 'closed',
      decidedBy: approver.id,
      selfDecided: false,
    });
  });
});
