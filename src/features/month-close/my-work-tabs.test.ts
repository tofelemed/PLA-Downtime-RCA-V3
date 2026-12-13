import { describe, expect, it } from 'vitest';
import { defaultTabFor, MY_WORK_TABS, myWorkHref, myWorkTabOf, myWorkTabsFor, TO_APPROVE_PATH, type MyWorkReader } from './my-work-tabs';

const keys = (tabs: readonly { key: string }[]) => tabs.map((tab) => tab.key);
const reader = (canViewAnalysis: boolean, hasPeriodRole: boolean, canReachApprovals = false): MyWorkReader => ({ canReachApprovals, canViewAnalysis, hasPeriodRole });

describe('My work tabs (page 36 rulings 2, 19; owner 13 Dec 2026)', () => {
  it('myWorkTabsFor: analysis readers get the three work tabs, operators no Periods', () => {
    expect(keys(myWorkTabsFor(reader(true, true)))).toEqual(['periods', 'rca-actions', 'tasks']);
    expect(keys(myWorkTabsFor(reader(false, false)))).toEqual(['rca-actions', 'tasks']);
    expect(keys(myWorkTabsFor(reader(false, true)))).toEqual(['rca-actions', 'tasks']);
  });

  it('myWorkTabsFor (UI review 36.3, Ask 1 (b)): the reader’s first work tab comes first; Periods second for a reader without a period role', () => {
    expect(keys(myWorkTabsFor(reader(true, false)))).toEqual(['rca-actions', 'periods', 'tasks']);
  });

  it('myWorkTabsFor (owner 13 Dec 2026): To approve first, only for who decides approvals', () => {
    expect(keys(myWorkTabsFor(reader(true, true, true)))).toEqual(['approve', 'periods', 'rca-actions', 'tasks']);
    expect(keys(myWorkTabsFor(reader(true, false, true)))).toEqual(['approve', 'rca-actions', 'periods', 'tasks']);
    expect(keys(myWorkTabsFor(reader(false, false, true)))).toEqual(['approve', 'rca-actions', 'tasks']);
    expect(MY_WORK_TABS[0]).toEqual({ key: 'approve', label: 'To approve' });
  });

  it('defaultTabFor: To approve for an approver; else Periods only for an analysis reader with a period role (Ask 1)', () => {
    expect(defaultTabFor(reader(true, true, true))).toBe('approve');
    expect(defaultTabFor(reader(false, false, true))).toBe('approve');
    expect(defaultTabFor(reader(true, true))).toBe('periods');
    expect(defaultTabFor(reader(true, false))).toBe('rca-actions');
    expect(defaultTabFor(reader(false, true))).toBe('rca-actions');
    expect(defaultTabFor(reader(false, false))).toBe('rca-actions');
  });

  it('myWorkTabOf: a known tab of the reader, else the fallback', () => {
    const operator = myWorkTabsFor(reader(false, false));
    expect(myWorkTabOf('tasks', MY_WORK_TABS, 'periods')).toBe('tasks');
    expect(myWorkTabOf('other', MY_WORK_TABS, 'periods')).toBe('periods');
    expect(myWorkTabOf(null, MY_WORK_TABS, 'rca-actions')).toBe('rca-actions');
    expect(myWorkTabOf('periods', operator, 'rca-actions')).toBe('rca-actions');
    expect(myWorkTabOf('approve', operator, 'rca-actions')).toBe('rca-actions');
  });

  it('myWorkHref: the first tab is the bare path, the others carry ?tab=, extra keys follow', () => {
    expect(myWorkHref('periods', 'periods')).toBe('/my-queue');
    expect(myWorkHref('rca-actions', 'periods')).toBe('/my-queue?tab=rca-actions');
    expect(myWorkHref('periods', 'rca-actions')).toBe('/my-queue?tab=periods');
    expect(myWorkHref('rca-actions', 'periods', { status: 'done' })).toBe('/my-queue?tab=rca-actions&status=done');
    expect(myWorkHref('rca-actions', 'rca-actions', { status: 'all' })).toBe('/my-queue?status=all');
    expect(myWorkHref('approve', 'approve')).toBe('/my-queue');
    expect(TO_APPROVE_PATH).toBe('/my-queue?tab=approve');
  });
});
