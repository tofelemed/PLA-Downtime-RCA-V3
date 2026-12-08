import { PlantClock } from '../../src/domain/time/plant-clock';
import { HDPE_06 } from '../fixtures/time/hdpe-clock';
import { SlaEscalationNotifier } from '../../src/notifications/sla-escalation-notifier';
import { uncoveredPeriodCount } from '../../src/v2/reports/bad-actor-sql';
import { dataCoverage } from '../../src/v2/reports/data-coverage';
import { uncoveredGroupKeys } from '../../src/v2/reports/plan-coverage-groups';
import { ReportScope } from '../../src/v2/reports/report-scope';
import { A, B, C } from './support/actuals-world';
import { ApiError } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';
import { ensureShiftCadence } from './support/cadence-world';

interface PendingRow {
  periodId: string;
  unitId: string;
  workflow: string;
  declaredTargetMissing: boolean;
}

interface MonthBody {
  prerequisites: {
    met: boolean;
    periods: number;
    approved: number;
    pendingCount: number;
    pending: PendingRow[];
    days: number;
    certifiedDays: number;
    uncertifiedDayCount: number;
    uncertifiedDays: Array<{ unitId: string; localDate: string }>;
    uncoveredDayCount: number;
    uncoveredDays: Array<{ unitId: string; localDate: string; shifts: number }>;
  };
}

/** Esfand 1405 (20 Feb – 20 Mar 2027) holds the world's 1 Mar 2027 periods; the tenant is Asia/Tehran. */
const MONTH = '1405-12';
/** Dey 1408 (21 Dec 2029 – 19 Jan 2030) holds the test clock, 1 Jan 2030 00:00 UTC. */
const RUNNING_MONTH = '1408-10';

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
 * Owner D21 (13 Nov 2026, page 37 Ask 1 "Count declared periods") and D31 (15 Nov 2026, UI review 37.5–37.8) on real
 * Postgres. P-0 left every period of a declared accounting unit out of the month close, because no Traverse Forge plan
 * covers it. Under D31 every period whose run was calculated declared on its unit counts, its OT target stated or not:
 * a period without a target waits for approval (which needs the OT figures), is named so in the blocker list and holds
 * the close. The days left out count only days that have ended, and the reports read the same rule. Unit A1 keeps its
 * approved plan (P-0); unit A3 has no plan and runs declared, with OT figures for shift A only. Test data only.
 */
describe('month close counts every declared-run period (owners D21, D31)', () => {
  const env = new ReconciliationWorld();
  let declared = '';
  let withoutTarget: string[] = [];
  let uncovered = '';

  const month = async (key = MONTH) =>
    (await env.get(`month-closes/${key}`).expect(200)).body as MonthBody;

  beforeAll(async () => {
    await env.start();
    await env.persianMonths();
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
    // P4 4.2b (A14): the declared unit's PLA cadence row
    await ensureShiftCadence(env, unit);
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
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    await env.settle();
    // shifts B and C are calculated declared without OT figures, as HDPE-TRAIN's days without an OT target
    for (const id of withoutTarget) await env.recompute(id);
    // unit A2 has neither a plan nor a declared run: its day is the one the close and the reports leave out
    await env.materialize([env.world.unitA2]);
    uncovered = await env.periodId(env.world.unitA2, A);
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

  it('37.6: counts every declared-run period beside the planned unit’s, and names the ones without an OT target', async () => {
    const body = await month();
    // unit A1: three planned periods (P-0); unit A3: three declared-run periods, one with a target
    expect(body.prerequisites).toMatchObject({
      met: false,
      periods: 6,
      approved: 0,
      pendingCount: 6,
      days: 2,
      certifiedDays: 0,
      uncertifiedDayCount: 2,
    });
    const missing = new Map(
      body.prerequisites.pending.map((p) => [
        p.periodId,
        p.declaredTargetMissing,
      ]),
    );
    expect(missing.get(declared)).toBe(false);
    for (const id of withoutTarget) expect(missing.get(id)).toBe(true);
    expect(missing.get(env.periodA1)).toBe(false);
    expect(
      body.prerequisites.uncertifiedDays.map((d) => d.unitId).sort(),
    ).toEqual([env.world.unitA1, env.world.unitA3].sort());
  });

  it('37.6: no declared day is left out; only the unit with neither a plan nor a declared run', async () => {
    const body = await month();
    expect(body.prerequisites.uncoveredDayCount).toBe(1);
    expect(body.prerequisites.uncoveredDays).toEqual([
      expect.objectContaining({
        unitId: env.world.unitA2,
        localDate: '2027-03-01',
      }),
    ]);
    const pending = body.prerequisites.pending.map((p) => p.periodId);
    expect(pending).not.toContain(uncovered);
  });

  it('37.6: a missing OT target holds the close (422 CLOSE_PREREQUISITES names the period)', async () => {
    const refused = await env
      .post(`month-closes/${MONTH}/close-quantities`, {}, env.approver)
      .expect(422);
    const error = refused.body as ApiError & {
      details: { pending: PendingRow[] };
    };
    expect(error.code).toBe('CLOSE_PREREQUISITES');
    const named = error.details.pending
      .filter((p) => p.declaredTargetMissing)
      .map((p) => p.periodId)
      .sort();
    expect(named).toEqual([...withoutTarget].sort());
  });

  it('SLA reminders and escalations reach every declared-run period', async () => {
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
    for (const id of [declared, ...withoutTarget])
      expect(notified.has(id)).toBe(true);
  });

  it('the reconciliation status report counts the same periods (owner D22, page 39 Ask 3; D31)', async () => {
    const units = [env.world.unitA1, env.world.unitA3]
      .map((id) => `unitIds=${id}`)
      .join('&');
    const window = `from=${encodeURIComponent('2027-02-28T00:00:00Z')}&to=${encodeURIComponent('2027-03-03T00:00:00Z')}`;
    const asOf = encodeURIComponent('2027-03-10T00:00:00Z');
    const res = await env
      .get(`reports/reconciliation-status?${units}&${window}&asOf=${asOf}`)
      .expect(200);
    const status = (res.body as { data: StatusBody }).data;
    expect(status.periods).toBe(6);
    expect(status.uncoveredPeriods).toBe(0);
    expect(status.overdueCount).toBe(6);
    const listed = status.overdue.map((p) => p.periodId);
    for (const id of [declared, ...withoutTarget]) expect(listed).toContain(id);
    expect(status.workflow.reduce((n, w) => n + w.periods, 0)).toBe(6);
    expect(status.residual.reduce((n, r) => n + r.periods, 0)).toBe(6);
  });

  it('37.5: the days left out count only days that have ended', async () => {
    // A3 (no plan) gets scheduled shifts around the test clock: 30 Dec ended; 31 Dec's last shift runs past 1 Jan
    // 00:00 UTC (02:30 Tehran), so its day has not ended; 2 Jan is still to come
    const shift = (localDate: string, from: string, to: string) =>
      env.rows(
        `INSERT INTO shift_instances (tenant_id, row_version, calendar_version_id, unit_id, local_date, shift_name,
                utc_start, utc_end, utc_offset_start, utc_offset_end, local_start, local_end, is_excluded)
         SELECT tenant_id, 1, calendar_version_id, unit_id, $2::date, shift_name, $3::timestamptz,
                $4::timestamptz, utc_offset_start, utc_offset_end, local_start, local_end, false
           FROM shift_instances WHERE unit_id = $1 ORDER BY utc_start LIMIT 1`,
        [env.world.unitA3, localDate, from, to],
      );
    await shift('2029-12-30', '2029-12-30T02:30:00Z', '2029-12-30T10:30:00Z');
    await shift('2029-12-31', '2029-12-31T02:30:00Z', '2029-12-31T10:30:00Z');
    await shift('2029-12-31', '2029-12-31T18:30:00Z', '2030-01-01T02:30:00Z');
    await shift('2030-01-02', '2030-01-02T02:30:00Z', '2030-01-02T10:30:00Z');
    const body = await month(RUNNING_MONTH);
    expect(body.prerequisites.uncoveredDayCount).toBe(1);
    expect(body.prerequisites.uncoveredDays).toEqual([
      expect.objectContaining({
        unitId: env.world.unitA3,
        localDate: '2029-12-30',
        shifts: 1,
      }),
    ]);
  });

  it('37.7: data coverage, the OEE groups and bad actors read the same rule', async () => {
    // unit A2 has neither a plan nor a declared run: the only periods the reports name as uncovered
    const scope: ReportScope = {
      tenantId: env.world.tenantA,
      unitIds: [env.world.unitA1, env.world.unitA2, env.world.unitA3],
      restricted: null,
      totalUnitIds: [env.world.unitA1, env.world.unitA2, env.world.unitA3],
      totalBasis: 'all_selected' as const,
      countedFeedsCounted: [],
      upstreamUnitIds: [],
      from: new Date('2027-02-28T00:00:00Z'),
      to: new Date('2027-03-03T00:00:00Z'),
      approvedOnly: false,
      clock: new PlantClock({
        ...HDPE_06,
        timeZone: 'UTC',
        calendarSystem: 'gregorian',
      }),
    };
    const manager = env.harness.dataSource.manager;
    const [{ periods }] = await env.rows<{ periods: number }>(
      `SELECT count(*)::int AS periods FROM production_periods WHERE unit_id = $1`,
      [env.world.unitA2],
    );
    expect(periods).toBeGreaterThan(0);
    expect((await dataCoverage(manager, scope)).periodsWithoutPlan).toBe(
      periods,
    );
    expect(await uncoveredPeriodCount(manager, scope)).toBe(periods);
    const groups = await uncoveredGroupKeys(manager, scope, 'p."unit_id"');
    expect([...groups]).toEqual([env.world.unitA2]);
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
