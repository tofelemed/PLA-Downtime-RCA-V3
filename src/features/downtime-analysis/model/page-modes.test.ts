import { describe, expect, it } from 'vitest';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { causesViewsFor, downtimeViewsOf, STOPS_VIEWS, TRENDS_VIEWS } from './page-modes';

/** Page 15 rulings 1 and 2: "Rank by" becomes a row of views whose first view is the plant's default. */
describe('Causes & Pareto views', () => {
  it('computed plants lead with Lost production, declared plants with Downtime reasons', () => {
    expect(causesViewsFor(false).map((view) => view.value)).toEqual(['lost-production', 'reasons', 'assets']);
    expect(causesViewsFor(true).map((view) => view.value)).toEqual(['reasons', 'assets', 'lost-production']);
  });

  it('keeps the labels of the old select', () => {
    const labels = Object.fromEntries(causesViewsFor(false).map((view) => [view.value, view.label]));
    expect(labels).toEqual({ 'lost-production': 'Lost production', reasons: 'Downtime reasons', assets: 'Assets / bad actors' });
    expect(causesViewsFor(true).map((view) => view.label)).toEqual(['Downtime reasons', 'Assets / bad actors', 'Lost production']);
  });

  it('resolves the view: the asked one when offered, else the first', () => {
    expect(resolveView(causesViewsFor(true), null)).toBe('reasons');
    expect(resolveView(causesViewsFor(true), 'lost-production')).toBe('lost-production');
    expect(resolveView(causesViewsFor(false), null)).toBe('lost-production');
    expect(resolveView(causesViewsFor(false), 'unknown')).toBe('lost-production');
  });

  it('names each page its row: Stops & timeline keeps page 14, Causes its own, Trends page 16, the others none', () => {
    expect(downtimeViewsOf('stops', { isDeclared: false })).toBe(STOPS_VIEWS);
    const causes = downtimeViewsOf('causes', { isDeclared: true });
    expect(causes).toMatchObject({ param: 'analysis', label: 'Causes & Pareto views' });
    expect(causes?.options.map((view) => view.value)).toEqual(['reasons', 'assets', 'lost-production']);
    expect(downtimeViewsOf('trends', { isDeclared: true })).toBe(TRENDS_VIEWS);
    for (const view of ['overview', 'reliability'] as const) expect(downtimeViewsOf(view, { isDeclared: false })).toBeUndefined();
  });
});

/** Page 16 ruling 1: "Compare" becomes a row of views with the same values, labels, order and default. */
describe('Trends & comparisons views', () => {
  it('downtimeViewsOf trends', () => {
    const views = downtimeViewsOf('trends', { isDeclared: false });
    expect(views).toMatchObject({ param: 'comparison', label: 'Trends & comparisons views' });
    expect(views?.options.map((view) => view.value)).toEqual(['trend', 'crew', 'calendar']);
    expect(views?.options.map((view) => view.label)).toEqual(['Time trend', 'Crew comparison', 'Previous-period comparison']);
    expect(resolveView(TRENDS_VIEWS.options, null)).toBe('trend');
    expect(resolveView(TRENDS_VIEWS.options, 'calendar')).toBe('calendar');
  });
});
