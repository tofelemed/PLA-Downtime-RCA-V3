import { randomUUID } from 'crypto';
import { addDays } from '../../src/domain/calendar/wall-clock';
import { AccountingWorld } from './support/accounting-world';
import {
  approvePeriodOn,
  declaredPlant,
  tenantUser,
  unitVersion,
} from './support/cadence-world';
import { signToken } from './support/test-app';

interface RowBody {
  fromDate: string;
  grain: string;
  state: string;
  preview: unknown;
}
interface RequestBody {
  requestId: string;
  state: string;
  rows: RowBody[];
  preview: { currentPeriods: number; openRevisions: number };
}
interface InboxItem {
  kind: string;
  commandId: string;
  authorId: string | null;
  title: string;
  summary: string;
  resource: string | null;
}

/** P4 4.2a: two-person PLA cadence requests on the March 2027 accounting world (tenant A declared). Test data only. */
describe('unit period grains (P4 4.2a)', () => {
  const env = new AccountingWorld();
  let approver = '';
  let firstDate = '';

  const periodsOf = (unitId: string) =>
    env.rows<{ id: string; local_date: string }>(
      `SELECT id, to_char(local_date, 'YYYY-MM-DD') AS local_date FROM current_production_periods
        WHERE unit_id = $1 ORDER BY utc_start`,
      [unitId],
    );
  const request = (body: Record<string, unknown>, token = env.admin) =>
    env.post('unit-period-grains', { reason: 'x', ...body }, token);

  beforeAll(async () => {
    await env.start();
    await declaredPlant(env);
    approver = await tenantUser(env, 'manager_approver');
    for (const unit of [env.world.unitA1, env.world.unitA3])
      await env.approvedPlan(unit);
    await env.materialize([env.world.unitA1, env.world.unitA3]);
    firstDate = (await periodsOf(env.world.unitA1))[0].local_date;
  });
  afterAll(() => env.stop());

  it('a writer requests a day, the author cannot approve, the approver can; a second request meanwhile is 409', async () => {
    const res = await request({
      unitId: env.world.unitA1,
      fromDate: '2027-03-04',
      grain: 'day',
      untilDate: '2027-03-05',
      reason: 'Weigher WIT-1001 faulty',
    }).expect(201);
    const body = res.body as RequestBody;
    expect(body.rows.map((r) => [r.fromDate, r.grain, r.state])).toEqual([
      ['2027-03-04', 'day', 'proposed'],
      ['2027-03-05', 'shift', 'proposed'],
    ]);
    await request({
      unitId: env.world.unitA1,
      fromDate: '2027-03-08',
      grain: 'day',
    }).expect(409);
    await env
      .post(`unit-period-grains/requests/${body.requestId}/approve`, {})
      .expect(403);
    const approved = await env
      .post(
        `unit-period-grains/requests/${body.requestId}/approve`,
        {},
        approver,
      )
      .expect(200);
    expect((approved.body as RequestBody).state).toBe('approved');
  });

  it('a day on a date with an approved revision is 422 CADENCE_DAY_APPROVED naming the date', async () => {
    await approvePeriodOn(env, env.world.unitA1, firstDate);
    const res = await request({
      unitId: env.world.unitA1,
      fromDate: firstDate,
      grain: 'day',
      untilDate: addDays(firstDate, 1),
    }).expect(422);
    expect(res.body).toMatchObject({
      code: 'CADENCE_DAY_APPROVED',
      details: { dates: [firstDate] },
    });
  });

  it('a day row on a computed unit is 422 DAY_CADENCE_NEEDS_DECLARED (decision 18)', async () => {
    await unitVersion(env, env.world.unitA2, { lossBasis: 'computed' });
    const res = await request({
      unitId: env.world.unitA2,
      fromDate: '2027-03-20',
      grain: 'day',
    }).expect(422);
    expect((res.body as { code: string }).code).toBe(
      'DAY_CADENCE_NEEDS_DECLARED',
    );
  });

  it('a computed version that starts inside the requested range is caught too (A13)', async () => {
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2, $4, 1, $3::jsonb, '2027-03-25T02:30:00Z', now())`,
      [
        env.world.tenantA,
        env.world.unitA3,
        JSON.stringify({
          grain: 'shift',
          lossBasis: 'computed',
          targetSource: 'plan',
        }),
        env.world.unitA3,
      ],
    );
    const res = await request({
      unitId: env.world.unitA3,
      fromDate: '2027-03-20',
      grain: 'day',
      untilDate: '2027-03-28',
    }).expect(422);
    expect((res.body as { code: string }).code).toBe(
      'DAY_CADENCE_NEEDS_DECLARED',
    );
  });

  it('the request shows its rebuild preview; a range longer than PERIOD_MATERIALIZE_MAX_DAYS is 422 WINDOW_TOO_LARGE (R8, A22)', async () => {
    const date = (await periodsOf(env.world.unitA3))[0].local_date;
    const res = await request({
      unitId: env.world.unitA3,
      fromDate: date,
      grain: 'day',
      untilDate: addDays(date, 1),
    }).expect(201);
    const body = res.body as RequestBody;
    expect(body.preview).toEqual({
      fromDate: date,
      toDate: addDays(date, 1),
      currentPeriods: 3,
      openRevisions: 0,
    });
    const list = await env
      .get(`unit-period-grains?unitId=${env.world.unitA3}&state=proposed`)
      .expect(200);
    const rows = (list.body as { items: RowBody[] }).items;
    expect(rows.map((row) => row.preview)).toEqual([null, body.preview]);
    await env
      .post(
        `unit-period-grains/requests/${body.requestId}/reject`,
        { reason: 'not needed' },
        approver,
      )
      .expect(200);
    const tooLong = await request({
      unitId: env.world.unitA3,
      fromDate: '2027-03-01',
      grain: 'day',
      untilDate: '2027-06-15',
    }).expect(422);
    expect((tooLong.body as { code: string }).code).toBe('WINDOW_TOO_LARGE');
  });

  it('two approved rows for one unit and date violate UQ_unit_period_grains_approved; a rejection keeps nothing in force', async () => {
    const insert = () =>
      env.rows(
        `INSERT INTO unit_period_grains (tenant_id, row_version, unit_id, from_date, grain, reason, request_id, state)
         VALUES ($1, 1, $2, '2027-04-10', 'shift', 'test', $3, 'approved')`,
        [env.world.tenantA, env.world.unitA2, randomUUID()],
      );
    await insert();
    await expect(insert()).rejects.toThrow(/UQ_unit_period_grains_approved/);
    const states = await env.rows<{ state: string }>(
      `SELECT state FROM unit_period_grains WHERE unit_id = $1 AND state = 'rejected'`,
      [env.world.unitA3],
    );
    expect(states.length).toBeGreaterThan(0);
    const inForce = await env.rows(
      `SELECT 1 FROM unit_period_grains WHERE unit_id = $1 AND state = 'approved'`,
      [env.world.unitA3],
    );
    expect(inForce).toEqual([]);
  });

  it('the approval inbox lists a two-row request once, by its request id, and approves it from there (A10)', async () => {
    const res = await request({
      unitId: env.world.unitA1,
      fromDate: '2027-03-10',
      grain: 'day',
      untilDate: '2027-03-11',
    }).expect(201);
    const requestId = (res.body as RequestBody).requestId;
    const inbox = await env
      .get('approval-inbox?kind=unit-cadence', approver)
      .expect(200);
    const items = (inbox.body as { items: InboxItem[] }).items.filter(
      (item) => item.commandId === requestId,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'unit-cadence',
      title: 'PLA cadence · day from 2027-03-10',
      resource: 'unit-period-grains/requests',
    });
    expect(items[0].summary).toContain('rebuilds');
    await env
      .post(`${items[0].resource}/${items[0].commandId}/approve`, {}, approver)
      .expect(200);
  });

  it('a SuperAdmin requests and approves its own request without a second person (CLAUDE.md)', async () => {
    const superAdmin = signToken(env.app, {
      userId: randomUUID(),
      tenantId: env.world.tenantA,
      role: 'SuperAdmin',
    });
    const res = await request(
      {
        unitId: env.world.unitA1,
        fromDate: '2027-03-15',
        grain: 'day',
        untilDate: '2027-03-16',
      },
      superAdmin,
    ).expect(201);
    const approved = await env
      .post(
        `unit-period-grains/requests/${(res.body as RequestBody).requestId}/approve`,
        {},
        superAdmin,
      )
      .expect(200);
    expect((approved.body as RequestBody).state).toBe('approved');
  });
});
