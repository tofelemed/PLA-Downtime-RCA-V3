import { describe, expect, it } from 'vitest';
import { gridSearchOf, periodExits } from './period-exits';

describe('period page exits at the band end (page 10 ruling 6)', () => {
  it('opened from an event: back to the event first (main), then the grid for analysis roles', () => {
    expect(periodExits({ state: { listSearch: '/events/e1' }, canViewAnalysis: true, planId: 'plan1' })).toEqual([
      { to: '/events/e1', label: 'Back to the event', main: true },
      { to: '/plans/plan1', label: 'Period accounting', main: false },
    ]);
  });

  it('otherwise the grid is the main exit, with the grid filters it was opened with', () => {
    expect(periodExits({ state: { gridSearch: '?residual=above' }, canViewAnalysis: true, planId: 'plan1' })).toEqual([{ to: '/plans/plan1?residual=above', label: 'Period accounting', main: true }]);
    expect(periodExits({ state: null, canViewAnalysis: true, planId: 'plan1' })).toEqual([{ to: '/plans/plan1', label: 'Period accounting', main: true }]);
  });

  it('an operator reaches no grid: Events, or back to the event it came from', () => {
    expect(periodExits({ state: null, canViewAnalysis: false, planId: 'plan1' })).toEqual([{ to: '/events', label: 'Events', main: true }]);
    expect(periodExits({ state: { listSearch: '/events/e1' }, canViewAnalysis: false, planId: 'plan1' })).toEqual([{ to: '/events/e1', label: 'Back to the event', main: true }]);
  });

  it('only the first exit is the main one', () => {
    const exits = periodExits({ state: { listSearch: '/events/e1', gridSearch: '?state=draft' }, canViewAnalysis: true, planId: 'plan1' });
    expect(exits.map((exit) => exit.main)).toEqual([true, false]);
    expect(exits[1].to).toBe('/plans/plan1?state=draft');
  });

  it('reads the grid search only when it is a query string', () => {
    expect(gridSearchOf({ gridSearch: '?state=draft' })).toBe('?state=draft');
    expect(gridSearchOf({ gridSearch: 'state=draft' })).toBe('');
    expect(gridSearchOf({ gridSearch: 3 })).toBe('');
    expect(gridSearchOf(undefined)).toBe('');
  });
});
