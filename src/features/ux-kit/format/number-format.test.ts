import { describe, expect, it } from 'vitest';
import { formatCount, formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { formatCurrencyAmount } from '@/features/ux-kit/format/money-format';
import { formatMoney, formatRatioPercent } from '@/features/plan-dashboard/model/display';
import { formatDecimal, formatNumber, isExactZero, parseDecimalInput } from './decimal';
import { QUANTITY_DIGITS, formatQuantity } from './units';

describe('formatDecimal in the plant digits', () => {
  it('formats API decimal strings with Latin digits and separators by default', () => {
    expect(formatDecimal('12345.678')).toBe('12,345.68');
    expect(formatDecimal('-1234567.5', 0)).toBe('-1,234,568');
    expect(formatDecimal('0.004', 2)).toBe('0');
  });

  it('uses Persian digits with ٫ and ٬ when the plant shows Persian digits', () => {
    expect(formatDecimal('12345.678', 2, 'persian')).toBe('۱۲٬۳۴۵٫۶۸');
    expect(formatDecimal('-1234567.5', 0, 'persian')).toBe('-۱٬۲۳۴٬۵۶۸');
    expect(formatDecimal('7', 2, 'persian')).toBe('۷');
    expect(formatDecimal('12.50', 2, 'persian')).toBe('۱۲٫۵');
  });

  it('shows "—" for an absent value in either digit system', () => {
    expect(formatDecimal(null, 2, 'persian')).toBe('—');
    expect(formatDecimal(undefined)).toBe('—');
    expect(formatDecimal('  ', 2, 'persian')).toBe('—');
    expect(formatNumber(null, 0, 'persian')).toBe('—');
    expect(formatNumber(Number.NaN)).toBe('—');
  });

  it('formats JS numbers (counts, chart ticks) without the browser locale', () => {
    expect(formatNumber(1234)).toBe('1,234');
    expect(formatNumber(1234, 0, 'persian')).toBe('۱٬۲۳۴');
    expect(formatNumber(-2.5, 1, 'persian')).toBe('-۲٫۵');
  });
});

describe('no needless decimals on display (owner 9 Dec 2026)', () => {
  it('drops trailing fraction zeros after rounding', () => {
    expect(formatDecimal('3696.00')).toBe('3,696');
    expect(formatDecimal('12.50')).toBe('12.5');
    expect(formatDecimal('336.004')).toBe('336');
    expect(formatDecimal('0.16')).toBe('0.16');
    expect(formatDecimal('-0.001')).toBe('0');
    expect(formatNumber(2.5, 2)).toBe('2.5');
  });

  it('shows tonnes with at most 1 decimal', () => {
    expect(QUANTITY_DIGITS).toBe(1);
    expect(formatQuantity('5.00', 't')).toBe('5 t');
    expect(formatQuantity('3696.04', 't')).toBe('3,696 t');
    expect(formatQuantity('1392.46', 't')).toBe('1,392.5 t');
    expect(formatQuantity('1392.46', 't', QUANTITY_DIGITS, 'persian')).toBe('۱٬۳۹۲٫۵ t');
  });

  it('opt-in for breakdown tables: an exact zero reads "—", a rounded-away small value does not', () => {
    expect(formatDecimal('0.00', 2, undefined, { zeroAsDash: true })).toBe('—');
    expect(formatDecimal('-0', 2, 'persian', { zeroAsDash: true })).toBe('—');
    expect(formatDecimal('0.004', 2, undefined, { zeroAsDash: true })).toBe('0');
    expect(formatDecimal('0.00', 2)).toBe('0');
    expect(formatNumber(0, 0, undefined, { zeroAsDash: true })).toBe('—');
    expect(isExactZero('000.000')).toBe(true);
    expect(isExactZero('0.001')).toBe(false);
  });
});

describe('feature number helpers follow the digits', () => {
  it('counts, ratios and percentages', () => {
    expect(formatCount('1234.0000000000', 'persian')).toBe('۱٬۲۳۴');
    expect(formatRatio('0.875', 1, 'persian')).toBe('۸۷٫۵ %');
    expect(formatRatio('0.875')).toBe('87.5 %');
    expect(formatRatio('0.5')).toBe('50 %');
    expect(formatRatioPercent('0.875', 'persian')).toBe('۸۷٫۵ %');
    expect(formatRatio(null, 1, 'persian')).toBe('—');
  });

  it('money keeps the currency code as an identifier and shows whole dollars', () => {
    expect(formatCurrencyAmount('1234567.5', 'USD', 'persian')).toBe('۱٬۲۳۴٬۵۶۸ USD');
    expect(formatCurrencyAmount('13165.05', 'USD')).toBe('13,165 USD');
    expect(formatMoney({ amount: '-1234.5', currency: 'USD', status: 'valued', reasons: [] }, 'persian')).toBe('-۱٬۲۳۵ USD');
  });
});

describe('parseDecimalInput', () => {
  it('stays Latin and accepts Persian digits typed by the user', () => {
    expect(parseDecimalInput('1,234.5')).toEqual({ value: '1234.5', error: null });
    expect(parseDecimalInput('۱٬۲۳۴٫۵')).toEqual({ value: '1234.5', error: null });
    expect(parseDecimalInput('۱۲.۵')).toEqual({ value: '12.5', error: null });
  });

  it('an input keeps the canonical string: trailing zeros typed by the user are not dropped', () => {
    expect(parseDecimalInput('5.00')).toEqual({ value: '5.00', error: null });
  });
});
