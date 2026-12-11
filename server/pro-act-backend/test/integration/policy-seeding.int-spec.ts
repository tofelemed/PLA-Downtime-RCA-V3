import { randomUUID } from 'crypto';
import { SlaEscalationNotifier } from '../../src/notifications/sla-escalation-notifier';
import { HDPE_SHIFTS_06 } from '../fixtures/time/hdpe-clock';
import { ActualsWorld } from './support/actuals-world';
import { seedUser, tokenIn } from './support/admin-world';

interface CheckBody {
  id: string;
  status: string;
  detail: string;
}

const HDPE2_DAY = '2026-11-03';
/** The Day shift of 3 Nov (Asia/Tehran, 06:00 day start): the plant's one period. */
const DAY_SHIFT = { from: '2026-11-03T02:30:00Z', to: '2026-11-03T14:30:00Z' };

/**
 * Task 6.3a on real Postgres (review focus 1, C03 C04 C05, owner N4): a plant created through `POST /v2/tenants` gets
 * one draft of every plant rule under its creator, effective from its creation, none approved. Before a sign-off every
 * route that reads a rule answers 422 POLICY_NOT_APPROVED naming the kind and inserts nothing (no first-use seed, no
 * code default); readiness names what is not configured; the SLA sweep skips the plant. The creator (admin, a
 * SuperAdmin) may approve its own draft (N3 revised); once the seeded drafts are approved the same routes answer 200
 * and a period calculates. The world's own plant opts out of `approvedPlantRules`. Test data only.
 */
describe('plant rules of a new plant: drafts at creation, never a seed on read (6.3a)', () => {
  const env = new ActualsWorld();
  env.plantRules = false;
  let adminId = '';
  let admin = '';
  let hdpe2 = '';
  let unit = '';
  let managerOfHdpe2 = '';
  let accountantOfHdpe2 = '';
  let hdpe2DayShiftPeriodId = '';
  let DOWNTIME_2_NOV = '';

  const manager = () => env.harness.dataSource.manager;
  const byId = (checks: CheckBody[]) =>
    Object.fromEntries(checks.map((c) => [c.id, c])) as Record<
      string,
      CheckBody
    >;
  const seeded = (kind: string) => seededIds.get(kind) as string;
  const seededIds = new Map<string, string>();
  const notificationCount = async (tenantId: string) =>
    (
      await env.rows<{ n: number }>(
        `SELECT count(*)::int AS n FROM user_notifications WHERE tenant_id = $1`,
        [tenantId],
      )
    )[0].n;

  /** A person of HDPE-2 with one plant-wide role, and a token acting in HDPE-2. */
  const personOfHdpe2 = async (role: string): Promise<string> => {
    const user = await seedUser(env.app, env.harness.dataSource, {
      name: role,
      role: 'Operator',
      tenantId: null,
      organizationId: env.world.organizationId,
      scopes: [{ tenantId: hdpe2, role }],
    });
    return tokenIn(
      env.app,
      {
        id: user.id,
        role: 'Operator',
        organizationId: env.world.organizationId,
      },
      hdpe2,
    );
  };

  /** HDPE-2's Extruder, its published calendar (06:00 day start) and its Day-shift period on 3 Nov. */
  const buildHdpe2 = async () => {
    unit = randomUUID();
    await env.rows(
      `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, 'Extruder', $3, $4)`,
      [unit, `EXT-${unit.slice(0, 8)}`, hdpe2, env.world.organizationId],
    );
    const [site] = await env.rows<{ id: string }>(
      `SELECT id FROM sites WHERE tenant_id = $1 AND is_default`,
      [hdpe2],
    );
    await env.rows(
      `INSERT INTO calendar_versions (tenant_id, row_version, site_id, unit_id, version, state,
         operational_day_start, shift_templates, effective_from, published_at)
       VALUES ($1, 1, $2, NULL, 1, 'published', '06:00', $3::jsonb, '2026-01-01', now())`,
      [hdpe2, site.id, JSON.stringify(HDPE_SHIFTS_06)],
    );
    const [period] = await env.rows<{ id: string }>(
      `INSERT INTO production_periods (tenant_id, row_version, unit_id, utc_start, utc_end, local_date, shift_name)
       VALUES ($1, 1, $2, $3, $4, $5, 'Day') RETURNING id`,
      [hdpe2, unit, DAY_SHIFT.from, DAY_SHIFT.to, HDPE2_DAY],
    );
    hdpe2DayShiftPeriodId = period.id;
    managerOfHdpe2 = await personOfHdpe2('manager_approver');
    accountantOfHdpe2 = await personOfHdpe2('production_accountant');
    DOWNTIME_2_NOV = `reports/downtime-bundle?from=2026-11-02T02:30:00Z&to=2026-11-03T02:30:00Z&unitIds=${unit}&views=day`;
  };

  beforeAll(async () => {
    await env.start();
    const user = await seedUser(env.app, env.harness.dataSource, {
      name: 'Admin',
      role: 'SuperAdmin',
      tenantId: env.world.tenantA,
      organizationId: env.world.organizationId,
    });
    adminId = user.id;
    admin = user.token;
  });
  afterAll(() => env.stop());

  it('a plant created through v2 gets one draft per plant rule, effective from its creation, none approved', async () => {
    const created = (
      await env
        .post(
          'tenants',
          {
            code: 'HDPE-2',
            name: 'HDPE 2',
            organizationId: env.world.organizationId,
            timezone: 'Asia/Tehran',
            weekStart: 'saturday',
            weekendDays: [4, 5],
          },
          admin,
        )
        .expect(201)
    ).body as { id: string };
    hdpe2 = created.id;
    const rows = await manager().query<
      Array<{
        id: string;
        kind: string;
        version: number;
        approved_at: Date | null;
        created_by: string;
        effective_from: Date;
      }>
    >(
      `SELECT id, policy_kind::text AS kind, version, approved_at, created_by, effective_from
         FROM accounting_policies WHERE tenant_id = $1 ORDER BY 2`,
      [hdpe2],
    );
    expect(rows.map((r) => r.kind)).toEqual([
      'coverage_gate',
      'loss_accounting',
      'month_close',
      'oee_policy',
      'rca_policy',
      'reconciliation_sla',
      'reconciliation_tolerance',
      'source_authority',
      'valuation_basis', // P2's version 4 body, a finance draft (6.3b)
      'work_reminders',
    ]);
    for (const row of rows) {
      expect(row).toMatchObject({
        version: 1,
        approved_at: null,
        created_by: adminId,
      });
      seededIds.set(row.kind, row.id);
    }
    // never 1970: effective from the creation instant
    expect(
      rows.every(
        (r) => r.effective_from.getTime() > Date.parse('2026-01-01T00:00:00Z'),
      ),
    ).toBe(true);
    await buildHdpe2();
  });

  it('before sign-off every rule-reading GET answers 422 naming the kind and writes nothing (C04)', async () => {
    const count = async () =>
      (
        await env.rows<{ n: number }>(
          `SELECT count(*)::int AS n FROM accounting_policies WHERE tenant_id = $1`,
          [hdpe2],
        )
      )[0].n;
    const before = await count();
    const reads: Array<[string, string]> = [
      ['rca-policies/current', 'rca_policy'],
      ['month-closes/current', 'month_close'],
      ['reconciliation-queue', 'reconciliation_sla'],
      [`stop-event-policies/current?unitId=${unit}`, 'oee_policy'],
      ['reports/bad-actors?month=2026-11', 'rca_policy'],
      [DOWNTIME_2_NOV, 'oee_policy'], // N4: no code default
      [`production-days/${unit}/${HDPE2_DAY}`, 'reconciliation_tolerance'],
    ];
    for (const [path, kind] of reads) {
      expect(
        (await env.get(path, managerOfHdpe2).expect(422)).body,
      ).toMatchObject({
        code: 'POLICY_NOT_APPROVED',
        details: { kind },
      });
    }
    expect(await count()).toBe(before);
  });

  it('readiness shows the missing sign-off of every plant rule that is not configured (N4)', async () => {
    const checks = byId(
      (
        (
          await env
            .get(
              `equipment-setup/readiness?unitId=${unit}&from=2026-11-01T00:00:00Z&to=2026-11-08T00:00:00Z`,
              managerOfHdpe2,
            )
            .expect(200)
        ).body as { checks: CheckBody[] }
      ).checks,
    );
    expect(checks.policy_signoff.status).toBe('missing');
    expect(checks.policy_signoff.detail).toContain('Not configured');
    expect(checks.policy_signoff.detail).toContain(
      'Tolerance and coding gates',
    );
    expect(checks.policy_signoff.detail).toContain('OEE rules');
  });

  it('the SLA sweep skips a plant without approved rules: no throw, no notification', async () => {
    const notifier = env.app.get(SlaEscalationNotifier, { strict: false });
    // a throw fails the test
    expect(await notifier.notify(hdpe2, new Date('2026-11-04T08:00:00Z'))).toBe(
      0,
    );
    expect(await notificationCount(hdpe2)).toBe(0);
  });

  it('the creator, a SuperAdmin, signs off the seeded month-close draft alone, marked as a self-approval; month close becomes readable (N3 revised)', async () => {
    // admin (SuperAdmin) created HDPE-2, so it authored the drafts
    const adminInHdpe2 = tokenIn(
      env.app,
      {
        id: adminId,
        role: 'SuperAdmin',
        organizationId: env.world.organizationId,
      },
      hdpe2,
    );
    expect(
      (
        await env
          .post(
            `policy-versions/${seeded('month_close')}/approve`,
            {},
            adminInHdpe2,
          )
          .expect(200)
      ).body,
    ).toMatchObject({
      state: 'approved',
      createdBy: adminId,
      approvedBy: adminId,
      selfDecided: true,
    });
    await env.get('month-closes/current', managerOfHdpe2).expect(200);
  });

  it('the seeded loss-accounting and source-authority drafts are approvable; with every seeded draft approved an HDPE-2 period calculates (F02)', async () => {
    // no backdate: a first version applies from the plant's beginning (owner, 11 Dec 2026), so the period and the
    // report window of 2–3 Nov, both before this approval, read the rules
    await env
      .post(
        `loss-accounting/versions/${seeded('loss_accounting')}/approve`,
        {},
        managerOfHdpe2,
      )
      .expect(200);
    // SOURCE_AUTHORITY_APPROVERS
    await env
      .post(
        `source-authority/versions/${seeded('source_authority')}/approve`,
        {},
        accountantOfHdpe2,
      )
      .expect(200);
    for (const kind of [
      'coverage_gate',
      'oee_policy',
      'rca_policy',
      'reconciliation_sla',
      'reconciliation_tolerance',
      'work_reminders',
    ]) {
      await env
        .post(`policy-versions/${seeded(kind)}/approve`, {}, managerOfHdpe2)
        .expect(200);
    }
    const starts = await env.rows<{ kind: string; effective_from: Date }>(
      `SELECT policy_kind::text AS kind, effective_from FROM accounting_policies
        WHERE tenant_id = $1 AND approved_at IS NOT NULL`,
      [hdpe2],
    );
    expect(starts).toHaveLength(9);
    for (const start of starts) {
      expect(start.effective_from).toEqual(new Date(0));
    }
    await env
      .post(
        `production-periods/${hdpe2DayShiftPeriodId}/recompute`,
        {},
        accountantOfHdpe2,
      )
      .expect(202);
    await env.runActuals();
    const runs = await env.rows<{ policy_versions: Array<{ id: string }> }>(
      `SELECT policy_versions FROM calculation_runs WHERE period_id = $1`,
      [hdpe2DayShiftPeriodId],
    );
    expect(runs.length).toBeGreaterThan(0);
    // N4: once approved, today's behaviour — the templates equal today's defaults
    const day = (
      await env
        .get(`production-days/${unit}/${HDPE2_DAY}`, managerOfHdpe2)
        .expect(200)
    ).body as { codingGate: { mode: string; target: string } };
    expect(day.codingGate.mode).toBe('warn');
    expect(day.codingGate.target).toMatch(/^0\.990*$/);
    expect(
      (
        (await env.get(DOWNTIME_2_NOV, managerOfHdpe2).expect(200)).body as {
          data: { calendarBasis: { units: unknown[] } };
        }
      ).data.calendarBasis.units,
    ).toEqual([expect.objectContaining({ unitId: unit })]);
  });

  it('an approved rule that starts after the asked date is named with its start, never "not configured" (owner, 11 Dec 2026)', async () => {
    await env.rows(
      `UPDATE accounting_policies SET effective_from = '2026-11-10T06:47:00Z'
        WHERE tenant_id = $1 AND policy_kind = 'oee_policy'`,
      [hdpe2],
    );
    const body = (await env.get(DOWNTIME_2_NOV, managerOfHdpe2).expect(422))
      .body as { code: string; message: string; details: object };
    expect(body.code).toBe('POLICY_NOT_APPROVED');
    expect(body.message).toMatch(
      /^OEE rules: the approved version applies from 10 Nov 2026, \d\d:\d\d, so it does not cover 2 Nov 2026/,
    );
    expect(body.details).toMatchObject({
      kind: 'oee_policy',
      requestedAt: '2026-11-02T02:30:00.000Z',
      appliesFrom: '2026-11-10T06:47:00.000Z',
    });
    // a period that starts before the rule is refused the same way, and calculates nothing
    const before = await env.rows(
      `SELECT id FROM calculation_runs WHERE period_id = $1`,
      [hdpe2DayShiftPeriodId],
    );
    await env
      .post(
        `production-periods/${hdpe2DayShiftPeriodId}/recompute`,
        {},
        accountantOfHdpe2,
      )
      .expect(202);
    await env.runActuals().catch(() => undefined);
    const after = await env.rows(
      `SELECT id FROM calculation_runs WHERE period_id = $1`,
      [hdpe2DayShiftPeriodId],
    );
    expect(after).toEqual(before);
  });
});
