import { describe, expect, it } from 'vitest';
import { dueWord, isFiltered, priorityWord, searchOf, statusWord, TASK_LIST_DEFAULTS, TASK_STATUS_VALUES, tileFilter, tileSearch, toFilters, type TaskListValues } from './task-list-filters';

const values = (patch: Partial<TaskListValues> = {}): TaskListValues => ({ ...TASK_LIST_DEFAULTS, ...patch });

describe('task list filters (page 27)', () => {
  it('toFilters: the URL keys become the server filters, as before the move', () => {
    expect(toFilters(values())).toEqual({ q: undefined, statuses: undefined, priorities: undefined, assignedToMe: false, overdue: false });
    expect(toFilters(values({ q: 'seal', status: 'Open', priority: 'High', mine: '1', overdue: '1' }))).toEqual({
      q: 'seal',
      statuses: ['Open'],
      priorities: ['High'],
      assignedToMe: true,
      overdue: true,
    });
  });

  it('the card-head selects read their options: all first, then the words (owner 15 Dec)', () => {
    expect(TASK_STATUS_VALUES.map(statusWord)).toEqual(['All statuses', 'Open', 'In progress', 'Completed', 'Cancelled']);
    expect(priorityWord('all')).toBe('All priorities');
    expect(priorityWord('Critical')).toBe('Critical');
    expect([dueWord(''), dueWord('1')]).toEqual(['Any due date', 'Overdue only']);
  });

  it('tileFilter: a status tile sets Status and clears Overdue only; Overdue the reverse; All tasks clears both (ruling 9)', () => {
    expect(tileFilter('open')).toEqual({ status: 'Open', overdue: '' });
    expect(tileFilter('inProgress')).toEqual({ status: 'In Progress', overdue: '' });
    expect(tileFilter('completed')).toEqual({ status: 'Completed', overdue: '' });
    expect(tileFilter('cancelled')).toEqual({ status: 'Cancelled', overdue: '' });
    expect(tileFilter('overdue')).toEqual({ status: 'all', overdue: '1' });
    expect(tileFilter('all')).toEqual({ status: 'all', overdue: '' });
  });

  it('tileSearch keeps search, priority and the view and drops the defaults', () => {
    const now = values({ q: 'seal', priority: 'High', overdue: '1' });
    expect(tileSearch(now, 'open')).toBe('?q=seal&status=Open&priority=High');
    expect(tileSearch(values({ status: 'Open', mine: '1' }), 'overdue')).toBe('?mine=1&overdue=1');
    expect(tileSearch(values({ status: 'Open' }), 'all')).toBe('');
  });

  it('searchOf: the view tabs keep the other filters and drop the defaults', () => {
    expect(searchOf(values({ q: 'seal', mine: '1' }))).toBe('?q=seal&mine=1');
    expect(searchOf(values())).toBe('');
  });

  it('isFiltered: any key away from its default (ruling 17)', () => {
    expect(isFiltered(values())).toBe(false);
    for (const patch of [{ q: 'x' }, { status: 'Open' }, { priority: 'Low' }, { mine: '1' }, { overdue: '1' }]) expect(isFiltered(values(patch))).toBe(true);
  });
});
