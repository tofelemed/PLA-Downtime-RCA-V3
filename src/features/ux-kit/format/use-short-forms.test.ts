import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useShortForms } from './use-short-forms';

const NBSP = '\u00a0';

/** UI review 58.5 / 59.3: a short date and a short date and time never split at a line end. */
describe('useShortForms', () => {
  it('joins day, month and time with no-break spaces', () => {
    const { result } = renderHook(() => useShortForms('Asia/Tehran'));
    const text = result.current.shortDateTime('2026-10-18T12:29:00.000Z');
    expect(text).toBe(`18${NBSP}Oct${NBSP}15:59`);
    expect(text).not.toContain(' ');
    expect(result.current.shortDay('2026-10-30')).toBe(`30${NBSP}Oct`);
  });

  it('keeps the year with its date outside the plant year', () => {
    const { result } = renderHook(() => useShortForms('Asia/Tehran'));
    expect(result.current.shortDateTime('2020-03-01T08:00:00.000Z')).toBe(`1${NBSP}Mar${NBSP}2020${NBSP}11:30`);
  });

  it('a span across days may break only around its dash; one day keeps the end time joined', () => {
    const { result } = renderHook(() => useShortForms('Asia/Tehran'));
    expect(result.current.shortSpan('2026-11-13T19:30:00.000Z', '2026-11-14T06:30:00.000Z')).toBe(`13${NBSP}Nov${NBSP}23:00 – 14${NBSP}Nov${NBSP}10:00`);
    expect(result.current.shortSpan('2026-11-14T04:30:00.000Z', '2026-11-14T05:30:00.000Z')).toBe(`14${NBSP}Nov${NBSP}08:00–09:00`);
  });

  it('an absent value stays the dash', () => {
    const { result } = renderHook(() => useShortForms('Asia/Tehran'));
    expect(result.current.shortDateTime(null)).toBe('—');
  });
});
