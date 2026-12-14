import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { TaskView } from '@/api/v2/types/administration';

const submit = vi.fn(async () => ({}));
vi.mock('@/api/v2/queries/administration-tasks', () => ({ useCompleteTask: () => ({ submit, isPending: false }) }));

const { taskColumns } = await import('./task-columns');
const { LinkedTo, linkTargetOf } = await import('./task-link');
const { TaskSummary } = await import('./task-summary');
const { TaskListFilters } = await import('./tasks-filter-bar');
const { DueDate, TaskStatusBadge } = await import('./task-badges');

const TASK: TaskView = {
  id: 't1', title: 'Replace seal', description: null, assigneeId: 'u1', assigneeName: 'Ali', assignedById: 'u2', assignedByName: null,
  priority: 'High', status: 'Open', dueDate: null, completedAt: null, overdue: false, linkType: 'RCA', linkId: 'c1',
  createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
};

const columnsOf = (wide: boolean) => taskColumns({ dueText: () => '', canWrite: true, wide, withAssignee: true });

describe('tasks card-head filters (owner 15 Dec)', () => {
  it('the search first, then Status, Priority and Due named by their options, without visible labels', () => {
    const onChange = vi.fn();
    render(<TaskListFilters values={{ q: '', status: 'all', priority: 'all', mine: '', overdue: '' }} onChange={onChange} />);
    const group = screen.getByRole('group', { name: 'Task filters' });
    expect(within(group).getByRole('searchbox', { name: 'Search tasks' })).toHaveAttribute('placeholder', 'Search tasks');
    expect(within(group).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All statuses');
    expect(within(group).getByRole('combobox', { name: 'Priority' })).toHaveDisplayValue('All priorities');
    expect(within(group).getByRole('combobox', { name: 'Due' })).toHaveDisplayValue('Any due date');
    fireEvent.change(within(group).getByRole('combobox', { name: 'Due' }), { target: { value: '1' } });
    expect(onChange).toHaveBeenCalledWith({ overdue: '1' });
  });
});

describe('task components (U1)', () => {
  it('G-5: links an RCA task straight to its case, and an action task to the action�s own page (P03 D9)', () => {
    expect(linkTargetOf(TASK)).toBe('/rca/c1');
    expect(linkTargetOf({ ...TASK, rcaActionId: 'a1' })).toBe('/rca/c1/actions/a1');
  });

  it('F-9: a grey row button that asks before marking a task complete; the dialog click does not open the row', async () => {
    const column = columnsOf(true).find((c) => c.id === 'complete');
    const onRow = vi.fn();
    render(<div onClick={onRow}>{column?.cell(TASK, 0)}</div>);
    const button = screen.getByRole('button', { name: 'Mark "Replace seal" complete' });
    expect(button).toHaveTextContent('Mark complete');
    fireEvent.click(button);
    const dialog = await screen.findByRole('alertdialog');
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark complete' }));
    await waitFor(() => expect(submit).toHaveBeenCalledWith('t1'));
    expect(onRow).not.toHaveBeenCalled();
  });

  it('below 640 px the table is one column (page 27 ruling 16)', () => {
    expect(columnsOf(false)).toHaveLength(1);
    expect(columnsOf(true).map((column) => column.id)).toEqual(['title', 'assignee', 'priority', 'status', 'due', 'link', 'complete']);
  });

  it('shows a failed summary as an error with retry instead of loading forever', () => {
    const retry = vi.fn();
    render(
      <MemoryRouter>
        <TaskSummary summary={undefined} isError error={new Error('down')} onRetry={retry} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalled();
    expect(screen.queryByLabelText('Task counts')).toBeNull();
  });

  it('the status badge carries its tone’s glyph (page 27 ruling 13)', () => {
    render(<TaskStatusBadge status="In Progress" />);
    const badge = screen.getByText('In progress').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'info');
    expect(badge.querySelector('svg')).not.toBeNull();
  });
});

describe('task due date (owner D17, page 27 ruling 14)', () => {
  it('an overdue task reads its day and the warning badge "Overdue" with its glyph, not red', () => {
    render(<DueDate task={{ ...TASK, dueDate: '2026-10-01', overdue: true }} dueText={() => '1 Oct 2026'} />);
    expect(screen.getByText('1 Oct 2026')).toBeInTheDocument();
    const badge = screen.getByTestId('task-overdue');
    expect(badge).toHaveTextContent('Overdue');
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
  });

  it('a task without a due day reads "No due date"', () => {
    render(<DueDate task={TASK} dueText={() => 'never'} />);
    expect(screen.getByText('No due date')).toBeInTheDocument();
    expect(screen.queryByTestId('task-overdue')).toBeNull();
  });

  it('a task without a linked record reads "Not linked", as "No due date" beside it, never a dash', () => {
    render(<LinkedTo task={{ ...TASK, linkType: null, linkId: null }} />);
    expect(screen.getByText('Not linked')).toHaveClass('text-muted-foreground');
    expect(screen.queryByText('—')).toBeNull();
  });
});
