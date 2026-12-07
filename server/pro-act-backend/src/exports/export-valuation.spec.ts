import { EXTRUDER1_STOP_MARGIN_USD } from '../../test/fixtures/valuation/hdpe-usd';
import { UNVALUED } from '../reconciliation/period-approval-event';
import {
  ReviewedValuation,
  ReviewedValueTotal,
} from '../reconciliation/reviewed-valuation';
import {
  lineValuationCells,
  presentMoney,
  sliceValuationCells,
  unvaluedCells,
  VALUATION_COLUMNS,
} from './export-valuation';

function total(
  currency: string,
  amount: string | null,
  extra: Partial<ReviewedValueTotal> = {},
): ReviewedValueTotal {
  return {
    sliceId: 'slice-1',
    view: 'contribution_margin',
    currency,
    amount,
    nativeAmount: amount ?? '0',
    status: 'valued',
    reasons: [],
    unvaluedQuantity: '0',
    unvaluedSeconds: '0',
    valuedLines: 1,
    unvaluedLines: 0,
    fxMissingLines: 0,
    fxRateIds: [],
    ...extra,
  };
}

function reviewed(input: {
  currencies: string[];
  slices: ReviewedValueTotal[];
  lines?: ReviewedValuation['lines'];
}): ReviewedValuation {
  return {
    engineVersion: '3.0.0',
    policyId: 'policy-hdpe-4',
    policyVersion: 4,
    approved: true,
    defaultView: 'contribution_margin',
    currencies: input.currencies,
    timeBasisRule: 'exclusive',
    fxPolicy: 'none',
    lines: input.lines ?? [],
    slices: input.slices,
  };
}

describe('export valuation cells (2.7: one USD value column)', () => {
  it('a period row has one USD value: 8400.00 for the 56 t Extruder1 stop at 150 USD/t', () => {
    expect(VALUATION_COLUMNS).toEqual([
      'valuation_view',
      'value_usd',
      'valuation_status',
      'valuation_reason',
    ]);
    expect(
      sliceValuationCells(
        reviewed({
          currencies: ['USD'],
          slices: [total('USD', EXTRUDER1_STOP_MARGIN_USD)],
        }),
        'slice-1',
      ),
    ).toEqual(['contribution_margin', '8400.00', 'valued', null]);
  });

  it('a snapshot approved before USD-only (IRR first, IRR unvalued) exports only its USD value, status and reason', () => {
    const legacy = reviewed({
      currencies: ['IRR', 'USD'],
      slices: [
        total('IRR', null, {
          status: 'unvalued',
          reasons: ['fx_rate_missing'],
        }),
        total('USD', EXTRUDER1_STOP_MARGIN_USD),
      ],
    });
    expect(sliceValuationCells(legacy, 'slice-1')).toEqual([
      'contribution_margin',
      '8400.00',
      'valued',
      null,
    ]);
  });

  it('a snapshot without valuation gives an empty value and the unvalued status', () => {
    expect(unvaluedCells()).toEqual([
      null,
      null,
      UNVALUED.status,
      UNVALUED.reason,
    ]);
    expect(sliceValuationCells(undefined, 'slice-1')).toEqual(unvaluedCells());
  });

  it('a loss line exports its USD amount only; an IRR amount and its reason are dropped', () => {
    const view = {
      view: 'contribution_margin',
      status: 'valued',
      reason: null,
      rateVersionIds: ['rate-1'],
      amounts: [
        {
          currency: 'IRR',
          amount: null,
          reason: 'fx_rate_missing',
          fxRateIds: [],
        },
        {
          currency: 'USD',
          amount: EXTRUDER1_STOP_MARGIN_USD,
          reason: null,
          fxRateIds: [],
        },
      ],
    };
    const legacy = reviewed({
      currencies: ['IRR', 'USD'],
      slices: [],
      lines: [
        {
          source: 'candidate',
          id: 'line-1',
          sliceId: 'slice-1',
          kind: 'availability',
          quantity: '56',
          views: [view],
        },
      ],
    });
    expect(
      lineValuationCells(legacy, { source: 'candidate', id: 'line-1' }),
    ).toEqual(['contribution_margin', '8400.00', 'valued', null]);
    expect(
      lineValuationCells(legacy, { source: 'line', id: 'missing' }),
    ).toEqual(['contribution_margin', null, 'unvalued', 'not_valued']);
  });
});

describe('export valuation cells: an IRR-only legacy snapshot (2.7 review)', () => {
  it('a period row whose stored totals are IRR only is unvalued with reason not_valued, like the PDF', () => {
    const irrOnly = reviewed({
      currencies: ['IRR'],
      slices: [total('IRR', '5040000000')],
    });
    expect(sliceValuationCells(irrOnly, 'slice-1')).toEqual([
      'contribution_margin',
      null,
      'unvalued',
      'not_valued',
    ]);
  });

  it('a period row with no stored total in the default view keeps its valued, empty cells', () => {
    expect(
      sliceValuationCells(
        reviewed({ currencies: ['USD'], slices: [] }),
        'slice-1',
      ),
    ).toEqual(['contribution_margin', null, 'valued', null]);
  });

  it('a loss line whose stored amounts are IRR only is unvalued with reason not_valued', () => {
    const irrOnly = reviewed({
      currencies: ['IRR'],
      slices: [],
      lines: [
        {
          source: 'line',
          id: 'line-2',
          sliceId: 'slice-1',
          kind: 'availability',
          quantity: '56',
          views: [
            {
              view: 'contribution_margin',
              status: 'valued',
              reason: null,
              rateVersionIds: ['rate-1'],
              amounts: [
                {
                  currency: 'IRR',
                  amount: '5040000000',
                  reason: null,
                  fxRateIds: [],
                },
              ],
            },
          ],
        },
      ],
    });
    expect(
      lineValuationCells(irrOnly, { source: 'line', id: 'line-2' }),
    ).toEqual(['contribution_margin', null, 'unvalued', 'not_valued']);
  });
});

describe('presentMoney (USD, 2 decimals, half-even)', () => {
  it('rounds a stored 8-dp USD amount half-even to cents', () => {
    expect(presentMoney('1234.5')).toBe('1234.50');
    expect(presentMoney('0.125')).toBe('0.12');
    expect(presentMoney('0.135')).toBe('0.14');
    expect(presentMoney('300')).toBe('300.00');
    expect(presentMoney('8400.00000000')).toBe('8400.00');
    expect(presentMoney('-7.125')).toBe('-7.12');
  });

  it('null stays empty', () => {
    expect(presentMoney(null)).toBeNull();
  });
});
