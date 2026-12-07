import { DataSource, EntityManager } from 'typeorm';
import {
  anonymousContext,
  RequestContext,
} from '../common/context/request-context';
import { dueReminderRows } from '../notifications/sla-reminders';
import { RECONCILIATION_SLA_DEFAULT } from '../domain/close/sla-policy';
import { HolderCache } from '../notifications/notification-rows';
import { PlantClock } from '../domain/time/plant-clock';
import { HDPE_06 } from '../../test/fixtures/time/hdpe-clock';
import { hdpeClockRows } from '../../test/support/plant-clock-rows';
import { monthPrerequisites } from './month-prerequisites';
import { monthUncovered } from './month-uncovered';
import {
  queueWindowStart,
  ReconciliationQueueService,
} from './reconciliation-queue.service';
import { WorkflowPoliciesService } from './workflow-policies.service';
import {
  closeCoveredSql,
  declaredRunSql,
  declaredTargetMissingSql,
  planCoveredSql,
} from './plan-coverage-sql';

/** A manager that records every statement and answers each with one row of zero counts. */
function recordingManager(): {
  manager: EntityManager;
  sql: string[];
  query: jest.Mock;
} {
  const sql: string[] = [];
  const query = jest.fn((text: string) => {
    sql.push(text);
    return Promise.resolve([
      { count: 0, periods: 0, approved: 0, days: 0, certified: 0 },
    ]);
  });
  return { manager: { query } as unknown as EntityManager, sql, query };
}

const MONTH = {
  tenantId: '00000000-0000-4000-8000-000000000001',
  firstDate: '2026-10-23',
  endDate: '2026-11-22',
};
const NOW = new Date('2026-11-15T08:00:00Z');

/**
 * Owner D21 (13 Nov 2026, page 37 Ask 1 "Count declared periods") and D31 (15 Nov 2026, UI review 37.6 "Block the
 * close"): the month close counts every period a declared accounting unit calculated on the declared basis, so its
 * approval and its day's certification are checked, and a missing OT target holds the close.
 */
describe('month close coverage rule (P-0 + declared run, owners D21 and D31)', () => {
  it('keeps the approved-plan rule of P-0 and adds the declared run', () => {
    const sql = closeCoveredSql('p');
    expect(sql).toContain(planCoveredSql('p'));
    expect(sql).toContain(declaredRunSql('p'));
    expect(sql.startsWith('(')).toBe(true);
    expect(sql).toMatch(/\) OR EXISTS/);
  });

  it('reads the run of the period’s latest revision that is not cancelled', () => {
    const sql = declaredRunSql('p');
    expect(sql).toContain(`"period_id" = p."id"`);
    expect(sql).toContain(`"lifecycle" <> 'cancelled'`);
    expect(sql).toMatch(/ORDER BY dc_rev\."revision" DESC LIMIT 1/);
    expect(sql).toContain(`"current_run_id"`);
  });

  it('P4 4.2b: a run’s recorded basis decides; a run without one reads its snapshot (legacy rule)', () => {
    const sql = declaredRunSql('p');
    expect(sql).toContain(`dc_run."loss_basis" = 'declared'`);
    expect(sql).toContain(`dc_run."loss_basis" IS NULL AND EXISTS`);
  });

  it('counts a pre-P4 run calculated with a declared snapshot on the period’s own unit', () => {
    const sql = declaredRunSql('p');
    expect(sql).toContain(`->>'kind' = 'loss_accounting'`);
    expect(sql).toContain(`"body"->>'lossBasis' = 'declared'`);
    // accountingUnitId null = the version's own unit, or every unit of a tenant-wide version (legacyLossBasis)
    expect(sql).toContain(`"body"->>'accountingUnitId' IS NULL`);
    expect(sql).toContain(
      `lower(dc_pol."body"->>'accountingUnitId') = p."unit_id"::text`,
    );
  });

  it('UI review 37.6 (owner D31): counts every declared-run period, its OT target stated or not', () => {
    const sql = declaredRunSql('p');
    expect(sql).not.toContain(`"period_ledger_totals"`);
    expect(sql).not.toContain(`"target_qty"`);
  });

  it('UI review 37.6: names a declared-run period whose plan ledger has no target on any slice', () => {
    const sql = declaredTargetMissingSql('p');
    expect(sql.startsWith(declaredRunSql('p').slice(0, -1))).toBe(true);
    expect(sql).toMatch(
      /AND NOT EXISTS \(SELECT 1 FROM "period_ledger_totals" dc_tot\s+WHERE dc_tot\."run_id" = dc_run\."id" AND dc_tot\."ledger" = 'plan' AND dc_tot\."target_qty" IS NOT NULL\)\)$/,
    );
  });

  it('uses aliases that never shadow the caller’s row', () => {
    for (const alias of ['p', 'q', 'pp', 'r', 's', 'm']) {
      for (const sql of [
        declaredRunSql(alias),
        declaredTargetMissingSql(alias),
      ]) {
        expect(sql).not.toMatch(new RegExp(`\\s${alias}\\s+ON\\s`));
      }
    }
  });

  it('keeps the plan-only rule for scheduled shifts, which have no run', () => {
    expect(planCoveredSql('p')).not.toContain('lossBasis');
    expect(planCoveredSql('si', false)).not.toContain('selected_plan_version');
  });
});

describe('callers of the month close coverage rule', () => {
  it('month prerequisites count periods covered by a plan or a declared run', async () => {
    const { manager, sql } = recordingManager();
    await monthPrerequisites(manager, MONTH);
    const counted = sql.filter((text) => text.includes('WITH m AS'));
    expect(counted.length).toBeGreaterThan(0);
    for (const text of counted) expect(text).toContain(closeCoveredSql('p'));
  });

  it('days without a plan or target leave out periods with a declared run; scheduled shifts keep P-0', async () => {
    const { manager, sql } = recordingManager();
    await monthUncovered(manager, MONTH, NOW);
    expect(sql[0]).toContain(`NOT ${closeCoveredSql('p')}`);
    expect(sql[0]).toContain(`NOT ${planCoveredSql('si', false)}`);
  });

  it('UI review 37.5 (owner D31): counts only days that have ended — none of their periods or shifts ends after now', async () => {
    const { manager, sql, query } = recordingManager();
    await monthUncovered(manager, MONTH, NOW);
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      MONTH.tenantId,
      MONTH.firstDate,
      MONTH.endDate,
      NOW,
    ]);
    const days = sql[0].slice(sql[0].indexOf('d AS ('));
    expect(days).toMatch(
      /HAVING NOT EXISTS \(SELECT 1 FROM "current_production_periods" e[\s\S]*e\."utc_end" > \$4\)/,
    );
    expect(days).toMatch(
      /AND NOT EXISTS \(SELECT 1 FROM "shift_instances" e[\s\S]*e\."utc_end" > \$4\)/,
    );
    expect(days).toContain(`e."local_date" = x."local_date"`);
    expect(days).toContain(`e."unit_id" = x."unit_id"`);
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
      since: '2026-09-11',
      holders: new HolderCache(() => Promise.resolve([])),
    });
    expect(sql[0]).toContain(closeCoveredSql('p'));
  });
});

describe('the queue window counts operational dates (Task 1.7, T14)', () => {
  it('starts 62 days before the production day of asOf, not its UTC date', () => {
    const clock = new PlantClock(HDPE_06);
    // 2026-11-22T00:00Z is 03:30 in Tehran on 22 Nov: production day 21 Nov (06:00 day start)
    expect(queueWindowStart(clock, new Date('2026-11-22T00:00:00Z'))).toBe(
      '2026-09-20',
    );
    // from the 06:00 day start of 22 Nov on
    expect(queueWindowStart(clock, new Date('2026-11-22T02:30:00Z'))).toBe(
      '2026-09-21',
    );
  });
});

describe('My work queue (page 36) follows the month close coverage rule', () => {
  it('lists periods covered by a plan or a declared run', async () => {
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

/** A manager that answers by statement: `answer` picks the rows for each SQL text; every statement is recorded. */
function scriptedManager(answer: (text: string) => unknown[]): {
  manager: EntityManager;
  sql: string[];
} {
  const sql: string[] = [];
  const query = jest.fn((text: string) => {
    sql.push(text);
    return Promise.resolve(answer(text));
  });
  return { manager: { query } as unknown as EntityManager, sql };
}

describe('month prerequisites: the server’s own day count (UI review 37.8) and blocking reason (37.6)', () => {
  it('counts the days not certified in SQL and lists them only when there are some', async () => {
    const { manager, sql } = scriptedManager((text) => {
      if (text.includes('AS "uncertified" FROM dc'))
        return [{ days: 3, certified: 2, uncertified: 1 }];
      if (text.includes('WHERE NOT dc."certified"'))
        return [
          { unit_id: 'u1', unit_name: 'Extruder 1', local_date: '2026-10-30' },
        ];
      return [{ count: 0, periods: 0, approved: 0 }];
    });
    const result = await monthPrerequisites(manager, MONTH);
    expect(result).toMatchObject({
      days: 3,
      certifiedDays: 2,
      uncertifiedDayCount: 1,
    });
    expect(result.uncertifiedDays).toEqual([
      { unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-30' },
    ]);
    expect(sql.join('\n')).toContain(
      `count(*) FILTER (WHERE NOT "certified")::int AS "uncertified"`,
    );
  });

  it('a pending period says when its declared run has no OT target', async () => {
    const { manager, sql } = scriptedManager((text) => {
      if (text.includes('AS "target_missing"'))
        return [
          {
            id: 'p1',
            unit_id: 'u1',
            unit_name: 'Extruder 1',
            local_date: '2026-10-31',
            shift_name: 'Day',
            workflow: 'draft',
            plan_id: null,
            target_missing: true,
          },
          {
            id: 'p2',
            unit_id: 'u1',
            unit_name: 'Extruder 1',
            local_date: '2026-10-30',
            shift_name: 'Day',
            workflow: 'draft',
            plan_id: null,
            target_missing: false,
          },
        ];
      return [
        {
          periods: 2,
          approved: 0,
          count: 0,
          days: 0,
          certified: 0,
          uncertified: 0,
        },
      ];
    });
    const result = await monthPrerequisites(manager, MONTH);
    expect(result.pending.map((p) => p.declaredTargetMissing)).toEqual([
      true,
      false,
    ]);
    const listed = sql.find((text) => text.includes('AS "target_missing"'));
    expect(listed).toContain(
      `${declaredTargetMissingSql('m')} AS "target_missing"`,
    );
  });
});
