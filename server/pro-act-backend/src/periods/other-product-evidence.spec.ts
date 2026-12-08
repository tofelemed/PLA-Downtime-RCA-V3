import { Dec } from '../domain/actuals/decimal';
import { PeriodInputs, PeriodLotDisposition } from './actuals-inputs.loader';
import { otherProductFindings } from './other-product-evidence';

const lot = (id: string, productId: string): PeriodLotDisposition => ({
  id,
  start: new Date('2026-11-03T06:30:00Z'),
  end: new Date('2026-11-03T08:30:00Z'),
  dispositionClass: 'wide_spec',
  quantity: new Dec('3'),
  uom: 't',
  remeasured: false,
  productId,
});

const inputs = (over: Partial<PeriodInputs>): PeriodInputs => ({
  events: [],
  stops: [],
  signals: [],
  adjustments: [],
  reportLines: [],
  ...over,
});

/** 5.3b (P03): other-product evidence in a period is flagged, not dropped in silence. */
describe('otherProductFindings', () => {
  it('a TRAIN-B lot in a period whose only slice is HD5502 raises other_product_evidence, not silence', () => {
    expect(
      otherProductFindings(
        ['p-hd5502'],
        inputs({ dispositions: [lot('L1', 'p-train-b')] }),
      ),
    ).toEqual([
      {
        code: 'other_product_evidence',
        severity: 'info',
        detail: { kind: 'disposition', productId: 'p-train-b', count: 1 },
      },
    ]);
  });

  it('evidence of the slices’ own products raises nothing; counts add up per product', () => {
    const lots = [
      lot('L1', 'p-hd5502'),
      lot('L2', 'p-train-b'),
      lot('L3', 'p-train-b'),
    ];
    expect(
      otherProductFindings(['p-hd5502'], inputs({ dispositions: lots })),
    ).toEqual([
      expect.objectContaining({
        detail: { kind: 'disposition', productId: 'p-train-b', count: 2 },
      }),
    ]);
    expect(
      otherProductFindings(
        ['p-hd5502', 'p-train-b'],
        inputs({ dispositions: lots }),
      ),
    ).toEqual([]);
  });

  it('a report line of another product is flagged as report_line', () => {
    const line = {
      productId: 'p-train-b',
      unitId: 'u1',
    } as PeriodInputs['reportLines'][number];
    expect(
      otherProductFindings(['p-hd5502'], inputs({ reportLines: [line] })),
    ).toEqual([
      expect.objectContaining({
        detail: { kind: 'report_line', productId: 'p-train-b', count: 1 },
      }),
    ]);
  });
});
