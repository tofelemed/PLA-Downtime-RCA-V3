import { describe, expect, it } from 'vitest';
import { defaultTabFor, MY_WORK_TABS, myWorkHref, myWorkTabOf, myWorkTabsFor, nextTabOf } from './my-work-tabs';

const keys = (tabs: readonly { key: string }[]) => tabs.map((tab) => tab.key);

describe('My work tabs (page 36 rulings 2, 3, 19)', () => {
  it('myWorkTabsFor: analysis readers get the three tabs, operators no Periods', () => {
    expect(keys(myWorkTabsFor({ canViewAnalysis: true, hasPeriodRole: true }))).toEqual(['periods', 'rca-actions', 'tasks']);
    expect(keys(myWorkTabsFor({ canViewAnalysis: false, hasPeriodRole: false }))).toEqual(['rca-actions', 'tasks']);
    expect(keys(myWorkTabsFor({ canViewAnalysis: false, hasPeriodRole: true }))).toEqual(['rca-actions', 'tasks']);
  });

  it('myWorkTabsFor (UI review 36.3, Ask 1 (b)): the reader’s first tab comes first; Periods second for a reader without a period role', () => {
    expect(keys(myWorkTabsFor({ canViewAnalysis: true, hasPeriodRole: false }))).toEqual(['rca-actions', 'periods', 'tasks']);
  });

  it('defaultTabFor (Ask 1): Periods only for an analysis reader with a period role', () => {
    expect(defaultTabFor({ canViewAnalysis: true, hasPeriodRole: true })).toBe('periods');
    expect(defaultTabFor({ canViewAnalysis: true, hasPeriodRole: false })).toBe('rca-actions');
    expect(defaultTabFor({ canViewAnalysis: false, hasPeriodRole: true })).toBe('rca-actions');
    expect(defaultTabFor({ canViewAnalysis: false, hasPeriodRole: false })).toBe('rca-actions');
  });

  it('myWorkTabOf: a known tab of the reader, else the fallback', () => {
    const operator = myWorkTabsFor({ canViewAnalysis: false, hasPeriodRole: false });
    expect(myWorkTabOf('tasks', MY_WORK_TABS, 'periods')).toBe('tasks');
    expect(myWorkTabOf('other', MY_WORK_TABS, 'periods')).toBe('periods');
    expect(myWorkTabOf(null, MY_WORK_TABS, 'rca-actions')).toBe('rca-actions');
    expect(myWorkTabOf('periods', operator, 'rca-actions')).toBe('rca-actions');
  });

  it('myWorkHref: the first tab is the bare path, the others carry ?tab=, extra keys follow', () => {
    expect(myWorkHref('periods', 'periods')).toBe('/my-queue');
    expect(myWorkHref('rca-actions', 'periods')).toBe('/my-queue?tab=rca-actions');
    expect(myWorkHref('periods', 'rca-actions')).toBe('/my-queue?tab=periods');
    expect(myWorkHref('rca-actions', 'periods', { status: 'done' })).toBe('/my-queue?tab=rca-actions&status=done');
    expect(myWorkHref('rca-actions', 'rca-actions', { status: 'all' })).toBe('/my-queue?status=all');
  });

  it('nextTabOf: the next tab in the row, none after the last', () => {
    expect(nextTabOf(MY_WORK_TABS, 'periods')?.key).toBe('rca-actions');
    expect(nextTabOf(MY_WORK_TABS, 'rca-actions')?.key).toBe('tasks');
    expect(nextTabOf(MY_WORK_TABS, 'tasks')).toBeNull();
    expect(nextTabOf(myWorkTabsFor({ canViewAnalysis: false, hasPeriodRole: false }), 'rca-actions')?.label).toBe('Tasks');
    const reliability = myWorkTabsFor({ canViewAnalysis: true, hasPeriodRole: false });
    expect(nextTabOf(reliability, 'rca-actions')?.label).toBe('Periods');
    expect(nextTabOf(reliability, 'periods')?.label).toBe('Tasks');
  });
});
