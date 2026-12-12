import { describe, expect, it } from 'vitest';
import { pageViewsOf } from './page-views';
import { BREAKDOWN_MODES, INSPECTION_MODES, resolveView, SERIES_MODES, trendViewsFor, viewHref } from './view-modes';

describe('Trends views (page 4 rulings 1 and 2)', () => {
  it('every plant gets the four series views in today\'s order; a declared unit\'s OEE is from its declared production (owner 2026-12-12)', () => {
    expect(trendViewsFor()).toEqual(SERIES_MODES);
  });

  it('resolves the asked view among the offered ones, else the first', () => {
    expect(resolveView(trendViewsFor().filter((view) => view.value === 'residual'), 'units')).toBe('residual');
    expect(resolveView(trendViewsFor(), 'units')).toBe('units');
    expect(resolveView(trendViewsFor(), null)).toBe('oee');
    expect(resolveView(trendViewsFor(), 'unknown')).toBe('oee');
  });
});

describe('page views of the PLA pages', () => {
  it('Loss breakdown: the breakdown views the role may see', () => {
    expect(pageViewsOf('losses', { canViewMoney: true, isDeclared: false })).toEqual({ param: 'breakdown', options: [...BREAKDOWN_MODES] });
    expect(pageViewsOf('losses', { canViewMoney: false, isDeclared: false })?.options.map((mode) => mode.value)).not.toContain('opportunities');
  });

  it('Trends: the series views, whatever the accounting mode (owner 2026-12-08)', () => {
    expect(pageViewsOf('trends', { canViewMoney: true, isDeclared: false })).toEqual({ param: 'series', options: [...SERIES_MODES] });
    expect(pageViewsOf('trends', { canViewMoney: true, isDeclared: true })).toEqual({ param: 'series', options: [...SERIES_MODES] });
  });

  it('Reconciliation & data quality: the two inspections, a switch closes an open period list (page 6 rulings 1, 2)', () => {
    expect(pageViewsOf('reconciliation', { canViewMoney: false, isDeclared: true })).toEqual({ param: 'inspection', options: [...INSPECTION_MODES], reset: ['periods'] });
  });

  it('other pages have no row of views', () => {
    expect(pageViewsOf('overview', { canViewMoney: true, isDeclared: false })).toBeUndefined();
    expect(pageViewsOf('oee', { canViewMoney: true, isDeclared: false })).toBeUndefined();
  });
});

describe('viewHref (page 6 ruling 2)', () => {
  const at = (search: string) => ({ pathname: '/pla-analytics/reconciliation', search });
  const inspection = { param: 'inspection', options: INSPECTION_MODES, reset: ['periods'] };
  it('drops the reset parameters when the view changes', () => {
    expect(viewHref(at('?units=u1&periods=draft'), inspection, 'quality')).toBe('/pla-analytics/reconciliation?units=u1&inspection=quality');
    expect(viewHref(at('?inspection=quality&periods=draft'), inspection, 'status')).toBe('/pla-analytics/reconciliation');
  });

  it('without reset every output is unchanged (Loss breakdown, Trends)', () => {
    const losses = { pathname: '/pla-analytics/losses', search: '?units=u1&periods=draft&breakdown=tree' };
    const breakdown = { param: 'breakdown', options: BREAKDOWN_MODES };
    expect(viewHref(losses, breakdown, 'loss-events')).toBe('/pla-analytics/losses?units=u1&periods=draft&breakdown=loss-events');
    expect(viewHref(losses, breakdown, 'tree')).toBe('/pla-analytics/losses?units=u1&periods=draft');
    expect(viewHref({ pathname: '/pla-analytics/trends', search: '' }, { param: 'series', options: SERIES_MODES }, 'oee')).toBe('/pla-analytics/trends');
  });
});
