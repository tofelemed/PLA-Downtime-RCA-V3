import { resolveReportScope } from '../../reports/report-scope';
import {
  envelope,
  inputOf,
  REPORT_SCOPE,
  tableTitled,
  UNIT_A,
  UNIT_B,
  windowQuery,
} from '../../../../test/support/report-export-input';
import { PRODUCTION_REPORT } from './production-document';
import { RECONCILIATION_REPORT } from './reconciliation-document';
import { REPORT_KINDS } from './report-kinds';
import { VALUE_REPORT } from './value-document';

jest.mock('../../reports/report-scope', () => ({
  resolveReportScope: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(resolveReportScope).mockResolvedValue(REPORT_SCOPE);
});

const kpi = (
  metric: string,
  value: string | null,
  reason: string | null = null,
) => ({
  metric,
  value,
  reason,
});

describe('the Reports page views without an export until now', () => {
  it('are exportable kinds', () => {
    expect(REPORT_KINDS.production).toBe(PRODUCTION_REPORT);
    expect(REPORT_KINDS.reconciliation).toBe(RECONCILIATION_REPORT);
    expect(REPORT_KINDS.value).toBe(VALUE_REPORT);
  });
});

describe('OEE and downtime export (production)', () => {
  const oee = {
    label: 'Operational OEE (ISO 22400)',
    readingsLabel: null,
    total: [
      kpi('quality', '0.99'),
      kpi('oee', '0.8'),
      kpi('performance', '0.9'),
      kpi('availability', '0.9'),
    ],
    groups: [
      {
        key: '2026-11-01',
        metrics: [
          kpi('oee', '0.8'),
          kpi('availability', '0.9'),
          kpi('performance', '0.9'),
          kpi('quality', '0.99'),
        ],
      },
      {
        key: '2026-11-02',
        metrics: ['oee', 'availability', 'performance', 'quality'].map((m) =>
          kpi(m, null, 'no_slices'),
        ),
        noApprovedPlan: false,
      },
      { key: '2026-11-03', metrics: [], noApprovedPlan: true },
    ],
  };
  const downtime = {
    groups: [
      {
        key: 'r1',
        label: 'Extruder trip',
        value: '7200',
        share: '0.8',
        periods: 3,
      },
      { key: null, label: null, value: '1800', share: '0.2', periods: 1 },
    ],
  };

  async function built() {
    const kpiService = {
      oee: jest.fn().mockResolvedValue(envelope(oee, true)),
      downtime: jest.fn().mockResolvedValue(envelope(downtime)),
    };
    const result = await PRODUCTION_REPORT.build(
      inputOf(windowQuery(), { kpi: kpiService }),
    );
    return { result, kpiService };
  }

  it('reads OEE per day (operational) and downtime by reason over the same window', async () => {
    const { kpiService } = await built();
    expect(kpiService.oee).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        from: '2026-11-01T00:00:00Z',
        groupBy: 'day',
        policy: 'operational',
      }),
    );
    expect(kpiService.downtime).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        from: '2026-11-01T00:00:00Z',
        groupBy: 'reason',
      }),
    );
  });

  it('prints OEE per plant date in the page column order, with the no-plan and unavailable notes', async () => {
    const { result } = await built();
    const table = tableTitled(
      result.document.sections,
      'Operational OEE (ISO 22400) by day',
    );
    expect(table.columns.map((c) => c.label)).toEqual([
      'Plant date',
      'OEE',
      'Availability',
      'Performance',
      'Quality',
      'Note',
    ]);
    expect(table.rows).toEqual([
      ['2026-11-01', '0.8', '0.9', '0.9', '0.99', ''],
      ['2026-11-02', null, null, null, null, 'Not available: no slices'],
      [
        '2026-11-03',
        null,
        null,
        null,
        null,
        'No approved plan or declared target',
      ],
    ]);
  });

  it('prints downtime by reason in server order; an uncoded reason reads "Not coded"', async () => {
    const { result } = await built();
    const table = tableTitled(result.document.sections, 'Downtime by reason');
    expect(table.rows).toEqual([
      ['Extruder trip', '7200', '0.8', 3],
      ['Not coded', '1800', '0.2', 1],
    ]);
  });

  it('stamps provisional figures and scopes the job to the report units', async () => {
    const { result } = await built();
    expect(result.document).toMatchObject({
      kind: 'production',
      provisional: true,
      unapprovedPeriods: 2,
      units: ['Reactor A', 'Reactor B'],
    });
    expect(result.unitIds).toEqual([UNIT_A, UNIT_B]);
  });
});
