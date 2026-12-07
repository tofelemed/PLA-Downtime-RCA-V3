import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AccountingPoliciesService } from '../../src/periods/accounting-policies.service';
import { RECONCILIATION_TOLERANCE_DEFAULT } from '../../src/periods/engine-policy-bodies';
import {
  HDPE_COVERAGE_GATE,
  HDPE_MONTH_CLOSE,
  HDPE_SLA,
} from '../fixtures/policies/hdpe-plant-rules';
import { plus } from './support/accounting-world';
import { A, HOUR } from './support/actuals-world';
import { ApiError } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';
import { signToken } from './support/test-app';

interface VersionBody {
  id: string;
  kind: string;
  state: string;
  signedOff: boolean;
  selfDecided: boolean;
  effectiveTo: string | null;
  approvedBy: string | null;
  approvedByService: string | null;
}

interface Person {
  id: string;
  token: string;
}

const DAY = 24 * HOUR;
/** The world's production day (1 Mar 2027) on unit A1: three 8 h shifts, one uncoded stop in shift A. */
const WORLD_DAY = '2027-03-01';

/**
 * C01 / D-P6-1 on real Postgres: month close, reconciliation deadlines and the coverage gate get a maker-checker
 * write path through the generic plant-rule module. A draft changes nothing until a second person approves it
 * (`/v2/policy-versions/{id}/approve`); a stale or rejected draft never resolves; a pending tolerance draft never
 * gates a day (F01); a version a migration approved names its service (N2). World: tenant A (Persian month
 * calendar, Asia/Tehran, weekend Thu + Fri); sara (production_accountant), reza and reza2 (manager_approver) and
 * omid (operator), each on the whole plant. Units: A3 stands for Extruder1, A2 for Poly1. Test data only.
 */
describe('plant rules: maker-checker write path (C01, D-P6-1)', () => {
  const env = new ReconciliationWorld();
  let sara: Person;
  let reza: Person;
  let reza2: Person;
  let omid = '';
  let reason = '';

  const person = async (role: string): Promise<Person> => {
    const id = randomUUID();
    await env.rows(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, $2, $3, 'x', 'Operator', $4)`,
      [id, role, `${id}@test.local`, env.world.tenantA],
    );
    await env.rows(
      `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version)
       VALUES ($1, $2, 'tenant', $1, $3, 1)`,
      [env.world.tenantA, id, role],
    );
    const token = signToken(env.app, {
      userId: id,
      tenantId: env.world.tenantA,
      role: 'Operator',
    });
    return { id, token };
  };

  const policies = () => env.app.get(AccountingPoliciesService);
  const manager = () => env.app.get(DataSource).manager;

  const draft = async (
    route: string,
    body: object,
    by: Person,
  ): Promise<VersionBody> =>
    (await env.post(route, body, by.token).expect(201)).body as VersionBody;

  const approveDraft = async (
    route: string,
    body: object,
    people: { by: Person; approver: Person },
  ): Promise<VersionBody> => {
    const proposed = await draft(route, body, people.by);
    await env
      .post(`policy-versions/${proposed.id}/approve`, {}, people.approver.token)
      .expect(200);
    return proposed;
  };

  const auditActions = async (id: string): Promise<string[]> =>
    (
      await env.rows<{ action: string }>(
        `SELECT action FROM audit_log WHERE entity_type = 'accounting_policy' AND entity_id = $1 ORDER BY at`,
        [id],
      )
    ).map((row) => row.action);

  const deadlines = async () =>
    (
      (await env.get('month-closes/1405-08', reza.token).expect(200)).body as {
        deadlines: { quantitiesDue: string; financeDue: string };
      }
    ).deadlines;

  /** A raw pending tolerance version of the unit (approved_at NULL), prepared from the version in force, by sara. */
  const insertPendingTolerance = async (
    unitId: string,
    extra: object,
  ): Promise<{ id: string }> => {
    const tenantId = env.world.tenantA;
    const base = await policies().findInForce(
      manager(),
      { tenantId, unitId },
      'reconciliation_tolerance',
      new Date(),
    );
    const [row] = await env.rows<{ id: string }>(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, based_on_id, created_by)
       SELECT $1, 1, 'reconciliation_tolerance', $2::uuid, $2::text, coalesce(max(version), 0) + 1, $3::jsonb,
              now(), $4::uuid, $5::uuid
         FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = 'reconciliation_tolerance' AND scope_key = $2::text
       RETURNING id`,
      [
        tenantId,
        unitId,
        JSON.stringify({ ...RECONCILIATION_TOLERANCE_DEFAULT, ...extra }),
        base?.id ?? null,
        sara.id,
      ],
    );
    return row;
  };

  /** A tenant-wide version above every other one, approved by a migration: approved_by NULL plus its history entry. */
  const insertMigrationApproved = async (
    kind: 'coverage_gate',
  ): Promise<{ id: string }> => {
    const tenantId = env.world.tenantA;
    const [row] = await env.rows<{ id: string; version: number }>(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at, notes)
       SELECT $1, 1, $2::accounting_policy_kind, NULL, 'tenant', coalesce(max(version), 0) + 1, $3::jsonb,
              now() - interval '1 minute', now(), 'Backfilled by migration'
         FROM accounting_policies WHERE tenant_id = $1 AND policy_kind = $2::accounting_policy_kind AND scope_key = 'tenant'
       RETURNING id, version`,
      [
        tenantId,
        kind,
        JSON.stringify({ ...HDPE_COVERAGE_GATE, requiredCoverageRatio: 1 }),
      ],
    );
    await env.rows(
      `INSERT INTO audit_log (tenant_id, actor_id, service, action, entity_type, entity_id, revision, reason, detail)
       VALUES ($1, NULL, 'migration', $2, 'accounting_policy', $3, $4, 'Backfilled by migration', '{"migration":"Test"}')`,
      [tenantId, `policy.${kind}.approved`, row.id, row.version],
    );
    return row;
  };

  /** A period of the unit with a validated calculation run (a calculated period), starting at `start`. */
  const calculatedPeriod = async (unitId: string, start: Date) => {
    const [period] = await env.rows<{ id: string }>(
      `INSERT INTO production_periods (tenant_id, row_version, unit_id, utc_start, utc_end, local_date)
       VALUES ($1, 1, $2, $3::timestamptz, $4::timestamptz, ($3::timestamptz)::date) RETURNING id`,
      [env.world.tenantA, unitId, start, new Date(start.getTime() + 8 * HOUR)],
    );
    const [revision] = await env.rows<{ id: string }>(
      `INSERT INTO accounting_revisions (tenant_id, row_version, period_id, revision, lifecycle)
       VALUES ($1, 1, $2, 1, 'draft') RETURNING id`,
      [env.world.tenantA, period.id],
    );
    await env.rows(
      `INSERT INTO calculation_runs (tenant_id, row_version, period_id, revision_id, trigger, engine_version,
              policy_versions, input_fingerprint, input_hash, status, started_at)
       VALUES ($1, 1, $2, $3, 'test', 'test', '[]', '{}', 'test', 'validated', now())`,
      [env.world.tenantA, period.id, revision.id],
    );
  };

  beforeAll(async () => {
    await env.start();
    // since Task 1.6 the plant owns the month calendar: tenant A closes Persian months (Saturday weeks, Thu–Fri weekend)
    await env.rows(
      `UPDATE tenants SET calendar_system = 'persian', week_start = 'saturday', weekend_days = '{4,5}' WHERE id = $1`,
      [env.world.tenantA],
    );
    reason = await env.reasonCode('FEED');
    await env.lossEvent(env.world.unitA1, plus(A, HOUR), 0.25);
    await env.settle();
    sara = await person('production_accountant');
    reza = await person('manager_approver');
    reza2 = await person('manager_approver');
    omid = env.user('Operator');
  });
  afterAll(() => env.stop());

  it('a month-close draft changes nothing until a second person approves it; then the Aban 1405 deadlines move', async () => {
    expect((await deadlines()).quantitiesDue).toBe('2026-11-24');
    const proposed = await draft(
      'month-close-policies',
      { ...HDPE_MONTH_CLOSE, notes: 'Quantities close on the 4th working day' },
      sara,
    );
    expect(proposed).toMatchObject({
      kind: 'month_close',
      state: 'proposed',
      signedOff: false,
    });
    expect((await deadlines()).quantitiesDue).toBe('2026-11-24');
    const own = await env
      .post(`policy-versions/${proposed.id}/approve`, {}, sara.token)
      .expect(403); // sara is no SuperAdmin
    expect((own.body as ApiError).code).toBe('SEPARATION_OF_DUTIES');
    const approved = await env
      .post(`policy-versions/${proposed.id}/approve`, {}, reza.token)
      .expect(200);
    expect(approved.body).toMatchObject({
      state: 'approved',
      signedOff: true,
      selfDecided: false,
      effectiveTo: null,
    });
    expect(await deadlines()).toMatchObject({
      quantitiesDue: '2026-11-25',
      financeDue: '2026-11-28',
    });
    expect(await auditActions(proposed.id)).toEqual([
      'policy.month_close.approved',
    ]);
  });

  it('an approved SLA moves submission due 4 h earlier for a production day', async () => {
    const due = async () =>
      (
        (
          await env
            .get(`production-periods/${env.periodA1}/sla`, sara.token)
            .expect(200)
        ).body as { sla: { submitDueAt: string } }
      ).sla.submitDueAt;
    const before = await due();
    await approveDraft('reconciliation-sla-policies', HDPE_SLA, {
      by: sara,
      approver: reza,
    });
    const after = await due();
    expect(Date.parse(after) - Date.parse(before)).toBe(-4 * HOUR); // 12 h → 8 h after the day ends
  });

  it('a unit coverage-gate version applies to Extruder1 only; the engine reads it once approved', async () => {
    const extruder1 = env.world.unitA3;
    const poly1 = env.world.unitA2;
    const tenantId = env.world.tenantA;
    const proposed = await draft(
      'coverage-gate-policies',
      { ...HDPE_COVERAGE_GATE, unitId: extruder1 },
      sara,
    );
    const ratio = async (unitId: string) =>
      (await policies().resolve(manager(), { tenantId, unitId }, new Date()))
        .coverageGate.requiredCoverageRatio;
    expect(await ratio(extruder1)).toBe(1);
    await env
      .post(`policy-versions/${proposed.id}/approve`, {}, reza.token)
      .expect(200);
    expect(await ratio(extruder1)).toBe(0.98);
    expect(await ratio(poly1)).toBe(1);
  });

  it('two drafts of one scope: the second is stale once the first is approved; a rejected draft never resolves (review focus 2)', async () => {
    const a = await draft('month-close-policies', HDPE_MONTH_CLOSE, sara);
    const b = await draft(
      'month-close-policies',
      { ...HDPE_MONTH_CLOSE, quantitiesCloseWorkingDay: 2 },
      sara,
    );
    await env
      .post(`policy-versions/${a.id}/approve`, {}, reza.token)
      .expect(200);
    const stale = await env
      .post(`policy-versions/${b.id}/approve`, {}, reza.token)
      .expect(409);
    expect((stale.body as ApiError).code).toBe('STALE_DRAFT');
    const c = await draft(
      'month-close-policies',
      { ...HDPE_MONTH_CLOSE, quantitiesCloseWorkingDay: 3 }, // valid: finance (5) still signs off after
      sara,
    );
    await env
      .post(
        `policy-versions/${c.id}/reject`,
        { reason: 'Finance needs day 5' },
        reza.token,
      )
      .expect(200);
    const current = await env
      .get('policy-versions/current?kind=month_close', reza.token)
      .expect(200);
    expect(current.body).toMatchObject({ inForce: { id: a.id }, drafts: [] });
    const twice = await env
      .post(`policy-versions/${c.id}/approve`, {}, reza2.token)
      .expect(409);
    expect((twice.body as ApiError).code).toBe('INVALID_TRANSITION');
  });

  it('a backdated draft over a calculated period is refused at approval (review focus 2)', async () => {
    const poly1 = env.world.unitA2;
    await calculatedPeriod(poly1, new Date(Date.now() - 5 * DAY));
    const proposed = await draft(
      'coverage-gate-policies',
      {
        ...HDPE_COVERAGE_GATE,
        unitId: poly1,
        effectiveFrom: new Date(Date.now() - 10 * DAY).toISOString(),
        backdateReason: 'Commissioning',
      },
      sara,
    );
    const refused = await env
      .post(`policy-versions/${proposed.id}/approve`, {}, reza.token)
      .expect(409);
    expect((refused.body as ApiError).code).toBe(
      'BACKDATE_OVERLAPS_CALCULATION',
    );
  });

  it('an operator cannot draft; month close refuses a unit scope', async () => {
    await env.post('month-close-policies', HDPE_MONTH_CLOSE, omid).expect(403);
    await env
      .post(
        'month-close-policies',
        { ...HDPE_MONTH_CLOSE, unitId: env.world.unitA3 },
        sara.token,
      )
      .expect(422); // unitId is not a field of the month-close DTO: 422 VALIDATION_FAILED on /api/v2
    const invalid = await env
      .post(
        'month-close-policies',
        { ...HDPE_MONTH_CLOSE, financeSignOffWorkingDay: 3 },
        sara.token,
      )
      .expect(422);
    expect((invalid.body as ApiError).code).toBe('INVALID_POLICY');
  });

  it('the approval inbox lists the draft for reza; once decided its record and change set still answer (F12)', async () => {
    const proposed = await draft(
      'month-close-policies',
      HDPE_MONTH_CLOSE,
      sara,
    );
    const inbox = await env
      .get('approval-inbox?kind=month-close-policy', reza.token)
      .expect(200);
    expect(
      JSON.stringify((inbox.body as { items: unknown[] }).items),
    ).toContain(proposed.id);
    await env
      .post(`policy-versions/${proposed.id}/approve`, {}, reza.token)
      .expect(200);
    await env
      .get(`approval-inbox/month-close-policy/${proposed.id}`, reza.token)
      .expect(200);
    await env
      .get(
        `approval-inbox/month-close-policy/${proposed.id}/changes`,
        reza.token,
      )
      .expect(200);
  });

  it('a version a migration approved reads approvedByService "migration"; a person\'s approval reads null (N2)', async () => {
    const row = await insertMigrationApproved('coverage_gate');
    const current = await env
      .get('policy-versions/current?kind=coverage_gate', reza.token)
      .expect(200);
    expect((current.body as { inForce: VersionBody }).inForce).toMatchObject({
      id: row.id,
      approvedBy: null,
      approvedByService: 'migration',
      signedOff: false,
    });
    const approved = await approveDraft(
      'coverage-gate-policies',
      HDPE_COVERAGE_GATE,
      {
        by: sara,
        approver: reza,
      },
    );
    const read = await env
      .get(`policy-versions/${approved.id}`, reza.token)
      .expect(200);
    expect(read.body).toMatchObject({
      approvedBy: reza.id,
      approvedByService: null,
      signedOff: true,
    });
  });

  it('a pending tolerance draft with a blocking day gate does not gate the day until it is approved (F01)', async () => {
    const unitId = env.world.unitA1;
    const path = `production-days/${unitId}/${WORLD_DAY}`;
    const gateMode = async () =>
      (
        (await env.get(path, sara.token).expect(200)).body as {
          codingGate: { mode: string };
        }
      ).codingGate.mode;
    for (const periodId of [env.periodA1, env.periodB1, env.periodC1]) {
      const view = await env.view(periodId);
      await env
        .saveLines(
          view,
          env.rejectAllPlus(view, view.slices[0].gap as string, reason),
          env.admin,
          periodId,
        )
        .expect(200);
      await env
        .submit(await env.view(periodId), env.admin, periodId)
        .expect(200);
      await env
        .approve(await env.view(periodId), env.approver, periodId)
        .expect(200);
    }
    const pending = await insertPendingTolerance(unitId, {
      dayGate: { mode: 'block', codedRatioTarget: 0.99 },
    });
    expect(await gateMode()).toBe('warn');
    await env
      .post(`policy-versions/${pending.id}/approve`, {}, reza.token)
      .expect(200);
    expect(await gateMode()).toBe('block');
    const refused = await env
      .post(`${path}/certify`, {}, reza.token)
      .expect(422);
    expect((refused.body as ApiError).code).toBe('CODING_INCOMPLETE');
  });
});
