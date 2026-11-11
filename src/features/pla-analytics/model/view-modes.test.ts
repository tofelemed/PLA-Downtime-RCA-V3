import { describe, expect, it } from 'vitest';
import { pageViewsOf } from './page-views';
import { BREAKDOWN_MODES, resolveView, SERIES_MODES, trendViewsFor } from './view-modes';

describe('Trends views (page 4 rulings 1 and 2)', () => {
  it('a computed plant gets the four series views in today\'s order', () => {
    expect(trendViewsFor(false)).toEqual(SERIES_MODES);
  });

  it('a declared plant gets Unaccounted over time only (no OEE without a capacity ledger)', () => {
    expect(trendViewsFor(true).map((view) => view.value)).toEqual(['residual']);
  });

  it('resolves the asked view among the offered ones, else the first', () => {
    expect(resolveView(trendViewsFor(true), 'units')).toBe('residual');
    expect(resolveView(trendViewsFor(false), 'units')).toBe('units');
    expect(resolveView(trendViewsFor(false), null)).toBe('oee');
    expect(resolveView(trendViewsFor(false), 'unknown')).toBe('oee');
  });
});

describe('page views of the PLA pages', () => {
  it('Loss breakdown: the breakdown views the role may see', () => {
    expect(pageViewsOf('losses', { canViewMoney: true, isDeclared: false })).toEqual({ param: 'breakdown', options: [...BREAKDOWN_MODES] });
    expect(pageViewsOf('losses', { canViewMoney: false, isDeclared: false })?.options.map((mode) => mode.value)).not.toContain('opportunities');
  });

  it('Trends: the series views the accounting mode allows', () => {
    expect(pageViewsOf('trends', { canViewMoney: true, isDeclared: false })).toEqual({ param: 'series', options: [...SERIES_MODES] });
    expect(pageViewsOf('trends', { canViewMoney: true, isDeclared: true })?.options.map((mode) => mode.value)).toEqual(['residual']);
  });

  it('other pages have no row of views', () => {
    expect(pageViewsOf('overview', { canViewMoney: true, isDeclared: false })).toBeUndefined();
    expect(pageViewsOf('oee', { canViewMoney: true, isDeclared: false })).toBeUndefined();
  });
});
