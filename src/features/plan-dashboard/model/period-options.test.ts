import { describe, expect, it } from 'vitest';
import { isOutsidePlan, NEIGHBOUR_TEXT, neighbourName, noNeighbourText, periodListWindow, periodSwitchHref } from './period-options';

describe('period selector and steppers (page 10 rulings 2, 3)', () => {
  it('a period switch keeps the section and every query parameter', () => {
    expect(periodSwitchHref('plan1', 'p28', 'history', '?view=approved&ledger=capacity&origin=queue')).toBe('/plans/plan1/periods/p28/history?view=approved&ledger=capacity&origin=queue');
    expect(periodSwitchHref('plan1', 'p28', '', new URLSearchParams('ledger=plan'))).toBe('/plans/plan1/periods/p28?ledger=plan');
    expect(periodSwitchHref('plan1', 'p28', 'actuals', '')).toBe('/plans/plan1/periods/p28/actuals');
  });

  it('names a step by its direction and target; without a target the direction alone', () => {
    expect(neighbourName('newer', '30 Oct · Day')).toBe('Newer period: 30 Oct · Day');
    expect(neighbourName('older', '28 Oct · Day')).toBe('Older period: 28 Oct · Day');
    expect(neighbourName('newer', null)).toBe('Newer period');
  });

  it('says why a step is not possible, without a time limit that the query does not have', () => {
    expect(NEIGHBOUR_TEXT.newer.none).toBe('No newer period of this unit in the plan');
    expect(NEIGHBOUR_TEXT.older.none).toBe('No older period of this unit in the plan');
    expect(JSON.stringify(NEIGHBOUR_TEXT)).not.toMatch(/7 days/);
  });

  it('owner 10.10: a period outside its plan’s window reads the unit’s periods with no plan bound; inside, the plan window', () => {
    const plan = { from: '2026-10-17T02:30:00.000Z', to: '2026-10-18T02:30:00.000Z' };
    const after = { utcStart: '2026-10-28T20:30:00.000Z', utcEnd: '2026-10-29T20:30:00.000Z' };
    const before = { utcStart: '2026-10-16T14:30:00.000Z', utcEnd: '2026-10-17T02:30:00.000Z' };
    const inside = { utcStart: '2026-10-17T02:30:00.000Z', utcEnd: '2026-10-17T14:30:00.000Z' };
    const across = { utcStart: '2026-10-16T20:30:00.000Z', utcEnd: '2026-10-17T08:30:00.000Z' };
    expect([isOutsidePlan(after, plan), isOutsidePlan(before, plan), isOutsidePlan(inside, plan), isOutsidePlan(across, plan)]).toEqual([true, true, false, false]);
    expect(periodListWindow(plan, after)).toEqual({ from: null, to: null });
    expect(periodListWindow(plan, before)).toEqual({ from: null, to: null });
    expect(periodListWindow(plan, inside)).toEqual(plan);
  });

  it('without a plan bound a missing step says so without the plan', () => {
    expect(noNeighbourText('newer', true)).toBe('No newer period of this unit in the plan');
    expect(noNeighbourText('older', false)).toBe('No older period of this unit');
  });
});
