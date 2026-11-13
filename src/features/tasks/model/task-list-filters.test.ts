import { describe, expect, it } from 'vitest';
import { activeTile, bandSummary, isFiltered, TASK_LIST_DEFAULTS, tileFilter, tileSearch, toFilters, type TaskListValues } from './task-list-filters';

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

  it('bandSummary: the band in its controls’ words, then My tasks, Overdue only and the search (ruling 2)', () => {
    expect(bandSummary(values())).toBe('All statuses · All priorities');
    expect(bandSummary(values({ mine: '1', overdue: '1' }))).toBe('All statuses · All priorities · My tasks · Overdue only');
    expect(bandSummary(values({ status: 'In Progress', priority: 'Critical', q: 'seal' }))).toBe('In progress · Critical · "seal"');
  });

  it('tileFilter: a status tile sets Status and clears Overdue only; Overdue the reverse; All tasks clears both (ruling 9)', () => {
    expect(tileFilter('open')).toEqual({ status: 'Open', overdue: '' });
    expect(tileFilter('inProgress')).toEqual({ status: 'In Progress', overdue: '' });
    expect(tileFilter('completed')).toEqual({ status: 'Completed', overdue: '' });
    expect(tileFilter('cancelled')).toEqual({ status: 'Cancelled', overdue: '' });
    expect(tileFilter('overdue')).toEqual({ status: 'all', overdue: '1' });
    expect(tileFilter('all')).toEqual({ status: 'all', overdue: '' });
  });

  it('tileSearch keeps search, priority and My tasks and drops the defaults', () => {
    const now = values({ q: 'seal', priority: 'High', overdue: '1' });
    expect(tileSearch(now, 'open')).toBe('?q=seal&status=Open&priority=High');
    expect(tileSearch(values({ status: 'Open', mine: '1' }), 'overdue')).toBe('?mine=1&overdue=1');
    expect(tileSearch(values({ status: 'Open' }), 'all')).toBe('');
  });

  it('activeTile: the tile whose list is shown; none when Status and Overdue only are both set', () => {
    expect(activeTile(values())).toBe('all');
    expect(activeTile(values({ status: 'Open' }))).toBe('open');
    expect(activeTile(values({ status: 'In Progress', q: 'seal' }))).toBe('inProgress');
    expect(activeTile(values({ overdue: '1', mine: '1' }))).toBe('overdue');
    expect(activeTile(values({ status: 'Open', overdue: '1' }))).toBeNull();
  });

  it('isFiltered: any key away from its default (ruling 17)', () => {
    expect(isFiltered(values())).toBe(false);
    for (const patch of [{ q: 'x' }, { status: 'Open' }, { priority: 'Low' }, { mine: '1' }, { overdue: '1' }]) expect(isFiltered(values(patch))).toBe(true);
  });
});
