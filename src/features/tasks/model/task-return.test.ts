import { describe, expect, it } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useTaskReturn } from './task-return';

const at = (entry: string) =>
  renderHook(() => useTaskReturn(), { wrapper: ({ children }: { children: ReactNode }) => createElement(MemoryRouter, { initialEntries: [entry] }, children) }).result.current;

describe('useTaskReturn (page 28 rulings 12, 13)', () => {
  it('returns to the opener under /tasks, /my-queue or /rca, named by where it leads; the parent "Tasks" keeps the list as left', () => {
    expect(at('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen')).toEqual({ to: '/tasks?status=Open', label: 'Back to tasks', place: 'tasks', parent: { to: '/tasks?status=Open', label: 'Tasks' } });
    expect(at('/tasks/t1?back=%2Fmy-queue%3Ftab%3Dtasks')).toEqual({ to: '/my-queue?tab=tasks', label: 'Back to My work', place: 'My work', parent: { to: '/tasks', label: 'Tasks' } });
    expect(at('/tasks/t1?back=%2Frca%2Fc1%2Factions')).toEqual({ to: '/rca/c1/actions', label: 'Back to the investigation', place: 'the investigation', parent: { to: '/tasks', label: 'Tasks' } });
  });

  it('anything else, or nothing, returns to the Tasks page', () => {
    for (const entry of ['/tasks/t1', '/tasks/t1?back=%2Fadmin', '/tasks/t1?back=https%3A%2F%2Fevil.test', '/tasks/t1?back=%2F%2Fevil.test']) {
      expect(at(entry)).toEqual({ to: '/tasks', label: 'Back to tasks', place: 'tasks', parent: { to: '/tasks', label: 'Tasks' } });
    }
  });
});
