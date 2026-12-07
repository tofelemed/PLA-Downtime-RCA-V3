import { DataSource, EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../common/context/request-context';
import { RECONCILIATION_SLA_DEFAULT } from '../domain/close/sla-policy';
import { SlaEscalationNotifier } from '../notifications/sla-escalation-notifier';
import { PlanVersion } from '../plans/entities/plan-version.entity';
import { WORKFLOW_APPROVALS } from '../v2/approvals/approval-workflows';
import { exceptionsQuery } from '../v2/reconciliation/exceptions-sql';
import { monthPrerequisites } from './month-prerequisites';
import { periodPlanIdSql } from './period-plan-sql';
import { ReconciliationQueueService } from './reconciliation-queue.service';
import { WorkflowPoliciesService } from './workflow-policies.service';
import { hdpeClockRows } from '../../test/support/plant-clock-rows';

const TENANT = '00000000-0000-4000-8000-000000000001';

/** A manager that records every statement and answers with one row of non-zero counts, so every list query runs. */
function recordingManager(): { manager: EntityManager; sql: string[] } {
  const sql: string[] = [];
  const query = jest.fn((text: string) => {
    sql.push(text);
    return Promise.resolve([
      {
        count: 1,
        periods: 1,
        approved: 0,
        days: 1,
        certified: 1,
        created_at: '2026-11-01T00:00:00Z',
      },
    ]);
  });
  return { manager: { query } as unknown as EntityManager, sql };
}

async function queueSql(): Promise<string> {
  const sql: string[] = [];
  const dataSource = {
    manager: {
      query: (text: string) => Promise.resolve(hdpeClockRows(text) ?? []),
    },
    query: jest.fn((text: string) => {
      sql.push(text);
      return Promise.resolve([]);
    }),
  } as unknown as DataSource;
  const policies = {
    sla: () => Promise.resolve({ policy: RECONCILIATION_SLA_DEFAULT }),
  } as unknown as WorkflowPoliciesService;
  const context: RequestContext = {
    ...anonymousContext('period-plan-spec'),
    userId: '00000000-0000-4000-8000-000000000002',
    tenantId: TENANT,
    roles: ['production_accountant'],
  };
  await new ReconciliationQueueService(dataSource, policies).page(context, {
    limit: 10,
  });
  return sql[0];
}

/** The statements of one SLA notification run (due reminders, then escalations) over an empty plant; the plant clock's own reads are answered, not recorded. */
async function slaNotificationSql(): Promise<string[]> {
  const sql: string[] = [];
  const manager = {
    query: jest.fn((text: string) => {
      const clockRows = hdpeClockRows(text);
      if (clockRows) return Promise.resolve(clockRows);
      sql.push(text);
      return Promise.resolve([]);
    }),
  } as unknown as EntityManager;
  const dataSource = {
    transaction: (work: (m: EntityManager) => Promise<number>) => work(manager),
  } as unknown as DataSource;
  const policies = {
    sla: () => Promise.resolve({ policy: RECONCILIATION_SLA_DEFAULT }),
  } as unknown as WorkflowPoliciesService;
  await new SlaEscalationNotifier(dataSource, policies).notify(
    TENANT,
    new Date('2026-11-14T06:00:00Z'),
  );
  return sql;
}

/** Pending approvals whose record belongs to a period (they open a section of the period page). */
const PERIOD_KINDS = [
  'adjustment',
  'period-review',
  'finance-posting',
  'change-proposal',
];

/**
 * UI review 36.1 / 37.2 (page 36 and 37 fix round, owner D21): a declared period has no selected plan version, so its
 * My work row and its month close rows had no plan to open the period page under. The app opens a declared period
 * under its unit's plan (HDPE-TRAIN: `/plans/274b143e…/periods/<id>`; the period page lists a period outside its plan's
 * window by the unit's periods, owner 10.10), so the lists take the plan from the same source.
 */
describe('the plan a period page opens under (UI review 36.1 / 37.2)', () => {
  it('is the plan of the period’s selected plan version when it has one', () => {
    const sql = periodPlanIdSql('p');
    expect(sql.startsWith('COALESCE(')).toBe(true);
    expect(sql).toMatch(
      /^COALESCE\(\s*\(SELECT pp_sel\."plan_id" FROM "plan_versions" pp_sel\s+WHERE pp_sel\."id" = p\."selected_plan_version_id"\)/,
    );
  });

  it('falls back to a plan of the period’s own unit, in the period’s tenant', () => {
    const sql = periodPlanIdSql('p');
    expect(sql).toContain(`pp_unit."tenant_id" = p."tenant_id"`);
    expect(sql).toContain(`pp_unit."unit_id" = p."unit_id"`);
    expect(sql).toMatch(/LIMIT 1\)\)::text$/);
  });

  it('prefers an approved plan, then the latest that starts by the period, else the earliest after it', () => {
    const sql = periodPlanIdSql('p').replace(/\s+/g, ' ');
    expect(sql).toContain(
      `ORDER BY (pp_unit."approval_state" = 'approved') DESC, (pp_unit."valid_from" <= p."utc_start") DESC, ` +
        `CASE WHEN pp_unit."valid_from" <= p."utc_start" THEN pp_unit."valid_from" END DESC NULLS LAST, ` +
        `pp_unit."valid_from", pp_unit."id"`,
    );
  });

  it('uses aliases that never shadow the caller’s row', () => {
    for (const alias of ['p', 'm', 't', 'pv']) {
      expect(periodPlanIdSql(alias)).not.toMatch(
        new RegExp(`"plan_versions" ${alias}\\s`),
      );
    }
  });
});

describe('lists that open a period take its plan from the same source', () => {
  it('My work (page 36): the queue row’s plan', async () => {
    const sql = await queueSql();
    expect(sql).toContain(`${periodPlanIdSql('t')} AS "plan_id"`);
    expect(sql).not.toContain(`LEFT JOIN "plan_versions" pv`);
  });

  it('month close Periods (page 37): the period rows carry their tenant and their plan', async () => {
    const { manager, sql } = recordingManager();
    await monthPrerequisites(manager, {
      tenantId: TENANT,
      firstDate: '2026-10-23',
      endDate: '2026-11-22',
    });
    const pending = sql.find((text) =>
      text.includes('m."workflow" <> \'approved\''),
    );
    expect(pending).toContain(`${periodPlanIdSql('m')} AS "plan_id"`);
    expect(pending).toMatch(/SELECT p\."id", p\."tenant_id", p\."unit_id"/);
  });

  it('month close Proposals (page 37): the proposal’s period plan', async () => {
    const { manager, sql } = recordingManager();
    await monthPrerequisites(manager, {
      tenantId: TENANT,
      firstDate: '2026-10-23',
      endDate: '2026-11-22',
    });
    const proposals = sql.find((text) => text.includes('cp."trigger"'));
    expect(proposals).toContain(`${periodPlanIdSql('p')} AS "plan_id"`);
  });
});

/**
 * The same defect in three more places (Daily operations and Overview reviews, 14 Nov): the SLA notifications, the
 * Pending approvals period records and the month close Exceptions tab took the plan from the period's own plan
 * version only, so a declared period's reminder had no link, its approval opened My work and its exception no page.
 */
describe('the other lists and links that open a period use the same rule', () => {
  it('SLA notifications: due reminders and escalations name the period’s plan', async () => {
    const [reminders, escalations, ...rest] = await slaNotificationSql();
    expect(rest).toEqual([]);
    for (const sql of [reminders, escalations]) {
      expect(sql).toContain(`${periodPlanIdSql('s')} AS "plan_id"`);
      expect(sql).not.toContain('pv."plan_id"');
    }
  });

  it('Pending approvals: a period record opens under the period’s plan, My work only when its unit has none', () => {
    for (const kind of PERIOD_KINDS) {
      const definition = WORKFLOW_APPROVALS.find((item) => item.kind === kind);
      expect(definition?.target?.planId).toBe(periodPlanIdSql('p'));
      expect(definition?.href).toMatch(/^COALESCE\('\/plans\/' \|\| /);
      expect(definition?.href).toContain(
        `'/plans/' || ${periodPlanIdSql('p')} || '/periods/' || r.periodId || '/`,
      );
      expect(definition?.href.endsWith(", '/my-queue')")).toBe(true);
      expect(definition?.joins?.map((join) => join.alias)).toEqual(['p']);
      expect(
        definition?.joins?.some((join) => join.entity === PlanVersion),
      ).toBe(false);
    }
  });

  it('Pending approvals (UI review 41.5): a quality disposition opens its period under the same rule, Plans only without one', () => {
    const definition = WORKFLOW_APPROVALS.find(
      (item) => item.kind === 'disposition',
    );
    const href = definition?.href ?? '';
    expect(href).toContain(
      `'/plans/' || ${periodPlanIdSql('dp')} || '/periods/' || dp.id || '/actuals#disposition-' || r.id`,
    );
    expect(href.endsWith(", '/planning')")).toBe(true);
    expect(definition?.target?.planId).toContain(periodPlanIdSql('dp'));
    // the period is found by the production start alone: no join on its own plan version any more
    for (const sql of [href, definition?.target?.planId ?? '']) {
      expect(sql).not.toContain('JOIN plan_versions dv');
      expect(sql).toContain(
        'dp.utc_start <= r.productionStart AND dp.utc_end > r.productionStart',
      );
    }
  });

  it('month close Exceptions: each row carries its period’s plan', () => {
    const { sql } = exceptionsQuery({
      tenantId: TENANT,
      unitIds: null,
      fromDate: '2026-10-23',
      toDate: '2026-11-22',
      types: ['stale_submission'],
      workflows: ['none', 'draft', 'in_review', 'stale'],
      after: null,
      limit: 50,
    });
    expect(sql).toContain(`${periodPlanIdSql('o')} AS "plan_id"`);
    expect(sql).not.toContain('pv."plan_id"');
  });
});
