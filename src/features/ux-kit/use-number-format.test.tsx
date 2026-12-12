import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CalendarPreferenceContext, type DigitSystem } from '@/lib/dates';
import { useNumberFormat } from './use-number-format';

const formatIn = (digits: DigitSystem) =>
  renderHook(() => useNumberFormat(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <CalendarPreferenceContext.Provider value={{ calendar: 'gregorian', digits }}>{children}</CalendarPreferenceContext.Provider>
    ),
  }).result.current;

describe('useNumberFormat', () => {
  it('formats percentages, ticks and counts in Latin digits by default', () => {
    const format = formatIn('latin');
    expect(format.percent(87.5, 1)).toBe('87.5 %');
    expect(format.percent(-12)).toBe('-12 %');
    expect(format.axis(2500)).toBe('2,500');
    expect(format.axis(0.25)).toBe('0.25');
    expect(format.number(1234)).toBe('1,234');
  });

  it('uses Persian digits and separators; "%" and the minus sign stay as they are', () => {
    const format = formatIn('persian');
    expect(format.percent(87.5, 1)).toBe('۸۷٫۵ %');
    expect(format.percent(-12)).toBe('-۱۲ %');
    expect(format.axis(2500)).toBe('۲٬۵۰۰');
    expect(format.decimal('-1234.5')).toBe('-۱٬۲۳۴٫۵');
    expect(format.text('87.5 %')).toBe('۸۷٫۵ %');
  });

  it('no needless decimals: trailing zeros dropped, percentages at most 1 decimal', () => {
    const format = formatIn('latin');
    expect(format.decimal('3696.00')).toBe('3,696');
    expect(format.decimal('12.50')).toBe('12.5');
    expect(format.percent(87.46, 2)).toBe('87.5 %');
    expect(format.percent(50, 1)).toBe('50 %');
  });

  it('zeroAsDash: an exact zero reads "—" in a breakdown, in either digit system', () => {
    expect(formatIn('latin').decimal('0.00', 2, { zeroAsDash: true })).toBe('—');
    expect(formatIn('persian').number(0, 0, { zeroAsDash: true })).toBe('—');
    expect(formatIn('persian').decimal('0.00', 2)).toBe('۰');
  });

  it('shows "—" for absent values', () => {
    const format = formatIn('persian');
    expect(format.percent(null)).toBe('—');
    expect(format.number(undefined)).toBe('—');
    expect(format.decimal(null)).toBe('—');
  });
});
