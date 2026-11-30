import { ExportLabels, lacksPlantZone } from './export-labels';

const labels = (plantTimezone: string | null): ExportLabels => ({
  requestedByName: null,
  plantTimezone,
  reasonCodes: {},
});

describe('lacksPlantZone (Task 1.4, A17b: no UTC-labelled export)', () => {
  it('a period or loss-line job pinned without a plant zone lacks one; with a zone it does not', () => {
    expect(
      lacksPlantZone({ reportType: 'period_summary', labels: labels(null) }),
    ).toBe(true);
    expect(
      lacksPlantZone({ reportType: 'loss_lines', labels: labels(null) }),
    ).toBe(true);
    expect(lacksPlantZone({ reportType: 'rca_case', labels: null })).toBe(true);
    expect(
      lacksPlantZone({
        reportType: 'period_summary',
        labels: labels('Asia/Tehran'),
      }),
    ).toBe(false);
  });

  it('an operating report pins its own presentation and no labels, so it is never refused here', () => {
    expect(lacksPlantZone({ reportType: 'ops_report', labels: null })).toBe(
      false,
    );
  });
});
