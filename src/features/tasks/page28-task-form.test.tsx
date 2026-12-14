import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse } from '@/test/v2-fetch';
import { COMPLETED_ACTION_TASK, NOW } from './tasks-test-fixtures';
import { renderTasks, stubTasks, viewport, where } from './tasks-test-render';

const toast = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast, toasts: [], dismiss: vi.fn() }), toast }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const TITLE = 'Replace drive coupling on EXT1-Main';
const card = () => screen.getByRole('region', { name: 'Details' });
const head = () => within(card()).getByTestId('section-head');
const field = (name: RegExp) => within(card()).getByRole('textbox', { name });
const loaded = () => screen.findByDisplayValue(TITLE);
const cancel = () => within(card()).getByRole('link', { name: 'Cancel' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'u-farid');
  toast.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 28: header and card (rulings 1–5)', () => {
  it('new: the eyebrow and "New task", no breadcrumb; one card "Details" with its help at the head’s right end and the titled parts', async () => {
    stubTasks();
    renderTasks('/tasks/new');
    const header = screen.getByRole('heading', { level: 1, name: 'New task' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(within(head()).getByTestId('section-head-end')).toContainElement(within(head()).getByRole('button', { name: 'About this card: Details' }));
    expect(within(card()).getByRole('group', { name: 'Task' })).toBeInTheDocument();
    expect(within(card()).getByRole('group', { name: 'Assignment and status' })).toBeInTheDocument();
    expect(within(card()).queryByRole('group', { name: 'Linked record' })).toBeNull();
    for (const name of [/^Title/, /^Description/]) expect(field(name)).toBeInTheDocument();
    expect(within(card()).getByLabelText(/^Due date/)).toBeInTheDocument();
    expect(within(card()).getByRole('combobox', { name: 'Priority' })).toHaveTextContent('Medium');
    expect(within(card()).getByRole('combobox', { name: 'Status' })).toHaveTextContent('Open');
    await waitFor(() => expect(within(card()).getByRole('combobox', { name: /^Assignee/ })).toHaveTextContent('Farid'));
    expect(screen.queryByText(/Assigned by/)).toBeNull();
    fireEvent.click(within(head()).getByRole('button', { name: 'About this card: Details' }));
    expect(await screen.findByRole('dialog', { name: 'About tasks' })).toHaveTextContent('never completes the action');
  });

  it('edit: the task’s title as h1, nothing else in the header; the meta line and the Overdue badge in the card head', async () => {
    stubTasks();
    renderTasks('/tasks/t1');
    const header = (await screen.findByRole('heading', { level: 1, name: TITLE })).closest('header') as HTMLElement;
    expect(within(header).queryByRole('link', { name: 'Open the linked investigation' })).toBeNull();
    expect(within(header).queryByRole('button', { name: 'Mark complete' })).toBeNull();
    expect(within(header).queryByRole('button', { name: 'Delete task' })).toBeNull();
    expect(within(head()).getByText('Assigned by Reza · created 7 Nov 09:12')).toBeInTheDocument();
    const overdue = within(head()).getByTestId('task-overdue');
    expect(overdue).toHaveAttribute('data-tone', 'warning');
    expect(within(head()).getByRole('button', { name: 'Mark complete' })).toBeInTheDocument();
  });

  it('a completed task: the completion time on the meta line, no Overdue, no Mark complete (Ask 2)', async () => {
    stubTasks({ tasks: [COMPLETED_ACTION_TASK] });
    renderTasks('/tasks/t1');
    await loaded();
    expect(within(head()).getByText('Assigned by Reza · created 7 Nov 09:12 · completed 9 Nov 14:20')).toBeInTheDocument();
    expect(within(card()).queryByTestId('task-overdue')).toBeNull();
    expect(within(card()).queryByRole('button', { name: 'Mark complete' })).toBeNull();
  });
});

describe('page 28: linked record (ruling 7)', () => {
  it('edit: the action link with the exit glyph and Remove link; Remove link then Save sends linkType null', async () => {
    const calls = stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    const part = within(card()).getByRole('group', { name: 'Linked record' });
    const link = within(part).getByRole('link', { name: 'Investigation action' });
    expect(link).toHaveAttribute('href', '/rca/c1/actions#action-a1');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    fireEvent.click(within(part).getByRole('button', { name: 'Remove link' }));
    fireEvent.click(within(card()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ linkType: null }));
  });

  it('new from an investigation: the link "Investigation" to the investigation', () => {
    stubTasks();
    renderTasks('/tasks/new?linkType=RCA&linkId=c1');
    const part = within(card()).getByRole('group', { name: 'Linked record' });
    expect(within(part).getByRole('link', { name: 'Investigation' })).toHaveAttribute('href', '/rca/c1');
  });
});

describe('page 28: validation and refusals (rulings 10, 11)', () => {
  it('an empty assignee marks its trigger invalid and describes it by the message', async () => {
    actAs('SuperAdmin', '');
    stubTasks();
    renderTasks('/tasks/new');
    fireEvent.click(within(card()).getByRole('button', { name: 'Create task' }));
    const message = await within(card()).findByText('Choose who does it.');
    const trigger = within(card()).getByRole('combobox', { name: /^Assignee/ });
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger.getAttribute('aria-describedby')).toContain(message.id);
    expect(within(card()).getByText('Enter a title.')).toBeInTheDocument();
  });

  it('a refused save shows the reason inline above the buttons, keeps the typing, no red toast', async () => {
    stubTasks({ write: () => jsonResponse(422, errorBody('INVALID_ASSIGNEE', 'assignee is not an active member')) });
    renderTasks('/tasks/t1');
    await loaded();
    fireEvent.change(field(/^Title/), { target: { value: `${TITLE} and check alignment` } });
    fireEvent.click(within(card()).getByRole('button', { name: 'Save changes' }));
    const alert = await within(card()).findByText('The assignee is not an active member of this plant');
    expect(within(card()).getByText('Choose another person.')).toBeInTheDocument();
    const save = within(card()).getByRole('button', { name: 'Save changes' });
    expect(alert.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field(/^Title/)).toHaveValue(`${TITLE} and check alignment`);
    expect(toast).not.toHaveBeenCalledWith(expect.objectContaining({ variant: 'destructive' }));
  });

  it('a create refused for a closed investigation says so', async () => {
    stubTasks({ write: () => jsonResponse(409, errorBody('CASE_CLOSED', 'investigation is closed')) });
    renderTasks('/tasks/new?linkType=RCA&linkId=c9');
    fireEvent.change(field(/^Title/), { target: { value: 'Check alignment' } });
    fireEvent.click(within(card()).getByRole('button', { name: 'Create task' }));
    expect(await within(card()).findByText('The investigation is closed')).toBeInTheDocument();
    expect(within(card()).getByText('Reopen it to add tasks, or remove the link.')).toBeInTheDocument();
  });
});

describe('page 28: Mark complete, Cancel and the way back (rulings 8, 9, 12, 14; Ask 1)', () => {
  it('Mark complete is disabled with its reason while the form has unsaved edits', async () => {
    stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    fireEvent.change(field(/^Title/), { target: { value: `${TITLE}!` } });
    const button = within(head()).getByRole('button', { name: 'Mark complete' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    const reason = document.getElementById(button.getAttribute('aria-describedby') ?? '');
    expect(reason).toHaveTextContent('Save or cancel your changes first.');
    fireEvent.change(field(/^Title/), { target: { value: TITLE } });
    expect(within(head()).getByRole('button', { name: 'Mark complete' })).not.toHaveAttribute('aria-disabled');
  });

  it('Cancel returns to the opener: the list as left, My work, or the Tasks page for anything else', async () => {
    stubTasks();
    const cases: [string, string][] = [
      ['%2Ftasks%3Fstatus%3DOpen', '/tasks?status=Open'],
      ['%2Fmy-queue%3Ftab%3Dtasks', '/my-queue?tab=tasks'],
      ['https%3A%2F%2Fevil.test', '/tasks'],
    ];
    for (const [back, target] of cases) {
      const view = renderTasks(`/tasks/t1?back=${back}`);
      await loaded();
      expect(cancel()).toHaveAttribute('href', target);
      view.unmount();
    }
  });

  it('Delete (confirmed) and Save with nothing changed both return to the opener', async () => {
    const calls = stubTasks();
    const view = renderTasks('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen');
    await loaded();
    fireEvent.click(within(card()).getByRole('button', { name: 'Delete task' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete task' }));
    await waitFor(() => expect(where.current).toBe('/tasks?status=Open'));
    expect(calls.some((call) => call.method === 'DELETE' && call.url.pathname.endsWith('/tasks/t1'))).toBe(true);
    view.unmount();
    renderTasks('/tasks/t1?back=%2Fmy-queue%3Ftab%3Dtasks');
    await loaded();
    fireEvent.click(within(card()).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(where.current).toBe('/my-queue?tab=tasks'));
  });

  it('leaving with edits asks first; Leave and discard goes back; with no edits Cancel leaves at once', async () => {
    stubTasks();
    const view = renderTasks('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen');
    await loaded();
    fireEvent.change(field(/^Description/), { target: { value: 'Check alignment too' } });
    fireEvent.click(cancel());
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(where.current).toBe('/tasks?status=Open'));
    view.unmount();
    renderTasks('/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen');
    await loaded();
    fireEvent.click(cancel());
    await waitFor(() => expect(where.current).toBe('/tasks?status=Open'));
    expect(screen.queryByRole('button', { name: 'Leave and discard' })).toBeNull();
  });

  it('a created task keeps the way back on its own page', async () => {
    stubTasks();
    renderTasks('/tasks/new?back=%2Ftasks%3Fmine%3D1');
    fireEvent.change(field(/^Title/), { target: { value: 'Check alignment' } });
    fireEvent.click(within(card()).getByRole('button', { name: 'Create task' }));
    await waitFor(() => expect(where.current).toBe('/tasks/t-new?back=%2Ftasks%3Fmine%3D1'));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Task created' }));
  });
});

describe('page 28: read-only roles and phones (rulings 13, 15, 18)', () => {
  it('a viewer cannot open a new task form: the refusal and the way back', () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks/new');
    expect(screen.getByRole('heading', { level: 1, name: 'New task' })).toBeInTheDocument();
    expect(screen.getByText('Your role in this plant can view tasks but not create them.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to tasks' })).toHaveAttribute('href', '/tasks');
    expect(screen.queryByRole('textbox', { name: /^Title/ })).toBeNull();
  });

  it('a viewer reads a task: fields disabled, the Read-only hint, Back to tasks, no write control', async () => {
    actAs('viewer');
    stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    expect(field(/^Title/)).toBeDisabled();
    expect(within(head()).getByTestId('read-only-hint')).toHaveTextContent('Read-only');
    expect(within(card()).getByRole('link', { name: 'Back to tasks' })).toHaveAttribute('href', '/tasks');
    for (const name of ['Save changes', 'Mark complete', 'Delete task']) expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cancel' })).toBeNull();
  });

  it('below 640 px the foot reads Save, Cancel, then Delete task', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    stubTasks();
    renderTasks('/tasks/t1');
    await loaded();
    const foot = within(card()).getByTestId('task-form-foot');
    expect([...foot.querySelectorAll('button, a')].map((node) => node.textContent?.trim())).toEqual(['Save changes', 'Cancel', 'Delete task']);
  });
});
