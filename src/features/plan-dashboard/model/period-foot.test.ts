import { describe, expect, it } from 'vitest';
import { nextSectionOf, periodFootSummary } from './period-foot';

const facts = {
  utcStart: '2026-10-28T20:30:00.000Z',
  utcEnd: '2026-10-29T20:30:00.000Z',
  planName: 'Extruder1 HD5502 — 17 Oct 2026',
  planVersion: 1,
  run: { startedAt: '2026-10-29T07:00:00.000Z', completedAt: '2026-10-29T07:03:00.000Z' },
};

describe('period foot strip (page 10 ruling 12)', () => {
  it('says the window, the plan and its version and when it was calculated, once', () => {
    expect(periodFootSummary(facts, 'Asia/Tehran', {})).toBe('29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33');
  });

  it('owner 10.10: a period outside its plan’s window says so once, after the plan', () => {
    expect(periodFootSummary({ ...facts, outsidePlan: '17 – 18 Oct 2026' }, 'Asia/Tehran', {})).toBe('29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · outside the plan’s window (17 – 18 Oct 2026) · calculated 29 Oct 10:33');
    expect(periodFootSummary({ ...facts, outsidePlan: null }, 'Asia/Tehran', {})).not.toContain('outside');
  });

  it('owner 8 Dec 2026: a period without a plan names no plan and no plan window', () => {
    expect(periodFootSummary({ ...facts, planName: null, planVersion: null, outsidePlan: null }, 'Asia/Tehran', {})).toBe('29 Oct 2026 00:00 – 30 Oct 2026 00:00 · calculated 29 Oct 10:33');
  });

  it('across a new year both ends carry their year', () => {
    const text = periodFootSummary({ ...facts, utcStart: '2025-12-31T20:30:00.000Z', utcEnd: '2026-01-01T20:30:00.000Z', run: null }, 'Asia/Tehran', {});
    expect(text).toMatch(/^1 Jan 2026 00:00 – 2 Jan 2026 00:00 · /);
    expect(periodFootSummary({ ...facts, utcStart: '2025-12-30T20:30:00.000Z', utcEnd: '2025-12-31T20:30:00.000Z', run: null }, 'Asia/Tehran', {})).toMatch(/^31 Dec 2025 00:00 – 1 Jan 2026 00:00/);
  });

  it('in the plant calendar and digits; without a run "not calculated yet"; a running run by its start', () => {
    const persian = periodFootSummary({ ...facts, run: null }, 'Asia/Tehran', { calendar: 'persian', digits: 'persian' });
    expect(persian).toContain('۷ Aban ۱۴۰۵');
    expect(persian).toMatch(/· not calculated yet$/);
    expect(periodFootSummary({ ...facts, run: { startedAt: '2026-10-29T07:00:00.000Z', completedAt: null } }, 'Asia/Tehran', {})).toMatch(/calculated 29 Oct 10:30$/);
  });

  it('Next follows the tabs in work order, then Month close; an operator has none', () => {
    expect(nextSectionOf('', true)).toEqual({ path: 'actuals', label: 'Actuals & quality' });
    expect(nextSectionOf('actuals', true)).toEqual({ path: 'review', label: 'Review & close' });
    expect(nextSectionOf('review', true)).toEqual({ path: 'value', label: 'Value' });
    expect(nextSectionOf('value', true)).toEqual({ path: 'history', label: 'History & exports' });
    expect(nextSectionOf('history', true)).toEqual({ path: '/month-close', label: 'Month close' });
    expect(nextSectionOf('actuals', false)).toBeNull();
  });
});
