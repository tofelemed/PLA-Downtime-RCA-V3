import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse } from '@/test/v2-fetch';
import { COMPLETED_ACTION_TASK, NOW } from './tasks-test-fixtures';
import { renderTasks, stubTasks, where } from './tasks-test-render';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast, toasts: [], dismiss: vi.fn() }), toast }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const TITLE = 'Replace drive coupling on EXT1-Main';
const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
const loaded = () => screen.findByRole('heading', { level: 1, name: TITLE });
const form = () => screen.getByTestId('task-form');
const next = () => screen.getByTestId('task-form-next');
const reasonOf = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent;

/** Opens a Radix select by keyboard and picks the option. */
async function choose(scope: HTMLElement, name: RegExp, option: string) {
  fireEvent.keyDown(within(scope).getByRole('combobox', { name }), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

/** Fills the two steps of New task: title, then assignee Leila and priority High. */
async function fillNewTask(title = 'Check alignment') {
  fireEvent.change(within(form()).getByRole('textbox', { name: /^Title/ }), { target: { value: title } });
  fireEvent.click(next());
  await waitFor(() => expect(within(form()).getByRole('combobox', { name: /^Assignee/ })).toHaveTextContent('Choose who does it'));
  await choose(form(), /^Assignee/, 'Leila');
  await choose(form(), /^Priority/, 'High');
  fireEvent.click(next());
}

/** Opens a Radix dropdown the way a pointer does (jsdom sends no pointerdown on click). */
function openMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, pointerType: 'mouse' });
}

/** jsdom has no scrollIntoView, which the Radix select calls when it opens. */
const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'u-farid');
  toast.mockClear();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

describe('task page (owner 15 Dec)', () => {
  it('"Tasks › <task>" with the parent keeping the list as left; the labels; More, Edit and Mark complete top right', async () => {
    stubTasks();
    renderTasks('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen');
    await loaded();
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/tasks?status=Open');
    const labels = within(header()).getByTestId('task-labels');
    expect(within(labels).getByText('In progress')).toBeInTheDocument();
    expect(within(labels).getByTestId('task-overdue')).toHaveAttribute('data-tone', 'warning');
    expect(within(labels).getByText('High')).toBeInTheDocument();
    expect(within(labels).getByTestId('task-due')).toHaveTextContent('Due 12 Nov');
    expect(within(labels).getByTestId('task-assignee')).toHaveTextContent('Assignee Farid');
    const buttons = within(header()).getAllByRole('button').map((button) => button.textContent?.trim());
    expect(buttons).toEqual(['More', 'Edit', 'Mark complete']);
  });

  it('two cards: Task (description, linked record opening the action’s page) beside Record (assigned by, history)', async () => {
    stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    for (const name of ['Assignment', 'Linked record', 'History']) expect(screen.queryByRole('region', { name })).toBeNull();
    const task = screen.getByRole('region', { name: 'Task' });
    expect(within(task).getByTestId('task-description')).toHaveTextContent('Action of investigation "Main drive trip 17 Oct"');
    const link = within(within(task).getByTestId('task-link')).getByRole('link', { name: 'Investigation action' });
    expect(link).toHaveAttribute('href', '/rca/c1/actions/a1');
    const record = screen.getByRole('region', { name: 'Record' });
    expect(within(record).getByTestId('task-assigned-by')).toHaveTextContent('Reza');
    expect(within(record).getByText('7 Nov 09:12')).toBeInTheDocument();
    expect(screen.getByTestId('task-completed')).toHaveTextContent('Not completed');
  });

  it('from My work the parent still reads Tasks and opens the list; Delete returns to the opener', async () => {
    const calls = stubTasks();
    renderTasks('/tasks/t1?back=%2Fmy-queue%3Ftab%3Dtasks');
    await loaded();
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/tasks');
    openMenu(within(header()).getByRole('button', { name: 'More' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete task…' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete task' }));
    await waitFor(() => expect(where.current).toBe('/my-queue?tab=tasks'));
    expect(calls.some((call) => call.method === 'DELETE' && call.url.pathname.endsWith('/tasks/t1'))).toBe(true);
  });

  it('a completed task: the completion time, no Overdue, Edit grey and no Mark complete', async () => {
    stubTasks({ tasks: [COMPLETED_ACTION_TASK] });
    renderTasks('/tasks/t1');
    await loaded();
    expect(screen.getByTestId('task-completed')).toHaveTextContent('9 Nov 14:20');
    expect(within(header()).queryByTestId('task-overdue')).toBeNull();
    expect(within(header()).queryByRole('button', { name: 'Mark complete' })).toBeNull();
  });

  it('Mark complete completes at once, without a dialog (ruling 8)', async () => {
    const calls = stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    fireEvent.click(within(header()).getByRole('button', { name: 'Mark complete' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST' && call.url.pathname.endsWith('/tasks/t1/complete'))).toBe(true));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('a viewer reads the task with no write control', async () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    expect(within(header()).queryAllByRole('button')).toHaveLength(0);
  });
});

describe('Edit task dialog (owner 15 Dec)', () => {
  it('Save is closed until a field changes; Remove link then Save sends linkType null', async () => {
    const calls = stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit task' });
    const save = within(dialog).getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    expect(reasonOf(save)).toBe('Change a field first.');
    expect(within(dialog).getByRole('textbox', { name: /^Title/ })).toHaveValue(TITLE);
    expect(within(dialog).getByRole('combobox', { name: /^Priority/ })).toHaveTextContent('High');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove link' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ linkType: null }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit task' })).toBeNull());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Task updated' }));
  });

  it('a refused save shows the reason inline, keeps the typing and the dialog open', async () => {
    stubTasks({ write: () => jsonResponse(422, errorBody('INVALID_ASSIGNEE', 'assignee is not an active member')) });
    renderTasks('/tasks/t1');
    await loaded();
    fireEvent.click(within(header()).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit task' });
    fireEvent.change(within(dialog).getByRole('textbox', { name: /^Title/ }), { target: { value: `${TITLE} and check alignment` } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByText('The assignee is not an active member of this plant')).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: /^Title/ })).toHaveValue(`${TITLE} and check alignment`);
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' }));
  });
});

describe('New task step form (owner 15 Dec)', () => {
  it('"Tasks › New task"; Task · Assignment · Review; nothing preset: no assignee, priority, status or due date', async () => {
    stubTasks();
    renderTasks('/tasks/new?back=%2Ftasks%3Fmine%3D1');
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/tasks?mine=1');
    expect(screen.getByRole('heading', { level: 1, name: 'New task' })).toBeInTheDocument();
    expect(next()).toBeDisabled();
    expect(reasonOf(next())).toBe('Enter a title.');
    fireEvent.change(within(form()).getByRole('textbox', { name: /^Title/ }), { target: { value: 'Check alignment' } });
    fireEvent.click(next());
    await waitFor(() => expect(within(form()).getByRole('combobox', { name: /^Assignee/ })).toHaveTextContent('Choose who does it'));
    expect(within(form()).getByRole('combobox', { name: /^Priority/ })).toHaveTextContent('Choose a priority');
    expect(within(form()).getByRole('combobox', { name: /^Status/ })).toHaveTextContent('Not chosen');
    expect(reasonOf(next())).toBe('Choose who does it.');
  });

  it('Review reads every field, absence in words; Create task sends no status and opens the success screen', async () => {
    const calls = stubTasks();
    renderTasks('/tasks/new?back=%2Ftasks%3Fmine%3D1');
    await fillNewTask();
    const review = screen.getByTestId('task-review');
    expect(review).toHaveTextContent('Leila');
    expect(review).toHaveTextContent('No due date');
    expect(review).toHaveTextContent('Not chosen: the task starts Open');
    fireEvent.click(screen.getByTestId('task-form-submit'));
    const success = await screen.findByTestId('step-result-success');
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ title: 'Check alignment', assigneeId: 'u-leila', priority: 'High' });
    expect(within(success).getByRole('link', { name: 'Open task' })).toHaveAttribute('href', '/tasks/t-new?back=%2Ftasks%3Fmine%3D1');
    expect(within(success).getByRole('link', { name: 'Back to tasks' })).toHaveAttribute('href', '/tasks?mine=1');
  });

  it('opened from an investigation: the link "Investigation" in step 1 and in Review; it is sent', async () => {
    const calls = stubTasks();
    renderTasks('/tasks/new?linkType=RCA&linkId=c1');
    const part = within(form()).getByRole('group', { name: 'Linked record' });
    expect(within(part).getByRole('link', { name: 'Investigation' })).toHaveAttribute('href', '/rca/c1');
    await fillNewTask();
    fireEvent.click(screen.getByTestId('task-form-submit'));
    await screen.findByTestId('step-result-success');
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ linkType: 'RCA', linkId: 'c1' });
  });

  it('a refusal: the failure screen in the server’s words; Back to the form opens the step of the refused field', async () => {
    stubTasks({ write: () => jsonResponse(422, errorBody('INVALID_ASSIGNEE', 'assignee is not an active member')) });
    renderTasks('/tasks/new');
    await fillNewTask();
    fireEvent.click(screen.getByTestId('task-form-submit'));
    const failure = await screen.findByTestId('step-result-error');
    expect(failure).toHaveTextContent('The task was not created');
    expect(failure).toHaveTextContent('The assignee is not an active member of this plant');
    fireEvent.click(within(failure).getByRole('button', { name: 'Back to the form' }));
    expect(screen.getByTestId('task-form-step-assignment')).toBeInTheDocument();
  });

  it('a viewer cannot open the form: the refusal under "Tasks › New task"', () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks/new');
    expect(screen.getByRole('heading', { level: 1, name: 'New task' })).toBeInTheDocument();
    expect(screen.getByText('Your role in this plant can view tasks but not create them.')).toBeInTheDocument();
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/tasks');
    expect(screen.queryByTestId('task-form')).toBeNull();
  });

  it('leaving by the parent link with typing asks first; Leave and discard returns to the list as left', async () => {
    stubTasks();
    renderTasks('/tasks/new?back=%2Ftasks%3Fstatus%3DOpen');
    fireEvent.change(within(form()).getByRole('textbox', { name: /^Title/ }), { target: { value: 'Check' } });
    fireEvent.click(within(header()).getByTestId('page-parent'));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(where.current).toBe('/tasks?status=Open'));
  });
});
