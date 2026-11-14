import { EntityManager, Repository } from 'typeorm';
import {
  closeCoveredSql,
  declaredTargetSql,
  planCoveredSql,
} from '../../close/plan-coverage-sql';
import { anonymousContext } from '../../common/context/request-context';
import { RECONCILIATION_SLA_DEFAULT } from '../../domain/close/sla-policy';
import { AccountingPoliciesService } from '../../periods/accounting-policies.service';
import { ReconciliationSlaService } from '../../close/reconciliation-sla.service';
import { ProductionPeriod } from '../../periods/entities/production-period.entity';
import { statusView, StatusSummaryRow } from './reconciliation-status';
import {
  overduePeriods,
  residualCounts,
  statusSummary,
  StatusReportInput,
} from './reconciliation-status-report';
import { foldScopeStates } from './scope-periods';

jest.mock('./scope-periods', () => ({
  ...jest.requireActual<object>('./scope-periods'),
  foldScopeStates: jest.fn(() => Promise.resolve(false)),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const UNIT = '00000000-0000-4000-8000-000000000002';
const sla = {
  id: '00000000-0000-4000-8000-000000000003',
  version: 1,
  policy: RECONCILIATION_SLA_DEFAULT,
};

const input: StatusReportInput = {
  context: anonymousContext('spec'),
  scope: {
    tenantId: TENANT,
    unitIds: [UNIT],
    from: new Date('2026-10-14T00:00:00Z'),
    to: new Date('2026-11-13T00:00:00Z'),
  } as StatusReportInput['scope'],
  asOf: new Date('2026-11-13T09:30:00Z'),
  sla,
};

const row = (over: Partial<StatusSummaryRow>): StatusSummaryRow => ({
  workflow: 'draft',
  ageKey: 'gt_7d',
  overdue: false,
  escalationLevel: 0,
  onHold: false,
  rejectionEscalated: false,
  covered: true,
  periods: 1,
  runIds: [],
  ...over,
});

/** A manager that records every statement and answers each with the given rows. */
function recordingManager(rows: unknown[] = []): {
  manager: EntityManager;
  sql: string[];
} {
  const sql: string[] = [];
  const query = jest.fn((text: string) => {
    sql.push(text);
    return Promise.resolve(rows);
  });
  return { manager: { query } as unknown as EntityManager, sql };
}

/**
 * Owner D22 (14 Nov 2026, page 39 Ask 3): the reconciliation status report counts the periods My work, Month close
 * and the reminders count — covered by an approved plan, or by a declared unit's declared target (D21,
 * `closeCoveredSql`) — and returns how many periods of the scope it leaves out.
 */
describe('reconciliation status counts the work lists’ periods (owner D22, page 39 Ask 3)', () => {
  it('counts only covered periods and returns the uncovered ones once', () => {
    const view = statusView({
      asOf: input.asOf,
      sla,
      summary: [
        row({ workflow: 'draft', overdue: true, periods: 3, runIds: ['r1'] }),
        row({ workflow: 'approved', ageKey: 'gt_7d', periods: 2 }),
        row({
          workflow: 'none',
          covered: false,
          overdue: true,
          periods: 12,
          runIds: ['r9'],
        }),
        row({ workflow: 'draft', covered: false, periods: 4 }),
      ],
      residual: new Map(),
      overdue: [],
    });
    expect(view.periods).toBe(5);
    expect(view.workflow.find((w) => w.state === 'draft')?.periods).toBe(3);
    expect(view.workflow.find((w) => w.state === 'none')?.periods).toBe(0);
    expect(view.uncoveredPeriods).toBe(16);
    expect(view.calculationRunIds).toEqual(['r1']);
  });

  it('counts overdue, ages, escalations and waits only among covered periods', () => {
    const view = statusView({
      asOf: input.asOf,
      sla,
      summary: [
        row({ overdue: true, escalationLevel: 1, onHold: false, periods: 2 }),
        row({
          overdue: true,
          escalationLevel: 1,
          onHold: true,
          rejectionEscalated: true,
          covered: false,
          periods: 40,
        }),
      ],
      residual: new Map(),
      overdue: [],
    });
    expect(view.overdueCount).toBe(2);
    expect(view.ages.find((a) => a.key === 'gt_7d')?.periods).toBe(2);
    expect(view.escalated[0].periods).toBe(2);
    expect(view.waitingForData).toBe(0);
    expect(view.rejectionEscalated).toBe(0);
  });

  it('reports no uncovered periods when every period is covered', () => {
    const view = statusView({
      asOf: input.asOf,
      sla,
      summary: [row({ periods: 3 })],
      residual: new Map(),
      overdue: [],
    });
    expect(view.uncoveredPeriods).toBe(0);
  });

  it('groups the SQL summary by the month close coverage rule (approved plan or declared target)', async () => {
    const { manager, sql } = recordingManager([
      {
        workflow: 'draft',
        age_key: 'gt_7d',
        overdue: true,
        escalation_level: 0,
        on_hold: false,
        rejection_escalated: false,
        covered: false,
        periods: 12,
        run_ids: null,
      },
    ]);
    const rows = await statusSummary(manager, input);
    expect(sql[0]).toContain(`${closeCoveredSql('x')} AS "covered"`);
    expect(sql[0]).toContain(planCoveredSql('x'));
    expect(sql[0]).toContain(declaredTargetSql('x'));
    expect(sql[0]).toMatch(/GROUP BY 1, 2, 3, 4, 5, 6, 7/);
    expect(rows[0]).toMatchObject({ covered: false, periods: 12 });
  });

  it('lists only covered overdue periods', async () => {
    const { manager, sql } = recordingManager([]);
    const periods = { manager } as unknown as Repository<ProductionPeriod>;
    const listed = await overduePeriods(periods, input, {
      policies: {} as AccountingPoliciesService,
      slas: {} as ReconciliationSlaService,
    });
    expect(listed).toEqual([]);
    expect(sql[0]).toContain(`WHERE s."overdue" AND ${closeCoveredSql('s')}`);
  });

  it('folds residual states over covered periods only', async () => {
    const periods = {} as Repository<ProductionPeriod>;
    await residualCounts(periods, input, {} as AccountingPoliciesService);
    expect(foldScopeStates).toHaveBeenCalledWith(
      periods,
      expect.objectContaining({ coveredOnly: true, selector: 'current' }),
      expect.any(Function),
    );
  });
});
