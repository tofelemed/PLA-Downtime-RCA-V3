import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CalendarPreferenceContext, type CalendarPreference } from '@/lib/dates';

vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { useRcaFormat } = await import('./use-rca-format');

const formatWith = (preference?: CalendarPreference) => {
  const wrapper = ({ children }: { children: ReactNode }) =>
    preference ? <CalendarPreferenceContext.Provider value={preference}>{children}</CalendarPreferenceContext.Provider> : <>{children}</>;
  return renderHook(() => useRcaFormat(), { wrapper }).result.current;
};

/** Page 18 ruling 13: the short plant form, with the year only when the date is not in the current plant year. */
describe('useRcaFormat short forms', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-13T08:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('a day of this plant year: "30 Nov"; of another year: "30 Nov 2025"', () => {
    const { shortDay } = formatWith();
    expect(shortDay('2026-11-30')).toBe('30\u00a0Nov');
    expect(shortDay('2025-11-30')).toBe('30\u00a0Nov\u00a02025');
  });

  it('an instant reads as its plant day, never the UTC day', () => {
    const { shortDay } = formatWith();
    expect(shortDay('2026-10-17T21:00:00Z')).toBe('18\u00a0Oct');
  });

  it('no value is a dash', () => {
    const { shortDay, shortDateTime } = formatWith();
    expect(shortDay(null)).toBe('—');
    expect(shortDateTime(undefined)).toBe('—');
  });

  it('a date-time on the plant clock, with the year outside this plant year', () => {
    const { shortDateTime } = formatWith();
    expect(shortDateTime('2026-10-17T04:30:00Z')).toBe('17\u00a0Oct\u00a008:00');
    expect(shortDateTime('2025-10-17T04:30:00Z')).toBe('17\u00a0Oct\u00a02025\u00a008:00');
  });

  it('the Persian calendar and digits follow the preference, the year by the plant calendar', () => {
    const { shortDay, shortDateTime } = formatWith({ calendar: 'persian', digits: 'persian' });
    expect(shortDay('2026-11-30')).toBe('۹\u00a0Azar');
    expect(shortDateTime('2026-10-17T04:30:00Z')).toBe('۲۵\u00a0Mehr\u00a0۰۸:۰۰');
    // 10 March 2026 is still Persian year 1404, while today (13 Nov 2026) is in 1405
    expect(formatWith({ calendar: 'persian', digits: 'latin' }).shortDay('2026-03-10')).toMatch(/\s1404$/);
    expect(formatWith().shortDay('2026-03-10')).toBe('10\u00a0Mar');
  });
});
