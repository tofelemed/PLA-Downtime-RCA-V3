import { ReportDocument } from '../../../exports/report/report-document';
import { inReportingCurrency } from './document-parts';

const table = (rows: Array<Array<string | number | null>>) => ({
  kind: 'table' as const,
  title: 'Top 5 losses (value)',
  columns: [
    { label: 'Reason', type: 'text' as const },
    { label: 'Value', type: 'number' as const },
    { label: 'Currency', type: 'text' as const },
  ],
  rows,
});

const documentOf = (sections: ReportDocument['sections']) =>
  ({ kind: 'daily', title: 'Daily', sections }) as unknown as ReportDocument;

describe('report exports in USD, the one reporting currency (owner decision 9)', () => {
  it('keeps the USD rows and the rows without a currency; a row stored in IRR (history) is left out, never converted', () => {
    const out = inReportingCurrency(
      documentOf([
        table([
          ['Gearbox', 8400, 'USD'],
          ['Gearbox', 5_040_000_000, 'IRR'],
          ['Not valued', null, null],
        ]),
      ]),
      'USD',
    );
    expect(out.sections[0]).toMatchObject({
      rows: [
        ['Gearbox', 8400, 'USD'],
        ['Not valued', null, null],
      ],
    });
  });

  it('says when nothing was reported in USD', () => {
    const out = inReportingCurrency(
      documentOf([table([['Gearbox', 5_040_000_000, 'IRR']])]),
      'USD',
    );
    expect(out.sections[0]).toMatchObject({
      rows: [],
      note: 'Not reported in USD.',
    });
  });

  it('leaves tables without a currency column alone', () => {
    const quantity = {
      kind: 'table' as const,
      title: 'Top 5 losses (quantity)',
      columns: [{ label: 'Unit', type: 'text' as const }],
      rows: [['t']],
    };
    expect(inReportingCurrency(documentOf([quantity]), 'USD').sections[0]).toBe(
      quantity,
    );
  });
});
