import { HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { RcaWorld } from './support/rca-world';
import { signToken } from './support/test-app';

interface Correction {
  value: string;
  status: string;
  decidedAt: string | null;
}

interface BaselineUsed {
  source: string;
  value: string;
  correctionApprovedAt: string | null;
}

interface ActionBody {
  id: string;
  rowVersion: number;
  baseline: {
    correction: Correction | null;
    approvedCorrection?: Correction | null;
  };
  postAction: {
    realized: { expected: string; baselineUsed: BaselineUsed };
    effectiveness: { baselineUsed: BaselineUsed };
  } | null;
}

const DAY = 24 * HOUR;

/**
 * CA3 baseline corrections on real Postgres (owner, 14 Nov 2026, "Keep approved until replaced"): an approved
 * correction stays in force — with the verdict and realized difference worked out from it — while a newer
 * proposal waits or after it is rejected; approving the newer one replaces it and clears the results for a
 * new evaluation. Each stored result records the baseline it used.
 */
describe('RCA baseline corrections kept until replaced (owner, 14 Nov 2026)', () => {
  const env = new RcaWorld();
  let approver = '';
  let action: ActionBody;

  /** A second manager approver: the TenantAdmin proposes, this one decides (separation of duties). */
  async function managerApprover(): Promise<string> {
    const id = await env.member();
    await env.rows(
      `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version)
       VALUES ($1, $2, 'tenant', $1, 'manager_approver', 1)`,
      [env.world.tenantA, id],
    );
    return signToken(env.app, {
      userId: id,
      tenantId: env.world.tenantA,
      role: 'manager_approver',
    });
  }

  const command = async (path: string, body: object, token: string) => {
    const response = await env
      .http()
      .post(`/api/v2/rca-actions/${action.id}/${path}`)
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', `${path}-${action.id}-${action.rowVersion}`)
      .set('If-Match', `"${action.rowVersion}"`)
      .send(body)
      .expect(200);
    action = response.body as ActionBody;
  };
  const propose = (value: string) =>
    command(
      'baseline-correction',
      { value, reason: 'one of the stops was recorded twice' },
      env.admin,
    );
  const decide = (approve: boolean) =>
    command('baseline-correction/decision', { approve }, approver);
  const verify = () => command('verify', {}, env.admin);
  const stored = async () => {
    const [row] = await env.rows<{ baseline: ActionBody['baseline'] }>(
      `SELECT baseline FROM rca_actions WHERE id = $1`,
      [action.id],
    );
    return row.baseline;
  };
  const corrected = (value: string, approvedAt: string | null | undefined) => ({
    source: 'corrected',
    value,
    correctionApprovedAt: approvedAt,
  });

  beforeAll(async () => {
    await env.start();
    approver = await managerApprover();
    const created = await env.createCase(env.example());
    const now = new Date().toISOString();
    const response = await env
      .post(`rcas/${created.id}/actions`, {
        title: 'Realign coupling',
        ownerId: env.members[1],
        verificationWindowStart: plus(now, -20 * DAY),
        verificationWindowEnd: plus(now, -5 * DAY),
        baseline: { metric: 'recurrences', windowDays: 30 },
      })
      .expect(201);
    action = response.body as ActionBody;
  });
  afterAll(() => env.stop());

  it('a first verification records the counted baseline in the verdict and the realized difference', async () => {
    await verify();
    const counted = {
      source: 'counted',
      value: '0',
      correctionApprovedAt: null,
    };
    expect(action.postAction?.realized.baselineUsed).toEqual(counted);
    expect(action.postAction?.effectiveness.baselineUsed).toEqual(counted);
  });

  it('an approved correction clears the results; the next verification uses it and records its approval time', async () => {
    await propose('2');
    await decide(true);
    expect(action.postAction).toBeNull();
    const approvedAt = action.baseline.approvedCorrection?.decidedAt;
    expect(approvedAt).toBeTruthy();
    await verify();
    // 2 over the 30 days before, scaled by calendar days (no state data here) to the 15-day window
    expect(action.postAction?.realized.expected).toBe('1');
    expect(action.postAction?.realized.baselineUsed).toEqual(
      corrected('2', approvedAt),
    );
    expect(action.postAction?.effectiveness.baselineUsed).toEqual(
      corrected('2', approvedAt),
    );
  });

  it('a newer proposal waits beside the approved 2, which stays in force with its results', async () => {
    const results = action.postAction;
    await propose('1');
    expect(action.baseline.correction).toMatchObject({
      value: '1',
      status: 'pending',
    });
    expect(action.baseline.approvedCorrection).toMatchObject({
      value: '2',
      status: 'approved',
    });
    expect(action.postAction).toEqual(results);
    expect((await stored()).approvedCorrection).toMatchObject({ value: '2' });
  });

  it('rejecting the newer proposal leaves the approved 2 in force and its results', async () => {
    const results = action.postAction;
    await decide(false);
    expect(action.baseline.correction).toMatchObject({
      value: '1',
      status: 'rejected',
    });
    expect(action.baseline.approvedCorrection).toMatchObject({
      value: '2',
      status: 'approved',
    });
    expect(action.postAction).toEqual(results);
  });

  it('approving a newer proposal replaces the approved one; the next verification records it', async () => {
    await propose('4');
    await decide(true);
    expect(action.baseline.approvedCorrection).toMatchObject({
      value: '4',
      status: 'approved',
    });
    expect(action.postAction).toBeNull();
    await verify();
    expect(action.postAction?.realized).toMatchObject({
      expected: '2',
      baselineUsed: corrected(
        '4',
        action.baseline.approvedCorrection?.decidedAt,
      ),
    });
  });
});
