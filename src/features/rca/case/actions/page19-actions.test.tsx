import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { renderWorkspace, stubWorkspace, viewportMatcher } from '../page19-render';
import { ACTION_ANSWERS, CORRECTIVE, LEILA_ACTION, OMID_ACTION, PREVENTIVE } from './page19-actions-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** the tab is a lazy chunk: its first render may take longer than the default second under load */
const LAZY = { timeout: 15000 };
const recCard = () => screen.findByTestId('recommendations-card', {}, LAZY);
const actionsCard = () => screen.findByTestId('actions-card', {}, LAZY);
const rowOf = async (title: string) => (await screen.findByText(title, { selector: 'h3' }, LAZY)).closest('li') as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  stubWorkspace({ answers: ACTION_ANSWERS });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('page 19 phase E: recommendations (rulings 32, 33; Ask 7)', () => {
  it('one help, no count, the filters on one line without visible labels, and "Tasks" leaving the page', async () => {
    renderWorkspace('/rca/c1/actions');
    const card = await recCard();
    expect(within(card).getByRole('heading', { level: 2, name: 'Recommendations' })).toBeInTheDocument();
    expect(within(card).queryByTestId('card-count')).toBeNull();
    expect(card).not.toHaveTextContent('2 · 2 closed');
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    expect(within(card).getByRole('searchbox', { name: 'Search recommendations' })).toHaveAttribute('placeholder', 'Title or description');
    // an estimated cost nobody typed names its absence (Ask 4 words), never a dash
    expect(within(card).getByRole('cell', { name: 'Not stated' })).toBeInTheDocument();
    expect(within(card).queryByText('Search recommendations')).toBeNull();
    const status = within(card).getByRole('combobox', { name: 'Status' });
    const priority = within(card).getByRole('combobox', { name: 'Priority' });
    expect(status).toHaveDisplayValue('All statuses');
    expect(priority).toHaveDisplayValue('All priorities');
    expect(card.querySelector(`label[for="${status.id}"]`)).toHaveClass('sr-only');
    const tasks = within(card).getByRole('link', { name: 'Tasks' });
    expect(tasks).toHaveAttribute('href', '/tasks');
    expect(tasks.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(screen.queryByText('Open Task Management')).toBeNull();
  });

  it('the status badge carries its glyph; an empty priority reads "Not set"; dates are short plant days', async () => {
    renderWorkspace('/rca/c1/actions');
    const table = within(await recCard()).getByTestId('rec');
    const done = within(table).getAllByText('Done', { selector: '[data-tone]' });
    expect(done[0]).toHaveAttribute('data-tone', 'success');
    expect(done[0].querySelector('svg')).not.toBeNull();
    expect(table).toHaveTextContent('Not set');
    expect(table).toHaveTextContent('19 Oct');
    expect(table).toHaveTextContent('1250.50');
    expect(table.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('the help names the statuses, the closure rule, tasks and the unrecorded currency of the estimated cost', async () => {
    renderWorkspace('/rca/c1/actions');
    fireEvent.click(within(await recCard()).getByRole('button', { name: 'About this card: Recommendations' }));
    const help = await screen.findByRole('dialog', { name: 'About recommendations' });
    expect(help).toHaveTextContent('When the closure is approved');
    expect(help).toHaveTextContent('a done task never completes an action');
    expect(help).toHaveTextContent('no currency is recorded with it');
  });

  it('a writer on an open investigation: create task, add, then Tasks; an operator sees no estimated cost', async () => {
    const { unmount } = renderWorkspace('/rca/c2/actions');
    const card = await recCard();
    await within(card).findByRole('link', { name: /Add recommendation/ });
    const head = within(card).getByRole('link', { name: 'Tasks' }).parentElement as HTMLElement;
    expect([...head.querySelectorAll('button, a')].filter((el) => !el.getAttribute('aria-label')?.startsWith('About')).map((el) => el.textContent?.trim())).toEqual(['Create investigation task', 'Add recommendation', 'Tasks']);
    expect(within(card).getByRole('columnheader', { name: 'Est. cost' })).toBeInTheDocument();
    unmount();
    actAs('operator', 'u-omid');
    renderWorkspace('/rca/c1/actions');
    expect(within(await recCard()).queryByRole('columnheader', { name: 'Est. cost' })).toBeNull();
  });

  it('below 640 px each recommendation stacks: title and status, then priority · owner · due, then its actions', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    renderWorkspace('/rca/c1/actions');
    const card = await recCard();
    const stacked = await within(card).findAllByTestId('rec-stacked');
    expect(stacked).toHaveLength(2);
    expect(stacked[0]).toHaveTextContent('Restore gearbox function');
    expect(stacked[0]).toHaveTextContent('High priority · Omid · due 19 Oct');
    expect(stacked[1]).toHaveTextContent('Priority not set · Leila · due 15 Nov · est. cost 1250.50');
    expect(within(stacked[0]).getByRole('link', { name: /Corrective: replace/ })).toHaveAttribute('href', `/rca/c1/actions#action-${CORRECTIVE.id}`);
    expect(within(card).queryByRole('columnheader', { name: 'Priority' })).toBeNull();
  });
});

describe('page 19 phase E: actions (rulings 10, 34–36; Ask 4)', () => {
  it('one help and no count; a closed investigation shows each status as a badge, never a disabled select', async () => {
    renderWorkspace('/rca/c1/actions');
    const card = await actionsCard();
    expect(within(card).queryByTestId('card-count')).toBeNull();
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    for (const action of [CORRECTIVE, PREVENTIVE]) {
      const row = await rowOf(action.title);
      expect(within(row).queryByRole('combobox')).toBeNull();
      expect(within(row).getByTestId('action-status')).toHaveTextContent(/^Done$/);
      expect(within(row).getByTestId('action-status')).toHaveAttribute('data-tone', 'success');
    }
  });

  it('verification badges take their tone and glyph; an absent verifier and method read in words', async () => {
    renderWorkspace('/rca/c1/actions');
    const corrective = await rowOf(CORRECTIVE.title);
    expect(within(corrective).getByTestId('verification-status')).toHaveTextContent('No verification planned');
    expect(within(corrective).getByTestId('verification-status')).toHaveAttribute('data-tone', 'neutral');
    const meta = within(corrective).getByTestId('action-meta');
    expect(within(meta).getByText('Verifier').nextSibling).toHaveTextContent('Not named');
    expect(within(meta).getByText('Verification method').nextSibling).toHaveTextContent('Not stated');
    const preventive = await rowOf(PREVENTIVE.title);
    const verdict = within(preventive).getByTestId('verification-status');
    expect(verdict).toHaveTextContent('Not enough evidence yet');
    expect(verdict).toHaveAttribute('data-tone', 'warning');
    expect(verdict.querySelector('svg')).not.toBeNull();
  });

  it('the head line reads title, status, verification, Verify now, then Edit (writers, open investigation)', async () => {
    renderWorkspace('/rca/c2/actions');
    const row = await rowOf(LEILA_ACTION.title);
    const head = within(row).getByTestId('action-head');
    const order = [...head.querySelectorAll('h3, select, [data-testid="verification-status"], button')].map((el) => el.tagName === 'SELECT' ? 'status' : el.textContent?.trim());
    expect(order).toEqual([LEILA_ACTION.title, 'status', 'Verification due', 'Verify now', 'Edit']);
    expect(within(head).getByTestId('verification-status')).toHaveAttribute('data-tone', 'warning');
    expect(within(await rowOf(OMID_ACTION.title)).getByTestId('verification-status')).toHaveAttribute('data-tone', 'info');
  });

  it('owner access: Leila moves her own action between open and in progress; the other rows show badges', async () => {
    actAs('production_engineer', 'u-leila');
    renderWorkspace('/rca/c2/actions');
    const mine = await rowOf(LEILA_ACTION.title);
    const select = within(mine).getByRole('combobox', { name: `Status of ${LEILA_ACTION.title}` });
    expect([...select.querySelectorAll('option')].map((option) => option.value)).toEqual(['open', 'in_progress']);
    const other = await rowOf(OMID_ACTION.title);
    expect(within(other).queryByRole('combobox')).toBeNull();
    expect(within(other).getByTestId('action-status')).toHaveTextContent('Open');
    expect(within(other).queryByTestId('edit-action')).toBeNull();
  });

  it('a completed task with the action still open is a warning note under the row, not a badge', async () => {
    renderWorkspace('/rca/c2/actions');
    const hint = within(await rowOf(OMID_ACTION.title)).getByTestId('action-task-completed-hint');
    expect(hint).toHaveAttribute('role', 'status');
    expect(hint).not.toHaveAttribute('data-tone');
    expect(hint).toHaveTextContent('Task completed — record completion evidence to complete the action');
  });

  it('"Evidence & effectiveness" in titled parts; the realised difference says fewer than expected, with no minus', async () => {
    renderWorkspace('/rca/c1/actions');
    const row = await rowOf(PREVENTIVE.title);
    const details = within(row).getByTestId('action-details');
    fireEvent.click(within(details).getByText('Evidence & effectiveness'));
    expect(within(details).getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent)).toEqual(['Completion', 'Baseline', 'Verdict', 'Realized']);
    const realized = within(details).getByTestId('realized');
    expect(realized).toHaveTextContent('0.01 fewer recurrences than expected (expected 0.01, observed 0.00)');
    expect(realized.textContent).not.toMatch(/-\s?0/);
    expect(within(details).getByTestId('verdict-badge')).toHaveAttribute('data-tone', 'warning');
    expect(within(details).getByTestId('exposure-coverage')).toHaveTextContent('86 d 4 h without data');
    expect(details).toHaveTextContent('Done on 18 Oct, evidence checked by Farid');
    expect(details.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('each action is a deep-link target named in words; a recommendation opens its action', async () => {
    renderWorkspace('/rca/c1/actions');
    const row = await rowOf(PREVENTIVE.title);
    expect(row).toHaveAttribute('id', `action-${PREVENTIVE.id}`);
    expect(row).toHaveAttribute('data-highlight-label', `the action "${PREVENTIVE.title}"`);
    expect(screen.getByTestId('actions-anchor')).toHaveAttribute('id', 'rca-actions');
    const link = within(screen.getByTestId('rec')).getByRole('link', { name: new RegExp(PREVENTIVE.title) });
    expect(link).toHaveAttribute('href', `/rca/c1/actions#action-${PREVENTIVE.id}`);
    expect(link.querySelector('[data-tone="success"] svg')).not.toBeNull();
  });

  it('the Actions help covers separation of duties, owners, verification, thresholds, verdicts, the realized scaling and the baseline correction', async () => {
    renderWorkspace('/rca/c1/actions');
    fireEvent.click(within(await actionsCard()).getByRole('button', { name: 'About this card: Actions' }));
    const help = await screen.findByRole('dialog', { name: 'About actions' });
    for (const heading of ['What it shows', 'Done', 'Owners', 'Verification', 'Thresholds', 'Verdict', 'Realized', 'Baseline correction']) {
      expect(within(help).getByRole('heading', { name: heading })).toBeInTheDocument();
    }
    expect(help).toHaveTextContent('Owned actions with due dates, verified against a baseline after their window.');
    expect(help).toHaveTextContent('scaled to the verification window by run hours, the same run hours as the effectiveness verdict');
    expect(help).toHaveTextContent('when nothing ran in the window, nothing was expected');
    expect(help).toHaveTextContent('Calendar days are used instead when the baseline has no run hours or the window’s run time is not known (no state data)');
    expect(help).toHaveTextContent('When state data covers only part of the window, the figure is less certain; the verdict says so.');
    await waitFor(() => expect(help.textContent).not.toMatch(/server/i));
  });
});
