import { describe, expect, it } from 'vitest';
import type { CurrencyValueView } from '@/api/v2/types/period-overview';
import { formatMoney } from '@/features/plan-dashboard/model/display';
import { VALUATION_REASON_LABELS } from '@/features/ux-kit/labels/workflow-labels';
import { REPORTING_CURRENCY, USD_DIGITS, USD_RATE_DIGITS, formatCurrencyAmount, usdEntries, usdOrNotValued } from './money-format';

describe('money format (USD only, owner decision 9; whole dollars, owner 9 Dec 2026)', () => {
  it('formats USD in whole dollars', () => {
    expect(formatCurrencyAmount('8400', 'USD')).toBe('8,400 USD');
    expect(formatCurrencyAmount('1000', REPORTING_CURRENCY)).toBe('1,000 USD'); // 12.5 t downgrade × 80 USD/t
    expect(formatCurrencyAmount('13165.05', 'USD')).toBe('13,165 USD');
    expect(formatCurrencyAmount('1285.5', 'USD')).toBe('1,286 USD');
    expect(formatCurrencyAmount('-0.004', 'USD')).toBe('0 USD');
    expect(USD_DIGITS).toBe(0);
  });

  it('a rate per unit keeps up to two decimals, without trailing zeros', () => {
    expect(formatCurrencyAmount('125.45', 'USD', undefined, USD_RATE_DIGITS)).toBe('125.45 USD');
    expect(formatCurrencyAmount('80.00', 'USD', undefined, USD_RATE_DIGITS)).toBe('80 USD');
  });

  it('formats valuation totals the same way and never shows a missing amount as 0', () => {
    const usd: CurrencyValueView = { currency: 'USD', amount: '8400', status: 'valued', reasons: [] };
    const missing: CurrencyValueView = { currency: 'USD', amount: null, status: 'unvalued', reasons: ['rate_missing'] };
    expect(formatMoney(usd)).toBe('8,400 USD');
    expect(formatMoney(missing)).toBe('— USD (not valued)');
    expect(VALUATION_REASON_LABELS.currency_not_usd).toBe('Priced in a currency other than USD');
  });
});

describe('usdEntries', () => {
  it('usdEntries keeps the USD entry of a legacy IRR+USD list and shows nothing rather than IRR', () => {
    const legacy = [{ currency: 'IRR', amount: '5040000000' }, { currency: 'USD', amount: '8400' }];
    expect(usdEntries(legacy, (e) => e.currency)).toEqual([{ currency: 'USD', amount: '8400' }]);
    expect(usdEntries([legacy[0]], (e) => e.currency)).toEqual([]);
    expect(usdEntries([], (e: { currency: string }) => e.currency)).toEqual([]);
  });

  it('usdOrNotValued keeps the USD and the not-valued (no currency) groups and drops only another currency', () => {
    const totals = [{ unit: 'IRR' }, { unit: null }, { unit: 'USD' }];
    expect(usdOrNotValued(totals, (t) => t.unit)).toEqual([{ unit: null }, { unit: 'USD' }]);
    expect(usdOrNotValued([{ unit: 'IRR' }, { unit: null }], (t) => t.unit)).toEqual([{ unit: null }]);
  });
});
