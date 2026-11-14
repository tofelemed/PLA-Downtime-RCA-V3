import { SlaEscalationNotifier } from '../../src/notifications/sla-escalation-notifier';
import { A, B, C } from './support/actuals-world';
import { ApiError } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';

interface MonthBody {
  prerequisites: {
    met: boolean;
    periods: number;
    approved: number;
    pendingCount: number;
    pending: Array<{ periodId: string; unitId: string; workflow: string }>;
    days: number;
    certifiedDays: number;
    uncertifiedDays: Array<{ unitId: string; localDate: string }>;
    uncoveredDayCount: number;
    uncoveredDays: Array<{ unitId: string; localDate: string; shifts: number }>;
  };
}

/** Esfand 1405 (20 Feb – 20 Mar 2027) holds the world's 1 Mar 2027 periods; the tenant is Asia/Tehran. */
const MONTH = '1405-12';

const DECLARED_POLICY = {
  grain: 'shift',
  dayStart: '06:00',
  lossBasis: 'declared',
  targetSource: 'declared',
  accountingUnitId: null,
  stopsCrossCheck: true,
  identityTolerance: 0,
};

/**
 * Owner D21 (13 Nov 2026, page 37 Ask 1 "Count declared periods") on real Postgres: P-0 left every period of a
 * declared accounting unit out of the month close, because no Traverse Forge plan covers it. Now a period whose run
 * was calculated declared on its unit with a target (OT planned) is covered: it counts in the month's prerequisites,
 * holds the close until approved, and reaches the SLA reminders and escalations (My work reads the same rule). A declared run without a target (no OT figures) stays a day
 * without an approved plan. Unit A1 keeps its approved plan (P-0); unit A3 has no plan and runs declared. Test data only.
 */
describe('month close counts a declared unit’s periods by their declared target (owner D21)', () => {
  const env = new ReconciliationWorld();
  let declared = '';
  let withoutTarget: string[] = [];

  const month = async () =>
    (await env.get(`month-closes/${MONTH}`).expect(200)).body as MonthBody;

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA3;
    await env.rows(
      `UPDATE reason_codes SET default_oee_component = 'availability' WHERE id = $1`,
      [env.world.reasonR1],
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, unit, JSON.stringify(DECLARED_POLICY)],
    );
    await env.materialize([unit]);
    declared = await env.periodId(unit, A);
    withoutTarget = [await env.periodId(unit, B), await env.periodId(unit, C)];
    await env.outputEvent(unit, A, B, '300');
    await env
      .post('production-events', {
        unitId: unit,
        startTime: A,
        endTime: B,
        physicalType: 'production_loss',
        reasonCodeId: env.world.reasonR1,
        declaredFigures: {
          planned: 120,
          actual: 112.5,
          shortfall: 7.5,
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    await env.settle();
    // fixture: the plant calendar schedules only 1 Mar 2027 (the other days would be days without a plan)
    await env.rows(
      `DELETE FROM shift_instances si WHERE si.tenant_id = $1 AND NOT EXISTS (
         SELECT 1 FROM production_periods p WHERE p.unit_id = si.unit_id
            AND tstzrange(p.utc_start, p.utc_end, '[)') && tstzrange(si.utc_start, si.utc_end, '[)'))`,
      [env.world.tenantA],
    );
  });
  afterAll(() => env.stop());

  it('the declared run has a target only where OT stated one', async () => {
    const rows = await env.rows<{ period_id: string; target: string | null }>(
      `SELECT r.period_id, t.target_qty::text AS target
         FROM accounting_revisions r
         JOIN period_ledger_totals t ON t.run_id = r.current_run_id AND t.ledger = 'plan'
        WHERE r.period_id = ANY($1::uuid[])`,
      [[declared, ...withoutTarget]],
    );
    const byPeriod = new Map(rows.map((row) => [row.period_id, row.target]));
    expect(Number(byPeriod.get(declared))).toBe(120);
    for (const id of withoutTarget) expect(byPeriod.get(id) ?? null).toBeNull();
  });

  it('counts the period with a declared target beside the planned unit’s periods', async () => {
    const body = await month();
    // unit A1: three planned periods (P-0); unit A3: the one period with a declared target
    expect(body.prerequisites).toMatchObject({
      met: false,
      periods: 4,
      approved: 0,
      pendingCount: 4,
      days: 2,
      certifiedDays: 0,
    });
    const pending = body.prerequisites.pending.map((p) => p.periodId);
    expect(pending).toContain(declared);
    for (const id of withoutTarget) expect(pending).not.toContain(id);
    expect(
      body.prerequisites.uncertifiedDays.map((d) => d.unitId).sort(),
    ).toEqual([env.world.unitA1, env.world.unitA3].sort());
  });

  it('a declared run without a target stays a day without an approved plan', async () => {
    const body = await month();
    expect(body.prerequisites.uncoveredDayCount).toBe(1);
    expect(body.prerequisites.uncoveredDays).toEqual([
      expect.objectContaining({
        unitId: env.world.unitA3,
        localDate: '2027-03-01',
        shifts: 2,
      }),
    ]);
  });

  it('the declared period holds the close until it is approved (422 CLOSE_PREREQUISITES)', async () => {
    const refused = await env
      .post(`month-closes/${MONTH}/close-quantities`, {}, env.approver)
      .expect(422);
    expect((refused.body as ApiError).code).toBe('CLOSE_PREREQUISITES');
  });

  it('SLA reminders and escalations reach the declared period; the periods without a target stay out', async () => {
    // a production accountant of the plant receives the reminders (the default preparer role) and the 48 h escalation
    await env.scopedUser('production_accountant');
    // My work and the SLA run read the same window; ten days after the periods ended every stage is past due
    await env.app
      .get(SlaEscalationNotifier)
      .notify(env.world.tenantA, new Date('2027-03-10T00:00:00Z'));
    const rows = await env.rows<{ entity_id: string; kind: string }>(
      `SELECT DISTINCT entity_id::text AS entity_id, kind FROM user_notifications WHERE tenant_id = $1`,
      [env.world.tenantA],
    );
    const notified = new Set(rows.map((row) => row.entity_id));
    expect(notified.has(declared)).toBe(true);
    for (const id of withoutTarget) expect(notified.has(id)).toBe(false);
  });

  it('the reconciliation status report counts the same periods and names the others once (owner D22, page 39 Ask 3)', async () => {
    const units = [env.world.unitA1, env.world.unitA3]
      .map((id) => `unitIds=${id}`)
      .join('&');
    const window = `from=${encodeURIComponent('2027-02-28T00:00:00Z')}&to=${encodeURIComponent('2027-03-03T00:00:00Z')}`;
    const asOf = encodeURIComponent('2027-03-10T00:00:00Z');
    const res = await env
      .get(`reports/reconciliation-status?${units}&${window}&asOf=${asOf}`)
      .expect(200);
    const status = (res.body as { data: StatusBody }).data;
    // unit A1: three planned periods (P-0); unit A3: one period with a declared target, two without (not counted)
    expect(status.periods).toBe(4);
    expect(status.uncoveredPeriods).toBe(2);
    expect(status.overdueCount).toBe(4);
    const listed = status.overdue.map((p) => p.periodId);
    expect(listed).toContain(declared);
    for (const id of withoutTarget) expect(listed).not.toContain(id);
    const counted = status.workflow.reduce((n, w) => n + w.periods, 0);
    expect(counted).toBe(4);
    expect(status.residual.reduce((n, r) => n + r.periods, 0)).toBe(4);
  });
});

interface StatusBody {
  periods: number;
  uncoveredPeriods: number;
  overdueCount: number;
  overdue: Array<{ periodId: string }>;
  workflow: Array<{ state: string; periods: number }>;
  residual: Array<{ state: string; periods: number }>;
}
