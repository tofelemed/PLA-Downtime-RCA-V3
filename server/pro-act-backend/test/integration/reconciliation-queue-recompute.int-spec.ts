import { randomUUID } from 'crypto';
import { ReconciliationWorld } from './support/reconciliation-world';

const DAY_MS = 86_400_000;

interface QueueBody {
  items: Array<{ periodId: string; task: string; workflowState: string }>;
  nextCursor: string | null;
}

/** The user id (`sub`) a test token carries. */
function userIdOf(token: string): string {
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString('utf8'),
  ) as { sub: string };
  return payload.sub;
}

/**
 * Owner decision 13 Dec 2026 (P02 D11 follow-up) on real Postgres: a submitted revision whose inputs changed (stale)
 * reaches the period writers who can recompute it — the submitter included — as `recompute`; a reviewer who did not
 * submit it still has it as `review`; an operator has nothing. Two stale periods of unit A3 that ended in the last
 * two days (no escalation yet): one submitted by a production engineer, one by a manager approver.
 */
describe('my queue: a stale submission returns to its writers as recompute', () => {
  const env = new ReconciliationWorld();
  const today = new Date(Math.floor(Date.now() / DAY_MS) * DAY_MS);
  const day = (offset: number) => new Date(today.getTime() + offset * DAY_MS);
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};

  /** A planned 24 h period of unit A3 `offset` days from today with a stale in-review revision by `submitter`. */
  const stalePeriod = async (offset: number, submitter: string) => {
    const id = randomUUID();
    await env.rows(
      `INSERT INTO production_periods (id, tenant_id, row_version, unit_id, utc_start, utc_end, local_date, selected_plan_version_id)
       VALUES ($1, $2, 1, $3, $4, $5, $6::date,
               (SELECT v.id FROM plan_versions v WHERE v.tenant_id = $2 AND v.approval_state = 'approved'
                 ORDER BY v.created_at LIMIT 1))`,
      [
        id,
        env.world.tenantA,
        env.world.unitA3,
        day(offset),
        day(offset + 1),
        day(offset).toISOString().slice(0, 10),
      ],
    );
    await env.rows(
      `INSERT INTO accounting_revisions (id, tenant_id, row_version, period_id, revision, lifecycle, is_stale, submitted_by)
       VALUES ($1, $2, 1, $3, 1, 'in_review', true, $4)`,
      [randomUUID(), env.world.tenantA, id, userIdOf(submitter)],
    );
    return id;
  };

  const tasksOf = async (token: string): Promise<Map<string, string>> => {
    const body = (
      await env.get('reconciliation-queue?limit=200', token).expect(200)
    ).body as QueueBody;
    expect(body.nextCursor).toBeNull();
    return new Map(body.items.map((item) => [item.periodId, item.task]));
  };

  beforeAll(async () => {
    await env.start();
    tokens.submitter = await env.scopedUser('production_engineer');
    tokens.engineer = await env.scopedUser('production_engineer');
    tokens.accountant = await env.scopedUser('production_accountant');
    tokens.manager = await env.scopedUser('manager_approver');
    tokens.operator = await env.scopedUser('operator');
    ids.byEngineer = await stalePeriod(-1, tokens.submitter);
    ids.byManager = await stalePeriod(-2, tokens.manager);
  });
  afterAll(() => env.stop());

  it('the submitter and any other period writer receive it as recompute', async () => {
    for (const who of ['submitter', 'engineer']) {
      const tasks = await tasksOf(tokens[who]);
      expect([
        who,
        tasks.get(ids.byEngineer),
        tasks.get(ids.byManager),
      ]).toEqual([who, 'recompute', 'recompute']);
    }
  });

  it('a reviewer reviews what someone else submitted and recomputes their own (never approves it)', async () => {
    const accountant = await tasksOf(tokens.accountant);
    expect([
      accountant.get(ids.byEngineer),
      accountant.get(ids.byManager),
    ]).toEqual(['review', 'review']);
    const manager = await tasksOf(tokens.manager);
    expect([manager.get(ids.byEngineer), manager.get(ids.byManager)]).toEqual([
      'review',
      'recompute',
    ]);
  });

  it('an operator receives no period', async () => {
    expect((await tasksOf(tokens.operator)).size).toBe(0);
  });
});
