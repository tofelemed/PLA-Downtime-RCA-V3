import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW, QUEUE, renderMyWork, stubMyWork, where } from './page36-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'tenant', loading: false }) }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'admin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('My work page (UX audit §5.7)', () => {
  it('Periods: every call is the queue; escalation is not an alarm', async () => {
    const calls = stubMyWork();
    renderMyWork('/my-queue?tab=periods');
    const overdue = await screen.findByRole('table', { name: 'Periods waiting for you: Overdue' });
    expect(within(overdue).getAllByTestId('queue-task')[0]).not.toHaveAttribute('data-tone', 'danger');
    expect(calls.every((call) => call.url.pathname.endsWith('/reconciliation-queue'))).toBe(true);
  });

  it('owner 8 Dec 2026: a row of a period without a plan opens the period’s own page (its Review & close), not a dead end', async () => {
    stubMyWork({ queue: [{ ...QUEUE[0], planId: null }] });
    renderMyWork('/my-queue?tab=periods');
    const table = await screen.findByRole('table', { name: 'Periods waiting for you: Overdue' });
    expect(within(table).queryByTestId('no-plan')).toBeNull();
    fireEvent.click(within(table).getAllByRole('cell')[2]);
    expect(where.current).toBe('/periods/per-1/review');
  });

  it('QA re-test N9: an empty queue shows only the empty state, without a table header', async () => {
    stubMyWork({ queue: [] });
    renderMyWork('/my-queue?tab=periods');
    expect(await screen.findByTestId('my-work-periods-empty')).toHaveTextContent('Nothing waiting for you');
    expect(screen.getByTestId('my-work-periods-empty')).toHaveTextContent('No ended period of the last two months needs your action.');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'To do' })).toBeNull();
  });

  it('RCA actions: the reader\'s own list, 20 per page, in a card of its own', async () => {
    const calls = stubMyWork();
    renderMyWork('/my-queue?tab=rca-actions');
    expect(await screen.findByTestId('my-rca-actions')).toBeInTheDocument();
    const request = calls.find((call) => call.url.pathname.endsWith('/rca-actions'));
    expect(request?.url.searchParams.get('mine')).toBe('true');
    expect(request?.url.searchParams.get('limit')).toBe('20');
    expect(screen.getByTestId('my-work-tab-rca-actions')).toHaveAttribute('aria-current', 'page');
  });

  it('Tasks: lists the user\'s open tasks from the server filter; a row opens the task with this tab as its way back', async () => {
    const calls = stubMyWork();
    renderMyWork('/my-queue?tab=tasks');
    expect(await screen.findByText('Replace seal')).toBeInTheDocument();
    const request = calls.find((call) => call.url.pathname.endsWith('/tasks'));
    expect(request?.url.searchParams.get('assignedToMe')).toBe('true');
    expect(request?.url.searchParams.getAll('statuses').join(',')).toMatch(/Open.*In Progress|In Progress.*Open/);
    expect(screen.queryByRole('columnheader', { name: 'Assignee' })).toBeNull();
    // page 27 (shared table): the row opens the task with this tab as its way back (page 28 ruling 12)
    fireEvent.click(screen.getByText('Replace seal').closest('tr') as HTMLElement);
    expect(where.current).toBe('/tasks/task-1?back=%2Fmy-queue%3Ftab%3Dtasks');
  });

  it('a tab click adds a history entry and the first tab (To approve) clears ?tab=', () => {
    stubMyWork();
    renderMyWork('/my-queue?tab=tasks');
    fireEvent.click(screen.getByTestId('my-work-tab-rca-actions'));
    expect(where.current).toBe('/my-queue?tab=rca-actions');
    fireEvent.click(screen.getByTestId('my-work-tab-periods'));
    expect(where.current).toBe('/my-queue?tab=periods');
    fireEvent.click(screen.getByTestId('my-work-tab-approve'));
    expect(where.current).toBe('/my-queue');
  });
});
