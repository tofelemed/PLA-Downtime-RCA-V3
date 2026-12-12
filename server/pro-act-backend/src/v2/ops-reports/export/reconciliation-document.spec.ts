import { resolveReportScope } from '../../reports/report-scope';
import {
  envelope,
  inputOf,
  REPORT_SCOPE,
  tableTitled,
  windowQuery,
} from '../../../../test/support/report-export-input';
import { RECONCILIATION_REPORT } from './reconciliation-document';

jest.mock('../../reports/report-scope', () => ({
  resolveReportScope: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(resolveReportScope).mockResolvedValue(REPORT_SCOPE);
});

describe('Reconciliation export', () => {
  const status = {
    periods: 6,
    overdueCount: 3,
    waitingForData: 1,
    rejectionEscalated: 0,
    sla: { submitWithinHours: 24, approveWithinHours: 48 },
    workflow: [
      { state: 'approved', periods: 4 },
      { state: 'stale', periods: 2 },
    ],
    residual: [{ state: 'within_tolerance', periods: 6 }],
    ages: [{ key: 'gt_7d', label: 'Over 7 days', periods: 2 }],
    overdue: [
      {
        unitName: 'Reactor A',
        localDate: '2026-11-01',
        shiftName: 'A',
        utcStart: '2026-11-01T04:30:00Z',
        ageSeconds: 900_000,
        workflowState: 'in_review',
        revision: 2,
        residualState: null,
      },
    ],
  };

  async function built() {
    const pla = {
      reconciliationStatus: jest.fn().mockResolvedValue(envelope(status)),
    };
    const result = await RECONCILIATION_REPORT.build(
      inputOf(windowQuery(), { pla }),
    );
    return { result, pla };
  }

  it('prints the status counts in the page words', async () => {
    const { result } = await built();
    expect(tableTitled(result.document.sections, 'Workflow').rows).toEqual([
      ['Approved', 4],
      ['In review (inputs changed)', 2],
    ]);
    expect(tableTitled(result.document.sections, 'Unaccounted').rows).toEqual([
      ['Within tolerance', 6],
    ]);
    expect(
      tableTitled(result.document.sections, 'Age (not approved)').rows,
    ).toEqual([['Over 7 days', 2]]);
    expect(result.document.sections[0]).toMatchObject({
      kind: 'kpis',
      items: [
        { label: 'Periods', value: 6 },
        { label: 'Overdue', value: 3 },
        { label: 'Waiting for data', value: 1 },
        { label: 'Escalated after rejections', value: 0 },
      ],
    });
  });

  it('lists the overdue periods with the truncation in the title and the SLA in the note', async () => {
    const { result } = await built();
    const table = tableTitled(
      result.document.sections,
      'Overdue (3, the 1 oldest)',
    );
    expect(table.note).toContain('not submitted 24 h or not approved 48 h');
    expect(table.rows).toEqual([
      [
        'Reactor A',
        '2026-11-01',
        'A',
        '2026-11-01T04:30:00Z',
        900_000,
        'In review',
        2,
        'Not computable',
      ],
    ]);
  });
});
