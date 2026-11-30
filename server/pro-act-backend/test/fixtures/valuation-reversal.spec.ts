import { Dec, formatDec } from '../../src/domain/actuals/decimal';
import { reconciledValuation } from '../../src/domain/valuation/reconciled-valuation';
import {
  REVERSAL_NOTE,
  REVERSED_CURRENCY_MISSING,
  REVERSED_LINE_UNVALUED,
  ReversedLineValue,
  valuesReversalsAtApprovedValue,
} from '../../src/domain/valuation/reversal-valuation';
import {
  ValuationContext,
  ValuationView,
} from '../../src/domain/valuation/valuation.types';
import { HDPE_USD_POLICY } from './valuation/hdpe-usd';

/**
 * SME R9 reversal valuation (valuation 2.8.1): an approved 10 t availability line of 1 Mar was valued at
 * 150 USD/t contribution margin = 1,500 USD and 90 USD/t standard cost = 900 USD. On 3 Mar the margin changed
 * to 200 USD/t, and 4 t of the line are found erroneous: the reversal carries −4 / 10 of the **approved** value
 * on each view (−600 USD margin, −360 USD standard cost), never the 3 Mar rate (−800 USD). The approval stored
 * before USD only (owner decision 9) also holds IRR cells; the reversal is in USD only and never carries them.
 */
const PROFILE = '11111111-1111-4111-8111-111111111111';
const MAR1 = new Date('2027-03-01T02:30:00Z');
const MAR3 = new Date('2027-03-03T02:30:00Z');
const str = (value: Dec | null) => (value === null ? null : formatDec(value));

function context(engineVersion = '2.9.0'): ValuationContext {
  return {
    engineVersion,
    policy: HDPE_USD_POLICY,
    rates: [
      {
        id: 'margin-mar3',
        version: 2,
        ownerId: PROFILE,
        basis: 'contribution_margin',
        value: '200',
        currency: 'USD',
        perUom: 't',
        from: '2027-03-02T00:00:00Z',
        to: null,
      },
    ],
  };
}

const cell = (
  view: ValuationView,
  currency: string,
  amount: string | null,
  status = 'valued',
  reason: string | null = null,
) => ({
  view,
  currency,
  amount: amount === null ? null : new Dec(amount),
  status,
  reason,
});

const APPROVED: ReversedLineValue = {
  quantity: new Dec(10),
  valuationDate: MAR1,
  cells: [
    cell('contribution_margin', 'IRR', '900000000'),
    cell('contribution_margin', 'USD', '1500'),
    cell('standard_cost', 'IRR', '540000000'),
    cell('standard_cost', 'USD', '900'),
  ],
};

function value(
  reversed: ReversedLineValue | null,
  quantity = '-4',
  engineVersion = '2.9.0',
) {
  return reconciledValuation({
    context: context(engineVersion),
    candidates: [],
    lines: [
      {
        id: 'rev-1',
        sliceId: 'slice-mar3',
        kind: 'reversal',
        quantity: new Dec(quantity),
        uom: 't',
        impactCodeId: null,
        reversed,
      },
    ],
    slices: [
      { sliceId: 'slice-mar3', profileId: PROFILE, start: MAR3, uom: 't' },
    ],
  });
}

const amounts = (result: ReturnType<typeof value>, view: ValuationView) =>
  result.lines[0].valuation.views
    .find((v) => v.view === view)
    ?.amounts.map((a) => [a.currency, str(a.amount), a.reason]);

describe('reversal valuation at the approved value (SME R9, valuation 2.8.1)', () => {
  it('a partial reversal carries −4/10 of the approved value on every view in USD, never today’s rates nor the IRR cells', () => {
    const result = value(APPROVED);
    expect(amounts(result, 'contribution_margin')).toEqual([
      ['USD', '-600', null],
    ]);
    expect(amounts(result, 'standard_cost')).toEqual([['USD', '-360', null]]);
    const margin = result.lines[0].valuation.views[0];
    expect(margin.notes).toEqual([REVERSAL_NOTE]);
    expect(margin.components).toEqual([]);
    expect(result.lines[0].valuation.valuationDate).toEqual(MAR1);
  });

  it('a full reversal carries the whole approved value with the opposite sign; the memo kind stays out of the slice loss value', () => {
    const result = value(APPROVED, '-10');
    expect(amounts(result, 'contribution_margin')).toEqual([
      ['USD', '-1500', null],
    ]);
    const total = result.totals.find(
      (t) =>
        t.kind === 'reversal' &&
        t.view === 'contribution_margin' &&
        t.currency === 'USD',
    );
    expect(str(total?.amount ?? null)).toBe('-1500');
    expect(result.totals.map((t) => t.currency)).not.toContain('IRR');
    expect(result.slices).toEqual([]);
  });

  it('an original not valued in USD, or not valued at all, keeps the reversal unvalued there', () => {
    // stored history: an approval before USD only whose USD amount had no FX rate keeps its stored reason
    const usdMissing = value({
      ...APPROVED,
      cells: [
        cell('contribution_margin', 'IRR', '900000000'),
        cell('contribution_margin', 'USD', null, 'valued', 'fx_rate_missing'),
      ],
    });
    expect(amounts(usdMissing, 'contribution_margin')).toEqual([
      ['USD', null, 'fx_rate_missing'],
    ]);
    const irrOnly = value({
      ...APPROVED,
      cells: [cell('contribution_margin', 'IRR', '900000000')],
    });
    expect(amounts(irrOnly, 'contribution_margin')).toEqual([
      ['USD', null, REVERSED_CURRENCY_MISSING],
    ]);
    const noReason = value({
      ...APPROVED,
      cells: [cell('contribution_margin', 'USD', null)],
    });
    expect(amounts(noReason, 'contribution_margin')).toEqual([
      ['USD', null, REVERSED_CURRENCY_MISSING],
    ]);
    const unvalued = value({
      ...APPROVED,
      cells: [
        cell('contribution_margin', 'USD', null, 'unvalued', 'rate_missing'),
      ],
    });
    expect(unvalued.lines[0].valuation.views[0]).toMatchObject({
      status: 'unvalued',
      reason: 'rate_missing',
    });
  });

  it('a reversed line without a stored approved valuation is unvalued on the policy views', () => {
    const result = value(null);
    expect(result.lines[0].valuation.views.map((v) => v.view)).toEqual([
      'contribution_margin',
      'standard_cost',
    ]);
    expect(
      result.lines[0].valuation.views.every(
        (v) => v.status === 'unvalued' && v.reason === REVERSED_LINE_UNVALUED,
      ),
    ).toBe(true);
  });

  it('runs frozen before 2.8.1 keep the rule they were calculated with (priced from their own context)', () => {
    expect(valuesReversalsAtApprovedValue('2.8.0')).toBe(false);
    expect(valuesReversalsAtApprovedValue('2.8.1')).toBe(true);
    expect(valuesReversalsAtApprovedValue('2.9.0')).toBe(true);
    expect(valuesReversalsAtApprovedValue('2.10.0')).toBe(true);
    expect(valuesReversalsAtApprovedValue('3.0.0')).toBe(true);
    const old = value(APPROVED, '-4', '2.8.0');
    expect(old.lines[0].valuation.views[0].notes).toBeUndefined();
    expect(amounts(old, 'contribution_margin')).toEqual([
      ['USD', '-800', null],
    ]);
  });
});
