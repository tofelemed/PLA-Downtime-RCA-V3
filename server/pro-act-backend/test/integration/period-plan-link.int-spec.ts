import { randomUUID } from 'crypto';
import { periodPlanIdSql } from '../../src/close/period-plan-sql';
import { SlaEscalationNotifier } from '../../src/notifications/sla-escalation-notifier';
import { ApprovalInboxView } from '../../src/v2/approvals/approval-inbox-v2.dto';
import { ReconciliationExceptionV2View } from '../../src/v2/reconciliation/exceptions-v2.view';
import { A, B } from './support/actuals-world';
import { DAY1, DAY2, DAY3 } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';
import { ensureShiftCadence } from './support/cadence-world';

interface MonthBody {
  prerequisites: {
    pending: Array<{ periodId: string; planId: string | null }>;
  };
}

interface QueueBody {
  items: Array<{ periodId: string; planId: string | null; task: string }>;
  nextCursor: string | null;
}

interface ExceptionsBody {
  items: ReconciliationExceptionV2View[];
}

/** Esfand 1405 (20 Feb – 20 Mar 2027) holds the world's 1 Mar 2027 periods; the tenant is Asia/Tehran. */
const MONTH = '1405-12';
const DAY_MS = 86_400_000;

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
 * Owner, 8 Dec 2026, on real Postgres: a period without a plan has its own page, `/periods/:periodId`. Unit A3 runs
 * declared: its 1 Mar period A has a declared target (OT planned 120 t), so the month close counts it and My work
 * lists it, but no plan version was selected for it. A3 has an approved plan on 2 Mar and a draft plan on 28 Feb,
 * neither covering the period. Every list now carries the period's own plan, null for the declared one (no borrowed
 * unit plan, which replaced UI review 36.1 / 37.2), and every link opens `/periods/<period>`; a planned period keeps its
 * own plan. The SLA notifications, the Pending approvals period records, a quality disposition and the month close
 * Exceptions tab follow the same rule. The period list of a Dashboard reconciliation drill counts the same periods
 * (39.2). Test data only.
 */
describe('a period without a plan opens its own page (owner, 8 Dec 2026)', () => {
  const env = new ReconciliationWorld();
  let declared = '';
  let unitPlan = '';
  let draftPlan = '';
  let a1Plan = '';

  const planOf = async (periodId: string) => {
    const [row] = await env.rows<{ plan_id: string | null }>(
      `SELECT ${periodPlanIdSql('p')} AS plan_id FROM production_periods p WHERE p.id = $1`,
      [periodId],
    );
    return row.plan_id;
  };

  /** Fixture: the queue and the SLA notifications read ended periods of the last 62 days; the declared period ends four days ago. */
  const endDeclaredFourDaysAgo = async (): Promise<string> => {
    const start = new Date(
      Math.floor(Date.now() / DAY_MS) * DAY_MS - 4 * DAY_MS,
    );
    const localDate = start.toISOString().slice(0, 10);
    await env.rows(
      `UPDATE production_periods SET utc_start = $2, utc_end = $3, local_date = $4::date WHERE id = $1`,
      [declared, start, new Date(start.getTime() + 8 * 3_600_000), localDate],
    );
    return localDate;
  };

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
    unitPlan = (
      await env.approvedPlan(unit, {
        name: 'A3 plan of 2 Mar',
        validFrom: DAY2,
        validTo: DAY3,
      })
    ).id;
    draftPlan = (
      await env.createPlan({
        name: 'A3 draft of 28 Feb',
        unitId: unit,
        validFrom: '2027-02-28T02:30:00Z',
        validTo: DAY1,
      })
    ).id;
    await env.materialize([unit]);
    declared = await env.periodId(unit, A);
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
    const [a1] = await env.rows<{ plan_id: string }>(
      `SELECT v.plan_id::text AS plan_id FROM production_periods p
         JOIN plan_versions v ON v.id = p.selected_plan_version_id WHERE p.id = $1`,
      [env.periodA1],
    );
    a1Plan = a1.plan_id;
  });
  afterAll(() => env.stop());

  it('the declared period has no plan version of its own, and its unit’s plans do not cover it', async () => {
    const [period] = await env.rows<{ selected: string | null }>(
      `SELECT selected_plan_version_id::text AS selected FROM production_periods WHERE id = $1`,
      [declared],
    );
    expect(period.selected).toBeNull();
    expect(unitPlan).not.toBe(draftPlan);
  });

  it('the rule: the selected plan; none for the declared period, whose unit has plans, and none for a unit without a plan', async () => {
    expect(await planOf(env.periodA1)).toBe(a1Plan);
    expect(await planOf(declared)).toBeNull();
    await env.materialize([env.world.unitA2]);
    expect(await planOf(await env.periodId(env.world.unitA2, A))).toBeNull();
  });

  it('the declared period’s reconciliation states the target its run used; a planned period has none', async () => {
    const shown = async (id: string) =>
      (await env.get(`production-periods/${id}/reconciliation`).expect(200))
        .body as {
        declaredTarget: unknown;
        statement: { planned: string | null } | null;
      };
    const declaredView = await shown(declared);
    expect(declaredView.declaredTarget).toMatchObject({
      value: '120',
      uom: 't',
      sourceTime: new Date(A).toISOString(),
      grain: 'shift',
      live: null,
    });
    // the note and the statement agree: both are the run's stored plan-ledger target
    expect(Number(declaredView.statement?.planned)).toBe(120);
    expect((await shown(env.periodA1)).declaredTarget).toBeNull();
  });

  it('Dashboard drill (39.2): coveredOnly lists the periods the month close counts, the declared one included', async () => {
    await env.materialize([env.world.unitA2]);
    const uncovered = await env.periodId(env.world.unitA2, A);
    const units = [env.world.unitA1, env.world.unitA2, env.world.unitA3]
      .map((id) => `unitIds=${id}`)
      .join('&');
    const window = `from=${encodeURIComponent(A)}&to=${encodeURIComponent(B)}&${units}&limit=100`;
    const ids = async (query: string) =>
      (
        (await env.get(`period-summaries?${query}`).expect(200)).body as {
          items: Array<{ periodId: string }>;
        }
      ).items.map((item) => item.periodId);
    const every = await ids(window);
    const covered = await ids(`${window}&coveredOnly=true`);
    expect(every).toEqual(
      expect.arrayContaining([env.periodA1, declared, uncovered]),
    );
    expect(covered).toEqual(expect.arrayContaining([env.periodA1, declared]));
    expect(covered).not.toContain(uncovered);
  });

  it('Pending approvals: a declared period’s quality disposition opens the period’s own page', async () => {
    const disposition = (
      await env
        .post('lot-dispositions', {
          unitId: env.world.unitA3,
          productId: env.products.p1,
          lotCode: 'L-0301-A3',
          dispositionClass: 'downgrade',
          quantity: '5',
          uom: 't',
          productionStart: A,
          productionEnd: B,
          labReleasedAt: B,
          evidenceRef: 'LIMS-0301-A3',
        })
        .set('Idempotency-Key', randomUUID())
        .expect(201)
    ).body as { id: string };
    const quality = await env.scopedUser('quality_approver');
    const inbox = (
      await env
        .get('approval-inbox?kind=disposition&limit=100', quality)
        .expect(200)
    ).body as ApprovalInboxView;
    expect(
      inbox.items.find((item) => item.id === disposition.id),
    ).toMatchObject({
      reviewHref: `/periods/${declared}/actuals#disposition-${disposition.id}`,
      target: { periodId: declared, planId: null },
    });
  });

  it('month close Periods: the declared period’s row has no plan; planned rows keep theirs', async () => {
    const body = (await env.get(`month-closes/${MONTH}`).expect(200))
      .body as MonthBody;
    const byPeriod = new Map(
      body.prerequisites.pending.map((row) => [row.periodId, row.planId]),
    );
    expect(byPeriod.get(declared)).toBeNull();
    for (const id of [env.periodA1, env.periodB1, env.periodC1]) {
      expect(byPeriod.get(id)).toBe(a1Plan);
    }
  });

  it('My work: the declared period’s queue row has no plan', async () => {
    await endDeclaredFourDaysAgo();
    const accountant = await env.scopedUser('production_accountant');
    const body = (
      await env.get('reconciliation-queue?limit=200', accountant).expect(200)
    ).body as QueueBody;
    const row = body.items.find((item) => item.periodId === declared);
    expect(row).toMatchObject({ planId: null });
    expect(row?.task).toBeDefined();
  });

  it('SLA notifications: the declared period’s reminder and escalations carry no plan', async () => {
    await endDeclaredFourDaysAgo();
    await env.scopedUser('production_accountant');
    await env.scopedUser('manager_approver');
    await env.app
      .get(SlaEscalationNotifier)
      .notify(env.world.tenantA, new Date());
    const notices = await env.rows<{ kind: string; plan_id: string | null }>(
      `SELECT kind, detail->>'planId' AS plan_id FROM user_notifications WHERE entity_id = $1`,
      [declared],
    );
    expect([...new Set(notices.map((notice) => notice.kind))].sort()).toEqual([
      'sla_escalation',
      'sla_reminder',
    ]);
    expect(notices.filter((notice) => notice.plan_id !== null)).toEqual([]);
  });

  it('Pending approvals and month close Exceptions: the declared period’s stale review opens its own page', async () => {
    const localDate = await endDeclaredFourDaysAgo();
    // fixture: someone else submitted the declared period's revision, then its inputs changed (a stale submission)
    const submitter = randomUUID();
    await env.rows(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, 'Submitter', $2, 'x', 'Operator', $3)`,
      [submitter, `${submitter}@test.local`, env.world.tenantA],
    );
    await env.rows(
      `UPDATE accounting_revisions SET lifecycle = 'in_review', submitted_by = $2, submitted_at = now(),
              is_stale = true, stale_reason = 'actuals changed after submission'
        WHERE id = (SELECT id FROM accounting_revisions WHERE period_id = $1 AND lifecycle <> 'cancelled'
                     ORDER BY revision DESC LIMIT 1)`,
      [declared, submitter],
    );
    const manager = await env.scopedUser('manager_approver');
    const inbox = (
      await env
        .get('approval-inbox?kind=period-review&limit=100', manager)
        .expect(200)
    ).body as ApprovalInboxView;
    const review = inbox.items.find(
      (item) => item.target.periodId === declared,
    );
    expect(review).toMatchObject({
      reviewHref: `/periods/${declared}/review#period-review`,
      target: { periodId: declared, planId: null },
    });
    const next = new Date(Date.parse(`${localDate}T00:00:00Z`) + DAY_MS);
    const exceptions = (
      await env
        .get(
          `reconciliation/exceptions?fromDate=${localDate}&toDate=${next.toISOString().slice(0, 10)}&types=stale_submission`,
        )
        .expect(200)
    ).body as ExceptionsBody;
    expect(
      exceptions.items.find((item) => item.periodId === declared),
    ).toMatchObject({
      planId: null,
      target: {
        screen: 'period',
        planId: null,
        periodId: declared,
        section: 'review',
      },
    });
  });
});
