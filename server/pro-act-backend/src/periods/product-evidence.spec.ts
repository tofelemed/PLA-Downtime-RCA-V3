import { ProductEvidence, runningProductSpans } from './product-evidence';

const at = (iso: string) => new Date(iso);
const DAY = {
  from: at('2026-11-03T02:30:00Z'),
  to: at('2026-11-03T14:30:00Z'),
};
const change = (
  iso: string,
  productId: string,
  eventId = 'GC',
): ProductEvidence => ({
  at: at(iso),
  productId,
  source: 'grade_transition',
  eventId,
});

/** 5.3b (P03): the running product of a window from grade transitions and the PLA message. */
describe('runningProductSpans', () => {
  it('no evidence: the whole window on the fallback, no evidence source', () => {
    expect(runningProductSpans(DAY, [], 'p-hd')).toEqual([
      { ...DAY, productId: 'p-hd', source: null },
    ]);
  });

  it('a change inside the window cuts it at the transition start', () => {
    expect(
      runningProductSpans(DAY, [change('2026-11-03T06:30:00Z', 'p-tb')], null),
    ).toEqual([
      {
        from: DAY.from,
        to: at('2026-11-03T06:30:00Z'),
        productId: null,
        source: null,
      },
      {
        from: at('2026-11-03T06:30:00Z'),
        to: DAY.to,
        productId: 'p-tb',
        source: 'evidence_transition',
      },
    ]);
  });

  it('a change before the window carries in; changes after the window are ignored', () => {
    expect(
      runningProductSpans(
        DAY,
        [
          change('2026-11-03T01:30:00Z', 'p-tb'),
          change('2026-11-03T15:00:00Z', 'p-hd', 'GC2'),
        ],
        'p-hd',
      ),
    ).toEqual([{ ...DAY, productId: 'p-tb', source: 'evidence_transition' }]);
  });

  it('a change back to the carried product merges nothing it should not; two changes give three spans', () => {
    const spans = runningProductSpans(
      DAY,
      [
        change('2026-11-03T04:30:00Z', 'p-tb'),
        change('2026-11-03T08:30:00Z', 'p-hd', 'GC2'),
      ],
      null,
    );
    expect(spans.map((s) => s.productId)).toEqual([null, 'p-tb', 'p-hd']);
  });

  it('a declared payload covers the whole window and wins', () => {
    const declared: ProductEvidence = {
      at: DAY.from,
      productId: 'p-tb',
      source: 'declared_payload',
      eventId: 'PLA',
    };
    expect(
      runningProductSpans(
        DAY,
        [change('2026-11-03T06:30:00Z', 'p-hd'), declared],
        'p-hd',
      ),
    ).toEqual([{ ...DAY, productId: 'p-tb', source: 'evidence_declared' }]);
  });
});
