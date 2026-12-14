import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW } from './tasks-test-fixtures';
import { renderTasks, stubTasks, viewport, where } from './tasks-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const header = () => screen.getByRole('heading', { level: 1, name: 'Tasks' }).closest('header') as HTMLElement;
const kpis = () => screen.getByRole('group', { name: 'Task counts' });
const listCard = () => screen.getByRole('region', { name: 'Tasks' });
const rowOf = async (title: string) => (await within(listCard()).findByText(title)).closest('tr') as HTMLElement;
const hrefOf = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'http://localhost');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Tasks: header (owner 15 Dec)', () => {
  it('eyebrow "Reliability" and the title; the views and New task top right, New task last', async () => {
    stubTasks();
    renderTasks('/tasks');
    expect(within(header()).getByText('Reliability')).toBeInTheDocument();
    const views = within(header()).getByRole('navigation', { name: 'Task views' });
    expect(within(views).getByRole('link', { name: 'All tasks' })).toHaveAttribute('aria-current', 'page');
    const create = within(header()).getByRole('link', { name: 'New task' });
    expect(hrefOf(create).pathname).toBe('/tasks/new');
    expect(hrefOf(create).searchParams.get('back')).toBe('/tasks');
    expect(views.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await rowOf('Replace drive coupling on EXT1-Main');
  });

  it('My tasks is a view tab that keeps the other filters; the current one is marked', async () => {
    stubTasks();
    renderTasks('/tasks?q=seal&mine=1');
    const views = within(header()).getByRole('navigation', { name: 'Task views' });
    expect(within(views).getByRole('link', { name: 'My tasks' })).toHaveAttribute('aria-current', 'page');
    const all = hrefOf(within(views).getByRole('link', { name: 'All tasks' }));
    expect(all.searchParams.get('q')).toBe('seal');
    expect(all.searchParams.get('mine')).toBeNull();
  });

  it('a read-only role sees New task disabled with its reason on hover', async () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks');
    const create = within(header()).getByRole('button', { name: 'New task' });
    expect(create).toBeDisabled();
    expect(document.getElementById(create.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Your role in this plant can view tasks but not create them.');
    await rowOf('Replace drive coupling on EXT1-Main');
  });
});

describe('Tasks: KPI cards (rulings 9, 10; owner KPI card)', () => {
  it('six cards in order with the server counts; label, icon and value; the meaning on hover', async () => {
    stubTasks();
    renderTasks('/tasks');
    const expected: [string, string, string][] = [
      ['task-tile-all', 'All tasks', '12'],
      ['task-tile-open', 'Open', '5'],
      ['task-tile-inProgress', 'In progress', '3'],
      ['task-tile-completed', 'Completed', '3'],
      ['task-tile-cancelled', 'Cancelled', '1'],
      ['task-tile-overdue', 'Overdue', '2'],
    ];
    await waitFor(() => expect(within(kpis()).getByTestId('task-tile-all')).toHaveTextContent('12'));
    expect(within(kpis()).getAllByTestId(/^task-tile-/).map((tile) => tile.dataset.testid)).toEqual(expected.map(([id]) => id));
    for (const [id, title, value] of expected) {
      expect(within(kpis()).getByTestId(id)).toHaveTextContent(title);
      expect(within(kpis()).getByTestId(id)).toHaveTextContent(value);
    }
    expect(within(kpis()).getByTestId('task-tile-all')).toHaveTextContent('Open + In progress + Completed + Cancelled');
    expect(within(kpis()).getByTestId('task-tile-overdue')).toHaveTextContent('never added to them');
  });

  it('each card opens the list below with its filter and keeps search, priority and the view', async () => {
    stubTasks();
    renderTasks('/tasks?q=seal&priority=High&mine=1');
    const open = hrefOf(await within(kpis()).findByTestId('task-tile-open'));
    expect(open.searchParams.get('status')).toBe('Open');
    expect(open.searchParams.get('overdue')).toBeNull();
    expect(open.searchParams.get('q')).toBe('seal');
    expect(open.searchParams.get('priority')).toBe('High');
    expect(open.searchParams.get('mine')).toBe('1');
    expect(open.hash).toBe('#task-list');
    const overdue = hrefOf(within(kpis()).getByTestId('task-tile-overdue'));
    expect(overdue.searchParams.get('overdue')).toBe('1');
    expect(overdue.searchParams.get('status')).toBeNull();
  });
});

describe('Tasks: the list card (rulings 11–19; owner 15 Dec)', () => {
  it('filters in the card head, search first; the "?" at the head’s right end; no band, no New task in the card', async () => {
    stubTasks();
    renderTasks('/tasks');
    const head = within(listCard()).getByTestId('section-head');
    const filters = within(head).getByRole('group', { name: 'Task filters' });
    const controls = [...filters.querySelectorAll('input, select')];
    expect(controls.map((control) => control.id)).toEqual(['tasks-search', 'tasks-status', 'tasks-priority', 'tasks-due']);
    expect(within(head).getByTestId('section-head-end')).toContainElement(within(head).getByRole('button', { name: 'About this card: Tasks' }));
    expect(screen.queryByRole('group', { name: 'Tasks scope' })).toBeNull();
    expect(within(listCard()).queryByRole('link', { name: 'New task' })).toBeNull();
    await rowOf('Replace drive coupling on EXT1-Main');
  });

  it('a viewer gets no Complete column', async () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks');
    await rowOf('Replace drive coupling on EXT1-Main');
    expect(screen.queryByRole('columnheader', { name: 'Complete' })).toBeNull();
  });

  it.each(['operator', 'production_accountant', 'quality_approver'])('%s writes tasks: New task and the Complete column', async (role) => {
    actAs(role);
    stubTasks();
    renderTasks('/tasks');
    await rowOf('Replace drive coupling on EXT1-Main');
    expect(within(header()).getByRole('link', { name: 'New task' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Complete' })).toBeInTheDocument();
  });

  it('a wide row: one value per cell, the description on hover, short due day with Overdue, links with the exit glyph', async () => {
    stubTasks();
    renderTasks('/tasks');
    const row = await rowOf('Replace drive coupling on EXT1-Main');
    const headers = within(listCard()).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers.slice(0, 6)).toEqual(['Task', 'Assignee', 'Priority', 'Status', 'Due', 'Linked to']);
    expect(within(row).getByText('Replace drive coupling on EXT1-Main')).toHaveAttribute('title', 'Action of investigation "Main drive trip 17 Oct"');
    expect(within(row).queryByText('Action of investigation "Main drive trip 17 Oct"')).toBeNull();
    expect(within(row).getByText('12 Nov')).toBeInTheDocument();
    const overdue = within(row).getByTestId('task-overdue');
    expect(overdue).toHaveAttribute('data-tone', 'warning');
    expect(within(row).getByText('In progress').closest('[data-tone]')).toHaveAttribute('data-tone', 'info');
    expect(within(row).getByText('High').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    const link = within(row).getByRole('link', { name: 'Investigation action' });
    expect(link).toHaveAttribute('href', '/rca/c1/actions/a1');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(row).getByRole('button', { name: 'Mark "Replace drive coupling on EXT1-Main" complete' })).toHaveTextContent('Mark complete');
    const undated = await rowOf('Update the start-up checklist after grade change');
    expect(within(undated).getByText('No due date')).toBeInTheDocument();
    expect(within(undated).getByText('RCA recommendation').closest('a')).toBeNull();
  });

  it('below 640 px each task is one stacked row with every fact and Mark complete (ruling 16, 19)', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    stubTasks();
    renderTasks('/tasks');
    const first = await rowOf('Replace drive coupling on EXT1-Main');
    expect(within(listCard()).getAllByRole('columnheader')).toHaveLength(1);
    const cell = within(first).getByTestId('task-stacked');
    expect(cell).toHaveTextContent('Farid · 12 Nov');
    expect(within(cell).getByRole('link', { name: 'Investigation action' })).toBeInTheDocument();
    fireEvent.click(within(cell).getByRole('button', { name: 'Mark complete' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('The task is closed for its assignee and leaves the open and overdue counts.');
    expect(where.current).toBe('/tasks');
  });

  it('the empty list says why: nothing yet, or nothing matches; a failure shows Retry only (ruling 17)', async () => {
    stubTasks({ tasks: [] });
    const view = renderTasks('/tasks');
    expect(await within(listCard()).findByText('No tasks in this plant yet.')).toBeInTheDocument();
    view.unmount();
    const filtered = renderTasks('/tasks?q=seal');
    expect(await within(listCard()).findByText('No task matches the filters.')).toBeInTheDocument();
    filtered.unmount();
    stubTasks({ failList: true });
    renderTasks('/tasks');
    expect(await within(listCard()).findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(within(listCard()).queryByText('No tasks in this plant yet.')).toBeNull();
  });

  it('a row opens the task with the list’s address in back (ruling 18)', async () => {
    stubTasks();
    renderTasks('/tasks?status=Open&mine=1');
    fireEvent.click(await rowOf('Replace drive coupling on EXT1-Main'));
    await waitFor(() => expect(where.current).toBe('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen%26mine%3D1'));
  });
});
