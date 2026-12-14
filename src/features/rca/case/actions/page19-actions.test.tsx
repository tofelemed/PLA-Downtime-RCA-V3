import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { NOW } from '../page19-fixtures';
import { recordWhere, renderWorkspace, stubWorkspace, viewportMatcher, where } from '../page19-render';
import { CaseWorkspacePage } from '../case-workspace-page';
import { WhereProbe } from '../page19-where-probe';
import { ACTION_ANSWERS, CORRECTIVE, LEILA_ACTION, OMID_ACTION, PREVENTIVE } from './page19-actions-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

/** the tab is a lazy chunk: its first render may take longer than the default second under load */
const LAZY = { timeout: 15000 };
const recCard = () => screen.findByTestId('recommendations-card', {}, LAZY);
const actionsCard = () => screen.findByTestId('actions-card', {}, LAZY);
const rowOf = async (title: string) => (await within(await actionsCard()).findByText(title, {}, LAZY)).closest('tr') as HTMLElement;
const record = () => screen.findByTestId('action-record', {}, LAZY);
/** the harness takes a path and a hash; an address with a query renders here */
const renderAt = (address: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[address]}>
        <WhereProbe onChange={recordWhere} />
        <Routes>
          <Route path="/rca/:caseId/*" element={<CaseWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const headerButtons = (scope: HTMLElement) => [...(scope.querySelector('header') as HTMLElement).querySelectorAll('button')].map((button) => button.textContent?.trim());

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin', 'u-farid');
  stubWorkspace({ answers: ACTION_ANSWERS });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('P03 actions tab: recommendations (D10, §5–§6)', () => {
  it('filters in the card head, no "?" and no count, "Add recommendation" at its end; the cost reads USD', async () => {
    const { unmount } = renderWorkspace('/rca/c2/actions');
    const card = await recCard();
    expect(within(card).getByRole('heading', { level: 2, name: 'Recommendations' })).toBeInTheDocument();
    expect(within(card).queryByTestId('card-count')).toBeNull();
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    const filters = within(card).getByTestId('section-filters');
    expect(within(filters).getByRole('searchbox', { name: 'Search recommendations' })).toHaveAttribute('placeholder', 'Title or description');
    expect(within(filters).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('All statuses');
    expect(within(filters).getByRole('combobox', { name: 'Priority' })).toHaveDisplayValue('All priorities');
    expect(within(card).getByRole('link', { name: 'Add recommendation' })).toHaveAttribute('href', '/rca/c2/actions/recommendations/new');
    expect(within(card).queryByRole('button', { name: 'Create investigation task' })).toBeNull();
    expect(within(card).queryByRole('link', { name: 'Tasks' })).toBeNull();
    expect(within(card).getByRole('columnheader', { name: 'Est. cost (USD)' })).toBeInTheDocument();
    unmount();
    actAs('operator', 'u-omid');
    renderWorkspace('/rca/c1/actions');
    const closed = await recCard();
    expect(within(closed).queryByRole('columnheader', { name: /Est. cost/ })).toBeNull();
    expect(within(closed).queryByRole('link', { name: 'Add recommendation' })).toBeNull();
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

  it('below 640 px each recommendation stacks; its actions open their record pages', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    renderWorkspace('/rca/c1/actions');
    const stacked = await within(await recCard()).findAllByTestId('rec-stacked');
    expect(stacked[0]).toHaveTextContent('High priority · Omid · due 19 Oct');
    expect(within(stacked[0]).getByRole('link', { name: /Corrective: replace/ })).toHaveAttribute('href', `/rca/c1/actions/${CORRECTIVE.id}`);
  });

  it("a writer's row opens the recommendation dialog at the former page address", async () => {
    renderWorkspace('/rca/c2/actions');
    fireEvent.click(within(await recCard()).getByText('Train the fitters on oil sampling'));
    expect(await screen.findByRole('dialog', { name: 'Edit recommendation' }, LAZY)).toBeInTheDocument();
    expect(where.current).toBe('/rca/c2/actions/recommendations/rec-open/edit');
  });
});

describe('P03 actions tab: the actions table (D9)', () => {
  it('Action · Type · Owner · Due · Status · Verification · Verdict; a closed investigation shows each status as a badge', async () => {
    renderWorkspace('/rca/c1/actions');
    const card = await actionsCard();
    expect(card).toHaveAttribute('id', 'rca-actions');
    expect(within(card).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Action', 'Type', 'Owner', 'Due', 'Status', 'Verification', 'Verdict']);
    const corrective = await rowOf(CORRECTIVE.title);
    expect(within(corrective).queryByRole('combobox')).toBeNull();
    expect(within(corrective).getByTestId('action-status')).toHaveTextContent(/^Done$/);
    expect(within(corrective).getByTestId('verification-status')).toHaveTextContent('Not planned');
    expect(corrective).toHaveTextContent('Not verified yet');
    expect(corrective).toHaveTextContent('Repair');
    const preventive = await rowOf(PREVENTIVE.title);
    expect(within(preventive).getByTestId('verdict-badge')).toHaveAttribute('data-tone', 'warning');
    expect(within(card).queryByRole('link', { name: 'Add action' })).toBeNull();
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
    expect(screen.queryByRole('link', { name: 'Add action' })).toBeNull();
  });

  it('writers: "Add action" opens the step form; the whole row opens the action page; the row select does not', async () => {
    renderWorkspace('/rca/c2/actions');
    const card = await actionsCard();
    expect(within(card).getByRole('link', { name: 'Add action' })).toHaveAttribute('href', '/rca/c2/actions/new');
    const row = await rowOf(LEILA_ACTION.title);
    fireEvent.click(within(row).getByRole('combobox', { name: `Status of ${LEILA_ACTION.title}` }));
    expect(where.current).toBe('/rca/c2/actions');
    fireEvent.click(within(row).getByText(LEILA_ACTION.title));
    await waitFor(() => expect(where.current).toBe(`/rca/c2/actions/${LEILA_ACTION.id}`));
  });

  it('choosing Cancelled in a row asks why first', async () => {
    renderWorkspace('/rca/c2/actions');
    const row = await rowOf(OMID_ACTION.title);
    fireEvent.change(within(row).getByRole('combobox', { name: `Status of ${OMID_ACTION.title}` }), { target: { value: 'cancelled' } });
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByRole('heading', { name: `Cancel "${OMID_ACTION.title}"?` })).toBeInTheDocument();
    expect(where.current).toBe('/rca/c2/actions');
  });

  it('the old address #action-<id> opens the action page', async () => {
    renderWorkspace('/rca/c2/actions#action-b1');
    await waitFor(() => expect(where.current).toBe('/rca/c2/actions/b1'), LAZY);
  });

  it('the old address ?recommendation=<id> opens the step form, keeping the query', async () => {
    renderAt('/rca/c2/actions?recommendation=rec-open');
    await waitFor(() => expect(where.current).toBe('/rca/c2/actions/new?recommendation=rec-open'), LAZY);
  });
});

describe('P03 action record page (D9, D14)', () => {
  it('"<investigation> › <action>", the label row, then Plan · Completion · Effectiveness · Task', async () => {
    renderWorkspace(`/rca/c1/actions/${PREVENTIVE.id}`);
    const page = await record();
    expect(within(page).getByRole('heading', { level: 1, name: PREVENTIVE.title })).toBeInTheDocument();
    expect(within(page).getByTestId('page-parent')).toHaveAttribute('href', '/rca/c1/actions');
    // the workspace's sub page frame (D16): one title, the investigation's label row kept, no tab row
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(within(page).getByRole('region', { name: 'Investigation state' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Investigation sections' })).toBeNull();
    const labels = within(page).getByTestId('action-labels');
    expect(within(labels).getByTestId('action-status')).toHaveTextContent('Done');
    expect(labels).toHaveTextContent('Procedure change');
    expect(labels).toHaveTextContent('Owner Leila');
    expect(within(page).getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Plan', 'Completion', 'Effectiveness', 'Task']);
    expect(within(page).getByTestId('action-verifier')).toHaveTextContent('Farid');
    expect(within(page).getByTestId('action-method')).toHaveTextContent('Record review');
    expect(within(page).getByTestId('action-completed')).toHaveTextContent('18 Oct, evidence checked by Farid');
    for (const card of ['action-plan', 'action-completion', 'action-effectiveness', 'action-task-card']) expect(within(page).getByTestId(card).textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('D14: "Not enough evidence yet" shows "Not verifiable yet" with the coverage on hover, never a realized figure', async () => {
    renderWorkspace(`/rca/c1/actions/${PREVENTIVE.id}`);
    const card = within(await record()).getByTestId('action-effectiveness');
    expect(within(card).getByTestId('verdict-badge')).toHaveTextContent('Not enough evidence yet');
    const realized = within(card).getByTestId('realized-not-verifiable');
    expect(realized).toHaveTextContent(/^Not verifiable yet/);
    expect(realized.getAttribute('title')).toMatch(/State-data coverage: after the action 2.4\s?% \(minimum 95\s?%\)/);
    expect(realized.getAttribute('title')).toContain('Only 17.7 run hours after the action');
    expect(card).not.toHaveTextContent('fewer recurrences');
    expect(within(card).getByTestId('baseline-criteria')).toHaveTextContent(/≥ 50\s?% fewer · ≥ 720 run h · policy v1/);
    expect(within(card).getByTestId('coverage-warning')).toBeInTheDocument();
    expect(within(card).getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
  });

  it('an effective verdict shows the realized difference in words, with no minus', async () => {
    const effectiveness = { ...PREVENTIVE.postAction!.effectiveness!, verdict: 'effective' as const };
    const effective = { ...PREVENTIVE, verdict: 'effective' as const, postAction: { ...PREVENTIVE.postAction!, effectiveness } };
    stubWorkspace({ answers: [[/\/rcas\/c1\/actions$/, () => [CORRECTIVE, effective]], ...ACTION_ANSWERS] });
    renderWorkspace(`/rca/c1/actions/${PREVENTIVE.id}`);
    const realized = within(await record()).getByTestId('realized');
    expect(realized).toHaveTextContent('0.01 fewer recurrences than expected (expected 0.01, observed 0)');
    expect(realized.textContent).not.toMatch(/-\s?0/);
  });

  it('a writer gets More, Edit, Verify now and Mark done in the header; More holds the status moves', async () => {
    renderWorkspace(`/rca/c2/actions/${LEILA_ACTION.id}`);
    const page = await record();
    expect(headerButtons(page)).toEqual(['More', 'Edit', 'Verify now', 'Mark done']);
    expect(within(page).getByTestId('mark-done')).toBeEnabled();
    fireEvent.pointerDown(within(page).getByTestId('action-more'), { button: 0, pointerType: 'mouse' });
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Set back to open', 'Cancel action…']);
  });

  it('a writer who owns the action sees Mark done disabled with the separation-of-duties reason on hover', async () => {
    actAs('reliability_engineer', 'u-leila');
    renderWorkspace(`/rca/c2/actions/${LEILA_ACTION.id}`);
    const done = within(await record()).getByTestId('mark-done');
    expect(done).toBeDisabled();
    await waitFor(() => expect(done).toHaveAttribute('title', expect.stringMatching(/You own this action/)));
  });

  it('the owner who is not a writer: status moves and Save evidence only, never Mark done, type or date', async () => {
    actAs('production_engineer', 'u-leila');
    renderWorkspace(`/rca/c2/actions/${LEILA_ACTION.id}`);
    const page = await record();
    expect(headerButtons(page)).toEqual(['More']);
    const completion = within(page).getByTestId('action-completion');
    expect(within(completion).getByTestId('save-evidence')).toBeEnabled();
    expect(within(completion).getByLabelText('Evidence reference')).toBeInTheDocument();
    expect(within(completion).queryByLabelText('Type of action')).toBeNull();
  });

  it('a reader sees the facts only; a completed task with the action still open is the Task card\'s "!"', async () => {
    actAs('viewer', 'u-sara');
    renderWorkspace(`/rca/c2/actions/${OMID_ACTION.id}`);
    const page = await record();
    expect(page.querySelector('header button')).toBeNull();
    expect(within(page).queryByTestId('save-evidence')).toBeNull();
    expect(within(page).getByTestId('evidence-expected')).toHaveTextContent('A revised procedure or record reference');
    const task = within(page).getByTestId('action-task-card');
    expect(within(task).getByTestId('action-task-completed-hint')).toHaveAccessibleName(/Task completed/);
  });

  it('Mark done sends the Completion card\'s evidence with the status (same PATCH)', async () => {
    const answer = vi.mocked(fetch);
    const patches: unknown[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') patches.push(JSON.parse(String(init.body)));
      return answer(input, init);
    }));
    renderWorkspace(`/rca/c2/actions/${LEILA_ACTION.id}`);
    const page = await record();
    fireEvent.change(within(page).getByLabelText('Evidence reference'), { target: { value: 'WO-77' } });
    fireEvent.click(within(page).getByTestId('mark-done'));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toMatchObject({ completionEvidenceRef: 'WO-77', status: 'done' });
  });

  it('an action not on this investigation goes back to its Actions tab', async () => {
    renderWorkspace('/rca/c2/actions/zzz');
    await waitFor(() => expect(where.current).toBe('/rca/c2/actions'), LAZY);
  });
});
