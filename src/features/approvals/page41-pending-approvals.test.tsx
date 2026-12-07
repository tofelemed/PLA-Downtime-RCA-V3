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

const world = (rows = [...ROWS], extra: Partial<InboxWorld> = {}): InboxWorld => ({ rows, ...extra });
const inboxReads = (calls: ReturnType<typeof stubInbox>) => calls.filter((call) => call.url.pathname.endsWith('/approval-inbox'));
const card = () => screen.getByRole('region', { name: 'Records waiting for a decision' });
const group = (kind: string) => screen.getAllByTestId('approval-group').find((node) => node.getAttribute('data-kind') === kind) as HTMLElement;
const rowOf = (kind: string, index = 0) => within(group(kind)).getAllByRole('row').slice(1)[index];
const ready = () => screen.findByRole('table', { name: 'Waiting for a decision: Restatement posting' });

describe('page 41: header and band (rulings 1–4, 20)', () => {
  it('header: the eyebrow "Overview" above "Pending approvals"', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const h1 = screen.getByRole('heading', { level: 1, name: 'Pending approvals' });
    expect(h1.parentElement?.textContent).toContain('Overview');
  });

  it('band: the workflow select named by its options, the switch, Refresh and "My work ↗"', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const band = screen.getByRole('group', { name: 'Approvals scope' });
    const select = within(band).getByRole('combobox', { name: 'Workflow' }) as HTMLSelectElement;
    expect(select.selectedOptions[0].textContent).toBe('All my approval roles');
    expect(within(band).getByRole('switch', { name: 'Only what I can decide' })).toBeChecked();
    expect(within(band).getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
    const myWork = within(band).getByRole('link', { name: 'My work' });
    expect(myWork).toHaveAttribute('href', '/my-queue');
    expect(myWork.querySelector('[data-exit-glyph]')).not.toBeNull();
    for (const label of document.querySelectorAll('label')) if (label.textContent === 'Workflow') expect(label).toHaveClass('sr-only');
  });

  it('default switch (Ask 41.1): on, in the request; off is ?decidable=0 and drops the key', async () => {
    const calls = stubInbox(world());
    renderInbox();
    await ready();
    expect(inboxReads(calls)[0].url.searchParams.get('decidable')).toBe('true');
    fireEvent.click(screen.getByRole('switch', { name: 'Only what I can decide' }));
    await waitFor(() => expect(where.current).toBe('/approvals?decidable=0'));
    await waitFor(() => expect(inboxReads(calls).some((call) => !call.url.searchParams.has('decidable'))).toBe(true));
  });

  it('at ?decidable=0 the switch is off', async () => {
    stubInbox(world());
    renderInbox('/approvals?decidable=0');
    await ready();
    expect(screen.getByRole('switch', { name: 'Only what I can decide' })).not.toBeChecked();
  });

  it('kind in the URL: choosing a workflow writes ?kind= and keeps the switch’s key', async () => {
    const calls = stubInbox(world());
    renderInbox('/approvals?decidable=0');
    await ready();
    fireEvent.change(screen.getByRole('combobox', { name: 'Workflow' }), { target: { value: 'change-proposal' } });
    await waitFor(() => expect(where.current).toBe('/approvals?decidable=0&kind=change-proposal'));
    await waitFor(() => expect(inboxReads(calls).some((call) => call.url.searchParams.get('kind') === 'change-proposal')).toBe(true));
  });

  it('refreshing: the button reads "Refreshing…" and is busy while the refetch runs', async () => {
    let release!: (response: Response) => void;
    const hold = new Promise<Response>((resolve) => { release = resolve; });
    stubInbox(world([...ROWS], { hold }));
    renderInbox();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    const busy = await screen.findByRole('button', { name: 'Refreshing…' });
    expect(busy).toHaveAttribute('aria-busy', 'true');
    release(new Response(JSON.stringify({ items: ROWS, nextCursor: null, asOf: NOW, scope: { tenantId: 'tenant-a' } }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    expect(await screen.findByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });
});

describe('page 41: the card and its groups (rulings 5–8)', () => {
  it('one card: titled for screen readers, one help, the groups as h3 in the server’s order, no counts, the pager inside', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Records waiting for a decision' })).toHaveClass('sr-only');
    expect(within(card()).getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
    expect(within(card()).getByRole('button', { name: 'About this card: Records waiting for a decision' })).toBeInTheDocument();
    const headings = within(card()).getAllByRole('heading', { level: 3 }).map((node) => node.textContent ?? '');
    const order = ['Restatement posting', 'Period change proposal', 'Duplicate stop review'].map((label) => headings.findIndex((text) => text.startsWith(label)));
    expect(order.every((index, i) => index >= 0 && (i === 0 || index > order[i - 1]))).toBe(true);
    for (const text of headings) expect(text).not.toMatch(/\(\d+\)/);
    expect(card()).toHaveAttribute('data-testid', 'approval-groups');
  });

  it('the pager sits inside the card', async () => {
    const rows = Array.from({ length: 21 }, (_, i) => approvalItem({ id: `p-${i}`, commandId: `p-${i}`, title: `Pending ${i}` }));
    stubInbox(world(rows));
    renderInbox();
    await screen.findByText('Pending 0');
    expect(within(card()).queryByRole('navigation', { name: 'Pending approvals pages' })).not.toBeNull();
  });

  it('state once: a constant state in the heading, a State column only where the states differ; never "Stale"', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const postings = group('finance-posting');
    expect(within(within(postings).getByRole('heading', { level: 3 })).getByTestId('approval-state')).toHaveTextContent('Awaiting posting');
    expect(within(postings).queryByRole('columnheader', { name: 'State' })).toBeNull();
    const reviews = group('period-review');
    expect(within(within(reviews).getByRole('heading', { level: 3 })).queryByTestId('approval-state')).toBeNull();
    expect(within(reviews).getByRole('columnheader', { name: 'State' })).toBeInTheDocument();
    expect(within(reviews).getByText('In review')).toHaveAttribute('data-tone', 'info');
    const changed = within(reviews).getByText('In review (inputs changed)');
    expect(changed).toHaveAttribute('data-tone', 'warning');
    expect(changed.querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Stale')).toBeNull();
  });
});

describe('page 41: rows (rulings 9–14, 18)', () => {
  it('title link: sentence case, short plant day, no trailing separator, the inbox address handed over', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const route = within(group('flow-route')).getByRole('link', { name: 'Alternate route' });
    expect(route).toHaveAttribute('href', '/approvals/flow-route/fr-1?back=%2Fapprovals');
    expect(within(group('finance-posting')).getAllByRole('link', { name: '17 Oct · restatement 2' })).toHaveLength(1);
    expect(within(group('period-review')).getByRole('link', { name: '29 Oct' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Review & decide|^View$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Review & decide|^View$/ })).toBeNull();
  });

  it('clicking the row opens the approval page', async () => {
    stubInbox(world());
    renderInbox('/approvals?kind=flow-route');
    await screen.findByRole('link', { name: 'Alternate route' });
    fireEvent.click(within(rowOf('flow-route')).getByText('unit100'));
    await waitFor(() => expect(where.current).toBe('/approvals/flow-route/fr-1?back=%2Fapprovals%3Fkind%3Dflow-route'));
  });

  it('quick decisions: small outline buttons, Approve before Retire', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    const row = rowOf('flow-route');
    const [approve, retire] = [within(row).getByRole('button', { name: 'Approve' }), within(row).getByRole('button', { name: 'Retire' })];
    expect(approve).toHaveAttribute('data-variant', 'outline');
    expect(retire).toHaveAttribute('data-variant', 'outline');
    expect(approve.compareDocumentPosition(retire) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('separation of duties: the author of a rate draft sees only Retire and why', async () => {
    actAs('manager_approver', 'reza');
    stubInbox(world([OWN_RATE]));
    renderInbox('/approvals?decidable=0');
    await screen.findByRole('link', { name: 'Sustained rate' });
    const row = rowOf('rate');
    expect(within(row).queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(within(row).getByRole('button', { name: 'Retire' })).toBeInTheDocument();
    expect(within(row).getByText('A different approver must decide your own request.')).toBeInTheDocument();
  });

  it('workspace link: named by its destination with ↗; none for a link to the approval page itself', async () => {
    stubInbox(world([...ROWS, LOSS_ACCOUNTING]));
    renderInbox();
    await ready();
    const named = (kind: string, label: string) => {
      const link = within(rowOf(kind)).getByRole('link', { name: label });
      expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
      return link;
    };
    expect(named('finance-posting', 'Review & close')).toHaveAttribute('href', '/plans/plan-1/periods/per-1/review#restatement');
    named('change-proposal', 'Period history');
    named('stop-merge', 'Event');
    named('flow-route', 'Plant flow');
    expect(within(rowOf('loss-accounting')).queryAllByRole('link').map((link) => link.textContent)).toEqual(['Loss accounting · version 2']);
    expect(screen.queryByRole('link', { name: 'Open workspace' })).toBeNull();
  });

  it('titles name their record (UI review 41.2, 41.10): the period of a change proposal, the stop, the loss accounting version', async () => {
    stubInbox(world([...ROWS, LOSS_ACCOUNTING]));
    renderInbox();
    await ready();
    expect(within(rowOf('change-proposal')).getByRole('link', { name: '17 Oct · Shift A' })).toBeInTheDocument();
    expect(within(rowOf('stop-merge')).getByRole('link', { name: 'Main drive and gearbox stop' })).toBeInTheDocument();
    expect(within(rowOf('loss-accounting')).getByRole('link', { name: 'Loss accounting · version 2' })).toBeInTheDocument();
    expect(screen.queryByText('Approved-period change')).toBeNull();
    expect(screen.queryByText('Suggested duplicate stop')).toBeNull();
  });

  it('dates and digits: the short plant form without the zone; tonnes in two digits, the stored value on hover', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    expect(within(rowOf('finance-posting')).getByText('18 Oct 19:39')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/2026-|\(\+/);
    const headline = within(rowOf('change-proposal', 2)).getByTestId('approval-headline');
    expect(headline.textContent?.replace(/\s+/g, ' ')).toMatch(/^Attributed 15\.00 t ?→ ?(changes to )?56\.07 t$/);
    expect(within(headline).getByTitle('56.0667')).toBeInTheDocument();
    expect(within(rowOf('stop-merge')).getByTestId('approval-headline').textContent).toBe('Start 25\u00a0Oct\u00a006:12');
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
    await screen.findByRole('table', { name: 'Waiting for a decision: RCA closure' });
    expect(within(rowOf('rca-closure')).getByTestId('approval-headline').textContent).toBe('Closure requested by Viktor Petrov');
    expect(within(rowOf('rca-closure', 1)).queryByTestId('approval-headline')).toBeNull();
    for (const index of [0, 1]) expect(within(rowOf('rca-closure', index)).getAllByText(title, { exact: false })).toHaveLength(1);
    expect(within(group('rca-closure')).queryByText(/\bcase\b/i)).toBeNull();
  });

  it('phone rows: one stacked column holding every fact and the decisions', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubInbox(world());
    renderInbox();
    await ready();
    for (const table of within(card()).getAllByRole('table')) expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const cell = within(rowOf('finance-posting')).getByTestId('approval-stacked-row');
    expect(within(cell).getByRole('link', { name: '17 Oct · restatement 2' })).toBeInTheDocument();
    expect(cell.textContent?.replace(/\u00a0/g, ' ')).toContain('HDPE Extruder 1 · 18 Oct 19:39');
    expect(within(cell).getByRole('link', { name: 'Review & close' })).toBeInTheDocument();
    const proposalCell = within(rowOf('change-proposal')).getByTestId('approval-stacked-row');
    expect(within(proposalCell).getByTestId('approval-headline')).toBeInTheDocument();
    expect(within(rowOf('flow-route')).getByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });
});

describe('page 41: empty, error and help (rulings 16, 17)', () => {
  it('empty with the switch on: what the switch leaves out, no table', async () => {
    stubInbox(world([]));
    renderInbox();
    expect(await screen.findByText('No pending approvals for your roles')).toBeInTheDocument();
    expect(screen.getByText('Nothing waits for your decision. Clear “Only what I can decide” to see requests others must decide.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(document.body.textContent).not.toContain('User management');
  });

  it('empty with the switch off: nothing waits in the reader’s roles, or in the chosen workflow', async () => {
    stubInbox(world([]));
    const { unmount } = renderInbox('/approvals?decidable=0');
    expect(await screen.findByText('No record waits in your approval roles in this plant.')).toBeInTheDocument();
    unmount();
    renderInbox('/approvals?decidable=0&kind=demand-status');
    expect(await screen.findByText('No demand statuses wait in your approval roles.')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('User management');
  });

  it('a failed request shows Retry and no empty text', async () => {
    stubInbox(world([], { fail: true }));
    renderInbox();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('No pending approvals for your roles')).toBeNull();
  });

  it('help: "About pending approvals" under the page’s name, with the list’s time', async () => {
    stubInbox(world());
    renderInbox();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Records waiting for a decision' }));
    // the eyebrow "Pending approvals" repeats the dialog's subject, so the shared help hides it (UI review X7 b; inbox-help.test.ts holds it)
    const dialog = await screen.findByRole('dialog', { name: 'About pending approvals' });
    for (const words of ['oldest first', 'Self-approved (SuperAdmin)', 'My work', 'As of 13\u00a0Nov\u00a010:42']) expect(dialog.textContent).toContain(words);
    expect(dialog.textContent).not.toMatch(/server/i);
  });
});

describe('page 41: the quick decision dialog (Ask 42.2, A8)', () => {
  it('shows what changes, not the record dump; confirming decides and the row leaves the list', async () => {
    const calls = stubInbox(world());
    renderInbox();
    await ready();
    fireEvent.click(within(rowOf('flow-route')).getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByTestId('approval-changes')).toHaveAttribute('data-mode', 'full');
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
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Alternate route' })).toBeNull());
  });

  it('reason required: Reject waits for a reason and says so beside the button', async () => {
    const disposition = approvalItem({ id: 'd-1', commandId: 'd-1', kind: 'disposition', kindLabel: 'Quality disposition', title: 'LOT-7 · scrap', state: 'proposed', resource: 'lot-dispositions', supersede: false, version: null, actions: [{ action: 'reject', disabledReason: null }] });
    stubInbox(world([disposition, FLOW_ROUTE]));
    renderInbox();
    await screen.findByRole('link', { name: 'LOT-7 · scrap' });
    fireEvent.click(within(rowOf('disposition')).getByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText('Enter a reason to reject.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/^Reason/), { target: { value: 'Lab certificate missing' } });
    expect(within(dialog).getByRole('button', { name: 'Reject' })).toBeEnabled();
    expect(within(dialog).queryByText('Enter a reason to reject.')).toBeNull();
  });
});
