import { DataSource, EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../common/context/request-context';
import { dueReminderRows } from '../notifications/sla-reminders';
import { RECONCILIATION_SLA_DEFAULT } from '../domain/close/sla-policy';
import { HolderCache } from '../notifications/notification-rows';
import { monthPrerequisites } from './month-prerequisites';
import { monthUncovered } from './month-uncovered';
import { ReconciliationQueueService } from './reconciliation-queue.service';
import { WorkflowPoliciesService } from './workflow-policies.service';
import {
  closeCoveredSql,
  declaredTargetSql,
  planCoveredSql,
} from './plan-coverage-sql';

/** A manager that records every statement and answers each with one row of zero counts. */
function recordingManager(): { manager: EntityManager; sql: string[] } {
  const sql: string[] = [];
  const query = jest.fn((text: string) => {
    sql.push(text);
    return Promise.resolve([
      { count: 0, periods: 0, approved: 0, days: 0, certified: 0 },
    ]);
  });
  return { manager: { query } as unknown as EntityManager, sql };
}

const MONTH = {
  tenantId: '00000000-0000-4000-8000-000000000001',
  firstDate: '2026-10-23',
  endDate: '2026-11-22',
};

/**
 * Owner D21 (13 Nov 2026, page 37 Ask 1 "Count declared periods"): the month close counts a declared accounting
 * unit's period as covered by its declared target, so its approval and its day's certification are checked.
 */
describe('month close coverage rule (P-0 + declared target, owner D21)', () => {
  it('keeps the approved-plan rule of P-0 and adds the declared target', () => {
    const sql = closeCoveredSql('p');
    expect(sql).toContain(planCoveredSql('p'));
    expect(sql).toContain(declaredTargetSql('p'));
    expect(sql.startsWith('(')).toBe(true);
    expect(sql).toMatch(/\) OR EXISTS/);
  });

  it('reads the run of the period’s latest revision that is not cancelled', () => {
    const sql = declaredTargetSql('p');
    expect(sql).toContain(`"period_id" = p."id"`);
    expect(sql).toContain(`"lifecycle" <> 'cancelled'`);
    expect(sql).toMatch(/ORDER BY dc_rev\."revision" DESC LIMIT 1/);
    expect(sql).toContain(`"current_run_id"`);
  });

  it('counts only a run calculated with a declared snapshot on the period’s own unit', () => {
    const sql = declaredTargetSql('p');
    expect(sql).toContain(`->>'kind' = 'loss_accounting'`);
    expect(sql).toContain(`"body"->>'lossBasis' = 'declared'`);
    // accountingUnitId null = the version's own unit, or every unit of a tenant-wide version (lossBasisForUnit)
    expect(sql).toContain(`"body"->>'accountingUnitId' IS NULL`);
    expect(sql).toContain(
      `lower(dc_pol."body"->>'accountingUnitId') = p."unit_id"::text`,
    );
  });

  it('needs a target on the run’s plan ledger (OT planned or the plan the policy names)', () => {
    const sql = declaredTargetSql('p');
    expect(sql).toContain(`"period_ledger_totals"`);
    expect(sql).toContain(`"ledger" = 'plan'`);
    expect(sql).toContain(`"target_qty" IS NOT NULL`);
  });

  it('uses aliases that never shadow the caller’s row', () => {
    for (const alias of ['p', 'q', 'pp', 'r', 's']) {
      expect(declaredTargetSql(alias)).not.toMatch(
        new RegExp(`\\s${alias}\\s+ON\\s`),
      );
    }
  });

  it('leaves the reports’ plan-only rule unchanged', () => {
    expect(planCoveredSql('p')).not.toContain('lossBasis');
    expect(planCoveredSql('si', false)).not.toContain('selected_plan_version');
  });
});

describe('callers of the month close coverage rule', () => {
  it('month prerequisites count periods covered by a plan or a declared target', async () => {
    const { manager, sql } = recordingManager();
    await monthPrerequisites(manager, MONTH);
    const counted = sql.filter((text) => text.includes('WITH m AS'));
    expect(counted.length).toBeGreaterThan(0);
    for (const text of counted) expect(text).toContain(closeCoveredSql('p'));
  });

  it('days without an approved plan leave out periods with a declared target; scheduled shifts keep P-0', async () => {
    const { manager, sql } = recordingManager();
    await monthUncovered(manager, MONTH);
    expect(sql[0]).toContain(`NOT ${closeCoveredSql('p')}`);
    expect(sql[0]).toContain(`NOT ${planCoveredSql('si', false)}`);
  });

  it('SLA due reminders follow the same rule as the month close', async () => {
    const sql: string[] = [];
    const manager = {
      query: jest.fn((text: string) => {
        sql.push(text);
        return Promise.resolve([]);
      }),
    } as unknown as EntityManager;
    await dueReminderRows(manager, MONTH.tenantId, {
      asOf: new Date('2026-11-13T08:00:00Z'),
      policy: RECONCILIATION_SLA_DEFAULT,
      holders: new HolderCache(() => Promise.resolve([])),
    });
    expect(sql[0]).toContain(closeCoveredSql('p'));
  });
});

describe('My work queue (page 36) follows the month close coverage rule', () => {
  it('lists periods covered by a plan or a declared target', async () => {
    const sql: string[] = [];
    const dataSource = {
      manager: {},
      query: jest.fn((text: string) => {
        sql.push(text);
        return Promise.resolve([]);
      }),
    } as unknown as DataSource;
    const policies = {
      sla: () => Promise.resolve({ policy: RECONCILIATION_SLA_DEFAULT }),
    } as unknown as WorkflowPoliciesService;
    const context: RequestContext = {
      ...anonymousContext('queue-spec'),
      userId: '00000000-0000-4000-8000-000000000002',
      tenantId: MONTH.tenantId,
      roles: ['production_accountant'],
    };
    await new ReconciliationQueueService(dataSource, policies).page(context, {
      limit: 10,
    });
    expect(sql[0]).toContain(closeCoveredSql('p'));
  });
});
