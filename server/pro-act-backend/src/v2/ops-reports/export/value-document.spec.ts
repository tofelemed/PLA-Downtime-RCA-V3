import { ForbiddenException } from '@nestjs/common';
import { createValidationPipe } from '../../../common/validation/validation-pipe.factory';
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
import { VALUE_REPORT, ValueExportQueryDto } from './value-document';

jest.mock('../../reports/report-scope', () => ({
  resolveReportScope: jest.fn(),
}));

beforeEach(() => {
  jest.mocked(resolveReportScope).mockResolvedValue(REPORT_SCOPE);
});

describe('Loss value export (value)', () => {
  const usd = (
    amount: string | null,
    status = 'valued',
    reasons: string[] = [],
  ) => ({
    currency: 'USD',
    amount,
    status,
    reasons,
  });
  const units = {
    label: 'Commercial opportunity (contribution margin)',
    groups: [
      { key: UNIT_A, currencies: [usd('100.00')] },
      { key: UNIT_B, currencies: [usd('900.50', 'mixed', ['rate_missing'])] },
    ],
    total: {
      key: 'total',
      currencies: [usd('1000.50', 'mixed', ['rate_missing'])],
    },
    components: null,
  };
  const components = {
    label: 'Economic impact',
    groups: [],
    total: { key: 'total', currencies: [usd('80.00')] },
    components: [
      {
        key: 'lost_contribution',
        currencies: [usd('80.00')],
        quantities: [{ uom: 't', quantity: '4' }],
      },
      {
        key: 'unvalued',
        currencies: [usd(null, 'unvalued', ['demand_status_missing'])],
        quantities: [
          { uom: 't', quantity: '2' },
          { uom: 'h', quantity: '1.5' },
        ],
      },
    ],
  };
  const query = () =>
    Object.assign(new ValueExportQueryDto(), windowQuery(), {
      productIds: ['00000000-0000-4000-8000-0000000000p1'],
      ledger: 'capacity' as const,
    });

  async function built() {
    const value = {
      lossValue: jest
        .fn()
        .mockImplementation((_ctx: unknown, q: { groupBy: string }) =>
          Promise.resolve(envelope(q.groupBy === 'unit' ? units : components)),
        ),
    };
    const result = await VALUE_REPORT.build(inputOf(query(), { value }));
    return { result, value };
  }

  it('is refused (403 MONEY_NOT_VISIBLE) for a requester who may not see money, before any read', async () => {
    const value = { lossValue: jest.fn() };
    await expect(
      VALUE_REPORT.build(inputOf(query(), { value }, false)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(value.lossValue).not.toHaveBeenCalled();
  });

  it('reads the page views: margin by unit and economic impact by component, with products and ledger', async () => {
    const { value } = await built();
    const asked = value.lossValue.mock.calls.map((call: unknown[]) => call[1]);
    expect(asked).toEqual([
      expect.objectContaining({
        groupBy: 'unit',
        metric: 'margin',
        ledger: 'capacity',
        productIds: ['00000000-0000-4000-8000-0000000000p1'],
      }),
      expect.objectContaining({
        groupBy: 'component',
        metric: 'economic_impact',
        ledger: 'capacity',
      }),
    ]);
  });

  it('prints the units by name, largest first, then the server total', async () => {
    const { result } = await built();
    const table = tableTitled(
      result.document.sections,
      'Loss value · Commercial opportunity (contribution margin) · capacity ledger',
    );
    expect(table.rows).toEqual([
      [
        'Reactor B',
        '900.50',
        'USD',
        'Partly valued · No approved valuation rate',
      ],
      ['Reactor A', '100.00', 'USD', ''],
      [
        'Total (2 units)',
        '1000.50',
        'USD',
        'Partly valued · No approved valuation rate',
      ],
    ]);
    expect(result.document.money).toBe(true);
  });

  it('prints the components in the page words; the "Not valued" part keeps its reasons, not a figure', async () => {
    const { result } = await built();
    const table = tableTitled(
      result.document.sections,
      'Economic impact by component · capacity ledger',
    );
    expect(table.rows).toEqual([
      ['Lost contribution (sales forgone)', '80.00', 'USD', '4', 't', ''],
      [
        'Not valued',
        null,
        'USD',
        '2',
        't',
        'Not valued · No approved demand status for the product (lost sale unknown)',
      ],
      ['', null, null, '1.5', 'h', ''],
      ['Total (2 components)', '80.00', 'USD', null, null, ''],
    ]);
  });
});

describe('the export query of the loss value report', () => {
  const pipe = createValidationPipe();
  const validate = (raw: Record<string, unknown>) =>
    pipe.transform(raw, { type: 'query', metatype: ValueExportQueryDto });
  const window = {
    from: '2026-11-01T00:00:00Z',
    to: '2026-11-03T00:00:00Z',
  };

  it('takes the window, units, approvedOnly, products and ledger', async () => {
    await expect(
      validate({
        ...window,
        unitIds: UNIT_A,
        approvedOnly: 'true',
        productIds: UNIT_B,
        ledger: 'plan',
      }),
    ).resolves.toMatchObject({
      unitIds: [UNIT_A],
      productIds: [UNIT_B],
      ledger: 'plan',
    });
  });

  it('refuses groupBy and metric (the export prints the page views)', async () => {
    await expect(validate({ ...window, groupBy: 'unit' })).rejects.toThrow();
    await expect(validate({ ...window, metric: 'margin' })).rejects.toThrow();
  });
});
