import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW } from './tasks-test-fixtures';
import { renderTasks, stubTasks, viewport, where } from './tasks-test-render';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const band = () => screen.getByRole('group', { name: 'Tasks scope' });
const countsCard = () => screen.getByRole('region', { name: 'Task counts' });
const listCard = () => screen.getByRole('region', { name: 'Task list' });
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

describe('page 27: header and band', () => {
  it('the header is the eyebrow and the title; New task is not in it (ruling 1)', async () => {
    stubTasks();
    renderTasks('/tasks');
    const header = screen.getByRole('heading', { level: 1, name: 'Tasks' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Asset reliability')).toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: /New task/ })).toBeNull();
    await rowOf('Replace drive coupling on EXT1-Main');
  });

  it('the band comes first and holds the unlabelled controls named by their options (rulings 2, 3)', async () => {
    stubTasks();
    renderTasks('/tasks');
    const counts = screen.getByRole('heading', { name: 'Task counts' });
    expect(band().compareDocumentPosition(counts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(band()).getByRole('searchbox', { name: 'Search tasks' })).toHaveAttribute('placeholder', 'Search tasks');
    expect(within(band()).getByRole('combobox', { name: 'Status' })).toHaveTextContent('All statuses');
    expect(within(band()).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('All priorities');
    expect(within(band()).getByRole('switch', { name: 'My tasks' })).toBeInTheDocument();
    expect(within(band()).getByRole('switch', { name: 'Overdue only' })).toBeInTheDocument();
    const labels = [...document.querySelectorAll('label')].map((label) => label.textContent?.trim());
    for (const word of ['Search', 'Status', 'Priority']) expect(labels).not.toContain(word);
    await rowOf('Replace drive coupling on EXT1-Main');
  });

  it('below 640 px the band is one button reading what it is set to (ruling 2)', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    stubTasks();
    const view = renderTasks('/tasks');
    expect(within(band()).getByTestId('band-summary')).toHaveTextContent('All statuses · All priorities');
    expect(within(band()).queryByRole('searchbox')).toBeNull();
    view.unmount();
    renderTasks('/tasks?mine=1&overdue=1');
    expect(within(band()).getByTestId('band-summary')).toHaveTextContent('All statuses · All priorities · My tasks · Overdue only');
  });
});

describe('page 27: the counts card (rulings 4, 6, 9, 10; Asks 2, 3)', () => {
  it('six tiles in order with the server counts, one help button with the former info sentence', async () => {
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
    await waitFor(() => expect(within(countsCard()).getByTestId('task-tile-all')).toHaveTextContent('12'));
    expect(within(countsCard()).getAllByTestId(/^task-tile-/).map((tile) => tile.dataset.testid)).toEqual(expected.map(([id]) => id));
    for (const [id, title, value] of expected) {
      expect(within(countsCard()).getByTestId(id)).toHaveTextContent(title);
      expect(within(countsCard()).getByTestId(id)).toHaveTextContent(value);
    }
    expect(screen.queryByRole('button', { name: 'About the task counts' })).toBeNull();
    fireEvent.click(within(countsCard()).getByRole('button', { name: 'About this card: Task counts' }));
    const dialog = await screen.findByRole('dialog', { name: 'About task counts' });
    expect(dialog).toHaveTextContent('Counts use search, priority and My tasks. Status and Overdue only filter the task list.');
    expect(dialog).toHaveTextContent('All tasks = Open + In progress + Completed + Cancelled');
    expect(dialog).toHaveTextContent('as of 13 Nov 10:42');
  });

  it('each tile lists its tasks below and keeps search and priority; the tile in force is marked', async () => {
    stubTasks();
    const view = renderTasks('/tasks?q=seal&priority=High');
    const open = hrefOf(await screen.findByRole('link', { name: 'List the open tasks' }));
    expect(open.searchParams.get('status')).toBe('Open');
    expect(open.searchParams.get('overdue')).toBeNull();
    expect(open.searchParams.get('q')).toBe('seal');
    expect(open.searchParams.get('priority')).toBe('High');
    expect(open.hash).toBe('#task-list');
    const overdue = hrefOf(screen.getByRole('link', { name: 'List the overdue tasks' }));
    expect(overdue.searchParams.get('overdue')).toBe('1');
    expect(overdue.searchParams.get('status')).toBeNull();
    const all = hrefOf(screen.getByRole('link', { name: 'List all the tasks' }));
    expect(all.searchParams.get('status')).toBeNull();
    expect(all.searchParams.get('overdue')).toBeNull();
    view.unmount();
    renderTasks('/tasks?status=Open');
    await screen.findByRole('link', { name: 'List the open tasks' });
    const marked = within(countsCard()).getAllByTestId(/^task-tile-/).filter((tile) => tile.classList.contains('border-primary'));
    expect(marked.map((tile) => tile.dataset.testid)).toEqual(['task-tile-open']);
  });
});

describe('page 27: the list card (rulings 5, 7, 11–19)', () => {
  it('New task and the help sit in the list card head, the help before it at the head’s right end (owner 14 Dec 2026)', async () => {
    stubTasks();
    renderTasks('/tasks');
    const head = within(listCard()).getByTestId('section-head');
    const create = within(head).getByRole('link', { name: /New task/ });
    expect(create).toHaveAttribute('href', '/tasks/new');
    const help = within(head).getByRole('button', { name: 'About this card: Task list' });
    expect(within(head).getByTestId('section-head-end')).toContainElement(help);
    expect(help.compareDocumentPosition(create) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await rowOf('Replace drive coupling on EXT1-Main');
  });

  it('a viewer gets no New task and no Complete column', async () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks');
    await rowOf('Replace drive coupling on EXT1-Main');
    expect(screen.queryByRole('link', { name: /New task/ })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Complete' })).toBeNull();
  });

  it.each(['operator', 'production_accountant', 'quality_approver'])('%s writes tasks: New task and the Complete column', async (role) => {
    actAs(role);
    stubTasks();
    renderTasks('/tasks');
    await rowOf('Replace drive coupling on EXT1-Main');
    expect(screen.getByRole('link', { name: /New task/ })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Complete' })).toBeInTheDocument();
  });

  it('a wide row: columns, short due day with the Overdue badge, glyphs, neutral priority, links with the exit glyph', async () => {
    stubTasks();
    renderTasks('/tasks');
    const row = await rowOf('Replace drive coupling on EXT1-Main');
    const headers = within(listCard()).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers.slice(0, 6)).toEqual(['Task', 'Assignee', 'Priority', 'Status', 'Due', 'Linked to']);
    expect(within(row).getByText('12 Nov')).toBeInTheDocument();
    const overdue = within(row).getByTestId('task-overdue');
    expect(overdue).toHaveTextContent('Overdue');
    expect(overdue).toHaveAttribute('data-tone', 'warning');
    expect(overdue.querySelector('svg')).not.toBeNull();
    const status = within(row).getByText('In progress').closest('[data-tone]') as HTMLElement;
    expect(status).toHaveAttribute('data-tone', 'info');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(within(row).getByText('High').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    const critical = await rowOf('Order a spare drive-end bearing for the gear pump');
    expect(within(critical).getByText('Critical').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    const link = within(row).getByRole('link', { name: 'Investigation action' });
    expect(link).toHaveAttribute('href', '/rca/c1/actions#action-a1');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    const undated = await rowOf('Update the start-up checklist after grade change');
    expect(within(undated).getByText('No due date')).toBeInTheDocument();
    expect(within(undated).getByText('RCA recommendation').closest('a')).toBeNull();
    const done = await rowOf('Clean cutter hub after the planned stop');
    expect(within(done).getByText('Production event').closest('a')).toBeNull();
    const description = 'Keep one bearing in the central store. Recommendation of investigation "Gear pump bearing noise"';
    expect(within(critical).getByText(description)).toHaveAttribute('title', description);
  });

  it('below 640 px each task is one stacked row with every fact and Mark complete (ruling 16, 19)', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    stubTasks();
    renderTasks('/tasks');
    const first = await rowOf('Replace drive coupling on EXT1-Main');
    expect(within(listCard()).getAllByRole('columnheader')).toHaveLength(1);
    const cell = within(first).getByTestId('task-stacked');
    expect(cell).toHaveTextContent('Action of investigation "Main drive trip 17 Oct"');
    expect(cell).toHaveTextContent('Farid · 12 Nov');
    expect(within(cell).getByTestId('task-overdue')).toBeInTheDocument();
    expect(within(cell).getByText('High')).toBeInTheDocument();
    expect(within(cell).getByText('In progress')).toBeInTheDocument();
    expect(within(cell).getByRole('link', { name: 'Investigation action' })).toBeInTheDocument();
    const done = await rowOf('Clean cutter hub after the planned stop');
    expect(within(done).queryByRole('button', { name: 'Mark complete' })).toBeNull();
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
    expect(within(listCard()).queryByText('No task matches the filters.')).toBeNull();
  });

  it('a row opens the task with the list’s address in back (ruling 18)', async () => {
    stubTasks();
    renderTasks('/tasks?status=Open&mine=1');
    fireEvent.click(await rowOf('Replace drive coupling on EXT1-Main'));
    await waitFor(() => expect(where.current).toBe('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen%26mine%3D1'));
  });
});
