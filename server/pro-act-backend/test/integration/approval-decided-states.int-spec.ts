import { randomUUID } from 'crypto';
import { seedApprovalMonths } from './support/approval-months';
import { ActualsWorld } from './support/actuals-world';
import { VersionBody } from './support/plan-world';
import { signToken } from './support/test-app';
import { ApprovalItemView } from '../../src/v2/approvals/approval-inbox-v2.dto';

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);

/**
 * UI review 42.5 (fix round 8): a returned RCA closure, a reopened month step and a returned plan version read "No
 * longer pending" on the approval page; the closure's self-decision flag left out team members. Each reads as decided,
 * with who, when and why, from what the workflow recorded. Isolated proact_test only.
 */
describe('decided states of the approval page (UI review 42.5, isolated test DB)', () => {
  const env = new ActualsWorld();
  let superAdmin = '';
  let actor = '';
  const people = { requester: '', approver: '', member: '' };

  const item = async (path: string, token = superAdmin) =>
    (await env.get(`approval-inbox/${path}`, token).expect(200))
      .body as ApprovalItemView;
  const user = async (name: string, role = 'Engineer') => {
    const id = randomUUID();
    await env.rows(
      "INSERT INTO users (id,name,email,password_hash,role,tenant_id) VALUES ($1,$2,$3,'x',$4,$5)",
      [id, name, `${id}@test.local`, role, env.world.tenantA],
    );
    return id;
  };
  const investigation = async (
    status: string,
    extra: { approvedBy?: string; members?: string[] } = {},
  ) => {
    const [row] = await env.rows<{ id: string }>(
      `INSERT INTO rcas (tenant_id, title, status, unit_id, created_by, team_members, investigator_ids, closure_approved_by, closure_approved_at)
       VALUES ($1, 'Cutter knife breakage', $2, $3, $4, $5, $6::jsonb, $7, CASE WHEN $7::uuid IS NULL THEN NULL ELSE now() END) RETURNING id`,
      [
        env.world.tenantA,
        status,
        env.world.unitA1,
        people.requester,
        JSON.stringify(extra.members ?? [people.member]),
        JSON.stringify([people.requester]),
        extra.approvedBy ?? null,
      ],
    );
    return row.id;
  };
  /** One closure step in the case history, as `recordRcaAudit` writes it. */
  const history = (
    caseId: string,
    step: { verb: string; by: string; at: Date; reason?: string },
  ) =>
    env.rows(
      `INSERT INTO audit_log (tenant_id, actor_id, action, entity_type, entity_id, reason, detail, at)
       VALUES ($1, $2, $3, 'rca_case', $4, $5, $6::jsonb, $7)`,
      [
        env.world.tenantA,
        step.by,
        `rca_case.${step.verb}`,
        caseId,
        step.reason ?? null,
        JSON.stringify({ caseId }),
        step.at,
      ],
    );

  beforeAll(async () => {
    await env.start();
    actor = await user('Decided SuperAdmin', 'SuperAdmin');
    superAdmin = signToken(env.app, {
      userId: actor,
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
    people.requester = await user('Viktor Petrov');
    people.approver = await user('Jonas Weber');
    people.member = await user('Team Member');
  });
  afterAll(() => env.stop());

  it('RCA closure: a returned closure reads "returned" with the approver, the note and who asked when', async () => {
    const id = await investigation('Monitoring');
    const requestedAt = ago(5);
    await history(id, {
      verb: 'closure_requested',
      by: people.requester,
      at: requestedAt,
    });
    await history(id, {
      verb: 'closure_rejected',
      by: people.approver,
      at: ago(2),
      reason: 'Breakage continues at the old rate',
    });
    const decided = await item(`rca-closure/${id}`);
    expect(decided.outcome).toMatchObject({
      decision: 'returned',
      decidedBy: people.approver,
      decidedByName: 'Jonas Weber',
      reason: 'Breakage continues at the old rate',
      selfDecided: false,
    });
    expect(decided).toMatchObject({
      authorId: people.requester,
      authorName: 'Viktor Petrov',
      actions: [],
      canDecide: false,
    });
    expect(Date.parse(decided.createdAt)).toBe(requestedAt.getTime());
  });

  it('RCA closure: a closed then reopened investigation reads "reopened" with who reopened it and why', async () => {
    const id = await investigation('Analysis');
    await history(id, {
      verb: 'closure_requested',
      by: people.requester,
      at: ago(9),
    });
    await history(id, { verb: 'closed', by: people.approver, at: ago(8) });
    await history(id, {
      verb: 'reopened',
      by: people.approver,
      at: ago(1),
      reason: 'The breakage came back on the next shift',
    });
    expect((await item(`rca-closure/${id}`)).outcome).toMatchObject({
      decision: 'reopened',
      decidedBy: people.approver,
      reason: 'The breakage came back on the next shift',
      selfDecided: false,
    });
  });

  it('RCA closure: a SuperAdmin on the team who decided is flagged, whether it closed or returned the closure', async () => {
    const closed = await investigation('Closed', {
      approvedBy: actor,
      members: [actor],
    });
    expect((await item(`rca-closure/${closed}`)).outcome).toMatchObject({
      decision: 'closed',
      decidedBy: actor,
      selfDecided: true,
    });
    const returned = await investigation('Monitoring', { members: [actor] });
    await history(returned, {
      verb: 'closure_rejected',
      by: actor,
      at: ago(1),
    });
    expect((await item(`rca-closure/${returned}`)).outcome).toMatchObject({
      decision: 'returned',
      selfDecided: true,
    });
  });

  it('RCA closure: a case with no closure decision stays "No longer pending" (404)', async () => {
    const id = await investigation('Monitoring');
    await history(id, {
      verb: 'transitioned',
      by: people.requester,
      at: ago(1),
    });
    await env.get(`approval-inbox/rca-closure/${id}`, superAdmin).expect(404);
  });

  /** One month's close cycle as `month_close_actions` records it, `steps` hours apart, then the reopen (now). */
  const reopenAfter = async (
    monthId: string,
    steps: ReadonlyArray<{ action: string; from: string; to: string }>,
    findings: unknown[] = [],
  ) => {
    for (const [index, step] of steps.entries())
      await env.rows(
        `INSERT INTO month_close_actions (tenant_id, row_version, month_close_id, action, from_state, to_state, actor_id, reason, detail, created_at)
         VALUES ($1, 1, $2, $3, $4, $5, $6, NULL, $7::jsonb, now() - make_interval(hours => $8))`,
        [
          env.world.tenantA,
          monthId,
          step.action,
          step.from,
          step.to,
          actor,
          JSON.stringify({ materiality: findings }),
          steps.length - index,
        ],
      );
    await env.rows(
      `INSERT INTO month_close_actions (tenant_id, row_version, month_close_id, action, from_state, to_state, actor_id, reason, detail, created_at)
       VALUES ($1, 1, $2, 'reopen', $3, 'open', $4, 'Late correction on the 14th', '{}'::jsonb, now())`,
      [env.world.tenantA, monthId, steps.at(-1)?.to, people.approver],
    );
    await env.rows(
      `UPDATE month_closes SET state = 'open', quantities_closed_by = NULL, quantities_closed_at = NULL, materiality_required = false,
              materiality_reviewed_by = NULL, materiality_reviewed_at = NULL, finance_signed_off_by = NULL, finance_signed_off_at = NULL,
              reopen_count = reopen_count + 1 WHERE id = $1`,
      [monthId],
    );
  };
  const CLOSE = {
    action: 'close_quantities',
    from: 'open',
    to: 'quantities_closed',
  };
  const REVIEW = {
    action: 'review_materiality',
    from: 'quantities_closed',
    to: 'quantities_closed',
  };
  const SIGN_OFF = {
    action: 'sign_off_finance',
    from: 'quantities_closed',
    to: 'finance_signed_off',
  };

  it('month steps: "reopened" only on the steps the reopen undid; a step still pending reads "No longer pending" (owner D35)', async () => {
    await seedApprovalMonths(env, actor);
    const [january, february, march] = await env.rows<{ id: string }>(
      "SELECT id FROM month_closes WHERE tenant_id = $1 AND month_key IN ('2027-01', '2027-02', '2027-03') ORDER BY month_key",
      [env.world.tenantA],
    );
    const findings = [{ code: 'adjustment_share' }];
    // January: reviewed and signed off, then reopened; February: quantities closed only; March: reviewed, finance pending
    await reopenAfter(january.id, [CLOSE, REVIEW, SIGN_OFF], findings);
    await reopenAfter(february.id, [CLOSE]);
    await reopenAfter(march.id, [CLOSE, REVIEW], findings);
    for (const path of [
      `month-finance/${january.id}`,
      `month-materiality/${january.id}`,
      `month-materiality/${march.id}`,
    ])
      expect([path, (await item(path)).outcome]).toMatchObject([
        path,
        {
          decision: 'reopened',
          decidedBy: people.approver,
          reason: 'Late correction on the 14th',
          selfDecided: false,
        },
      ]);
    for (const path of [
      `month-finance/${february.id}`,
      `month-materiality/${february.id}`,
      `month-finance/${march.id}`,
    ])
      await env.get(`approval-inbox/${path}`, superAdmin).expect(404);
  });

  it('plan: a returned version reads "returned" with its reason, also once a legacy save relabels the header "Draft"', async () => {
    const plan = await env.createPlan({ unitId: env.world.unitA3 });
    await env
      .post(`production-plans/${plan.id}/submit`, { expectedVersion: 1 })
      .expect(200);
    const returned = (
      await env
        .post(
          `production-plans/${plan.id}/return`,
          { expectedVersion: 1, reason: 'Target too high for November' },
          env.approver,
        )
        .expect(200)
    ).body as VersionBody;
    const expected = {
      decision: 'returned',
      reason: 'Target too high for November',
      selfDecided: false,
    };
    expect((await item(`plan/${returned.id}`)).outcome).toMatchObject(expected);
    await env.rows(
      "UPDATE production_plans SET approval_status = 'Draft' WHERE id = $1",
      [plan.id],
    );
    expect((await item(`plan/${returned.id}`)).outcome).toMatchObject(expected);
    await env
      .post(`production-plans/${plan.id}/submit`, { expectedVersion: 1 })
      .expect(200);
    expect((await item(`plan/${returned.id}`)).outcome).toBeNull();
  });
});
