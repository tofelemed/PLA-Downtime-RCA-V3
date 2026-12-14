import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { approvalItem } from '@/test/approval-item';
import { actAs } from '@/test/acting-user';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { FLOW_ROUTE, LOSS_ACCOUNTING, NOW, OWN_RATE, ROWS, renderInbox, stubInbox, where, type InboxWorld } from './page41-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('SuperAdmin', 'admin');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const TITLE = 'Records waiting for a decision';
const world = (rows = [...ROWS], extra: Partial<InboxWorld> = {}): InboxWorld => ({ rows, ...extra });
const inboxReads = (calls: ReturnType<typeof stubInbox>) => calls.filter((call) => call.url.pathname.endsWith('/approval-inbox'));
const card = () => screen.getByRole('region', { name: TITLE });
const table = () => within(card()).getByRole('table', { name: TITLE });
/** the row holding a record title (the nth of several with the same title) */
const rowWith = (title: string, index = 0) => screen.getAllByText(title)[index].closest('tr') as HTMLElement;
const groupHeadings = () => [...table().querySelectorAll('th[scope="rowgroup"]')].map((node) => node.textContent ?? '');
const ready = () => screen.findByText('17 Oct · restatement 2');

describe('page 41: header (owner P01; My work › To approve, owner 13 Dec 2026)', () => {
  it('no title of its own (the tab names it): the workflow select left-aligned above the list (owner 13 Dec), "All approvals" first', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(within(card()).queryByTestId('section-head')).toBeNull();
    const select = within(card()).getByRole('combobox', { name: 'Workflow' }) as HTMLSelectElement;
    expect(select.selectedOptions[0].textContent).toBe('All approvals');
    for (const label of document.querySelectorAll('label')) if (label.textContent === 'Workflow') expect(label).toHaveClass('sr-only');
  });

  it('no filter band: no switch, no Refresh, no "My work", no "?"', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(screen.queryByRole('group', { name: 'Approvals scope' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Refresh/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'My work' })).toBeNull();
    expect(screen.queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
  });

  it('always only what the reader may decide: decidable=true, also from an old ?decidable=0 link', async () => {
    const calls = stubInbox(world());
    renderInbox('/my-queue?tab=approve&decidable=0');
    await ready();
    expect(inboxReads(calls).length).toBeGreaterThan(0);
    expect(inboxReads(calls).every((call) => call.url.searchParams.get('decidable') === 'true')).toBe(true);
  });

  it('kind in the URL: choosing a workflow writes ?kind= and filters on the server', async () => {
    const calls = stubInbox(world());
    renderInbox();
    await ready();
    fireEvent.change(screen.getByRole('combobox', { name: 'Workflow' }), { target: { value: 'change-proposal' } });
    await waitFor(() => expect(where.current).toBe('/my-queue?tab=approve&kind=change-proposal'));
    await waitFor(() => expect(inboxReads(calls).some((call) => call.url.searchParams.get('kind') === 'change-proposal')).toBe(true));
  });
});

describe('page 41: the card and its table (owner P01)', () => {
  it('one compact table, titled for screen readers; one heading row per workflow in the server’s order, no counts', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(within(card()).getByRole('heading', { level: 2, name: TITLE })).toHaveClass('sr-only');
    expect(within(card()).getAllByRole('table')).toHaveLength(1);
    expect(groupHeadings()).toEqual(['Restatement posting', 'Period change proposal', 'Duplicate stop review', 'Plant flow route', 'Period reconciliation', 'Waiting for recompute']);
    for (const text of groupHeadings()) expect(text).not.toMatch(/\(\d+\)/);
    expect(card()).toHaveAttribute('data-testid', 'approval-groups');
  });

  it('a chosen workflow is named by the select only: no heading row', async () => {
    stubInbox(world([FLOW_ROUTE]));
    renderInbox('/my-queue?tab=approve&kind=flow-route');
    await screen.findByText('Alternate route');
    expect(groupHeadings()).toEqual([]);
  });

  it('the pager sits inside the card', async () => {
    const rows = Array.from({ length: 21 }, (_, i) => approvalItem({ id: `p-${i}`, commandId: `p-${i}`, title: `Pending ${i}` }));
    stubInbox(world(rows));
    renderInbox();
    await screen.findByText('Pending 0');
    expect(within(card()).queryByRole('navigation', { name: 'To approve pages' })).not.toBeNull();
  });

  it('a State column on every row, in tone; never "Stale" (a stale review waits for recompute, neutral: owner P02 D11)', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(within(table()).getByRole('columnheader', { name: 'State' })).toBeInTheDocument();
    expect(within(rowWith('17 Oct · restatement 2')).getByTestId('approval-state')).toHaveTextContent('Awaiting posting');
    expect(within(table()).getByText('In review')).toHaveAttribute('data-tone', 'info');
    const waiting = within(table()).getAllByTestId('approval-state').find((node) => node.textContent === 'Waiting for recompute');
    expect(waiting).toBeDefined();
    expect(screen.queryByText('Stale')).toBeNull();
  });
});

describe('page 41: rows (owner P01)', () => {
  it('plain cells: the title in sentence case and the short plant day, no trailing separator, and no link anywhere in the card', async () => {
    stubInbox(world([...ROWS, LOSS_ACCOUNTING]));
    renderInbox();
    await ready();
    for (const title of ['Alternate route', '29 Oct', 'Loss accounting · version 2']) expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getAllByText('17 Oct · restatement 2')).toHaveLength(1);
    expect(within(card()).queryAllByRole('link')).toHaveLength(0);
    expect(card().querySelector('[data-exit-glyph]')).toBeNull();
  });

  it('clicking anywhere on the row opens the approval page, with the inbox address for the way back', async () => {
    stubInbox(world());
    renderInbox('/my-queue?tab=approve&kind=flow-route');
    await screen.findByText('Alternate route');
    const row = rowWith('Alternate route');
    expect(row).toHaveClass('cursor-pointer');
    fireEvent.click(within(row).getByText('unit100'));
    await waitFor(() => expect(where.current).toBe('/approvals/flow-route/fr-1?back=%2Fmy-queue%3Ftab%3Dapprove%26kind%3Dflow-route'));
  });

  it('a row opens from the keyboard too', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const row = rowWith('Alternate route');
    expect(row).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(row, { key: 'Enter' });
    await waitFor(() => expect(where.current).toBe('/approvals/flow-route/fr-1?back=%2Fmy-queue%3Ftab%3Dapprove'));
  });

  it('quick decisions: small outline buttons at one width, Approve before Retire, no arrows; a click on one does not open the row', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const row = rowWith('Alternate route');
    const [approve, retire] = [within(row).getByRole('button', { name: 'Approve' }), within(row).getByRole('button', { name: 'Retire' })];
    for (const button of [approve, retire]) {
      expect(button).toHaveAttribute('data-variant', 'outline');
      expect(button).toHaveClass('h-7', 'min-w-[4.5rem]');
      expect(button.querySelector('[data-exit-glyph]')).toBeNull();
    }
    expect(approve.compareDocumentPosition(retire) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(approve);
    await screen.findByRole('alertdialog');
    expect(where.current).toBe('/my-queue?tab=approve');
  });

  it('separation of duties: the author of a rate draft sees only Retire, and why behind a "!"', async () => {
    actAs('manager_approver', 'reza');
    stubInbox(world([OWN_RATE]));
    renderInbox();
    await screen.findByText('Sustained rate');
    const row = rowWith('Sustained rate');
    expect(within(row).queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(within(row).getByRole('button', { name: 'Retire' })).toBeInTheDocument();
    expect(within(row).getByTestId('approval-row-blocked')).toHaveAccessibleName('A different approver must decide your own request.');
  });

  it('titles name their record (UI review 41.2, 41.10): the period of a change proposal, the stop, the loss accounting version', async () => {
    stubInbox(world([...ROWS, LOSS_ACCOUNTING]));
    renderInbox();
    await ready();
    expect(screen.getAllByText('17 Oct · Shift A')).toHaveLength(3);
    expect(screen.getAllByText('Main drive and gearbox stop')).toHaveLength(2);
    expect(screen.getByText('Loss accounting · version 2')).toBeInTheDocument();
    expect(screen.queryByText('Approved-period change')).toBeNull();
    expect(screen.queryByText('Suggested duplicate stop')).toBeNull();
  });

  it('dates and digits: the short plant form without the zone; tonnes in one digit, the stored value on hover', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(within(rowWith('17 Oct · restatement 2')).getByText('18 Oct 19:39')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/2026-|\(\+/);
    const headline = within(rowWith('17 Oct · Shift A', 2)).getByTestId('approval-headline');
    expect(headline.textContent?.replace(/\s+/g, ' ')).toMatch(/^Attributed 15 t ?→ ?(changes to )?56\.1 t$/);
    expect(within(headline).getByTitle('56.0667')).toBeInTheDocument();
    expect(within(rowWith('Main drive and gearbox stop')).getByTestId('approval-headline').textContent).toBe('Start 25\u00a0Oct\u00a006:12');
  });

  it('RCA closure (UI review 41.8): the line names who requested it, never the title again and never "case"', async () => {
    const title = 'Demo: Cutter knife breakage on the Underwater Pelletizer (fix not effective)';
    const closure = (id: string, headline: ApprovalItem['headline']) =>
      approvalItem({
        id, commandId: id, kind: 'rca-closure', kindLabel: 'RCA closure', title, state: 'Closure Review', resource: null, actions: [], unitName: 'Pelletizer',
        createdAt: '2026-11-13T05:00:00.000000Z', version: null, requiredRoles: ['manager_approver'], reviewHref: `/rca/${id}#rca-workflow`, headline,
      });
    const requester = { key: 'closureRequestedBy', label: 'Closure requested by', before: null, after: 'Viktor Petrov', unit: null, currency: null, format: 'text' as const, group: null, changed: false };
    stubInbox(world([closure('rca-1', requester), closure('rca-2', null)]));
    renderInbox();
    await screen.findAllByText(title);
    expect(within(rowWith(title)).getByTestId('approval-headline').textContent).toBe('Closure requested by Viktor Petrov');
    expect(within(rowWith(title, 1)).queryByTestId('approval-headline')).toBeNull();
    // the row's screen-reader action text ("Open the approval …") is the only other mention
    for (const index of [0, 1]) expect(within(rowWith(title, index)).getAllByText(title, { exact: false }).filter((node) => !node.classList.contains('sr-only'))).toHaveLength(1);
    expect(within(table()).queryByText(/\bcase\b/i)).toBeNull();
  });

  it('phone rows: one stacked column holding every fact and the decisions', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubInbox(world());
    renderInbox();
    await ready();
    expect(within(table()).getAllByRole('columnheader')).toHaveLength(1);
    const cell = within(rowWith('17 Oct · restatement 2')).getByTestId('approval-stacked-row');
    expect(cell.textContent?.replace(/\u00a0/g, ' ')).toContain('HDPE Extruder 1 · 18 Oct 19:39');
    expect(within(cell).getByTestId('approval-state')).toHaveTextContent('Awaiting posting');
    expect(within(rowWith('17 Oct · Shift A')).getByTestId('approval-headline')).toBeInTheDocument();
    expect(within(rowWith('Alternate route')).getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });
});

describe('page 41: empty and error', () => {
  it('empty: nothing waits for the reader’s decision, no table', async () => {
    stubInbox(world([]));
    renderInbox();
    expect(await screen.findByText('Nothing waits for your decision.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(document.body.textContent).not.toContain('Only what I can decide');
  });

  it('empty in a chosen workflow names it', async () => {
    stubInbox(world([]));
    renderInbox('/my-queue?tab=approve&kind=demand-status');
    expect(await screen.findByText('No demand statuses wait for your decision.')).toBeInTheDocument();
  });

  it('a failed request shows Retry and no empty text', async () => {
    stubInbox(world([], { fail: true }));
    renderInbox();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('Nothing waits for your decision.')).toBeNull();
  });
});

describe('page 41: the quick decision dialog (Ask 42.2, A8)', () => {
  it('shows what changes, not the record dump; confirming decides and the row leaves the list', async () => {
    const calls = stubInbox(world());
    renderInbox();
    await ready();
    fireEvent.click(within(rowWith('Alternate route')).getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByTestId('approval-changes')).toHaveAttribute('data-mode', 'full');
    expect(within(dialog).getByTestId('approval-changes-basis')).toHaveTextContent('New record');
    expect(within(dialog).queryByText('Current record details')).toBeNull();
    expect(within(dialog).queryByText('Open full workspace')).toBeNull();
    expect(within(dialog).getByTestId('approval-dialog-line')).toHaveTextContent('Plant flow route · unit100 · Version 1');
    const confirm = within(dialog).getByRole('button', { name: 'Approve' });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1));
    const post = calls.find((call) => call.method === 'POST');
    expect(post?.url.pathname).toMatch(/\/flow-routes\/fr-1\/approve$/);
    expect(post?.body).toEqual({ supersede: false });
    expect(post?.headers.get('Idempotency-Key')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Alternate route')).toBeNull());
  });

  it('reason required: Reject waits for a reason and says so beside the button', async () => {
    const disposition = approvalItem({ id: 'd-1', commandId: 'd-1', kind: 'disposition', kindLabel: 'Quality disposition', title: 'LOT-7 · scrap', state: 'proposed', resource: 'lot-dispositions', supersede: false, version: null, actions: [{ action: 'reject', disabledReason: null }] });
    stubInbox(world([disposition, FLOW_ROUTE]));
    renderInbox();
    await screen.findByText('LOT-7 · scrap');
    fireEvent.click(within(rowWith('LOT-7 · scrap')).getByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText('Enter a reason to reject.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Lab certificate missing' } });
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeEnabled();
    expect(within(dialog).queryByText('Enter a reason to reject.')).toBeNull();
  });
});
