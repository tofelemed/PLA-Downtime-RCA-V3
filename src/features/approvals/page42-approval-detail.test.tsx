import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { actAs } from '@/test/acting-user';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { errorBody, jsonResponse, stubV2Fetch } from '@/test/v2-fetch';
import { ADMIN, AUTHOR, FLOW_ROUTE, FULL, LOSS_ACCOUNTING, MONTH_LOCK, NOW, PERIOD, PLAN, PROPOSAL, RATE, RULE, STOP_MERGE } from './page42-fixtures';
import { addressOf, renderDetail, stubDetail, where } from './page42-test-kit';
import type { ApprovalItem } from '@/api/v2/types/approvals';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'tenant', loading: false }) }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('manager_approver', 'approver-1');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const open = async (item: ApprovalItem, back?: string) => {
  const calls = stubDetail({ item });
  renderDetail(addressOf(item, back));
  await screen.findByRole('heading', { level: 1 });
  return calls;
};
const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
const facts = () => within(header()).getByTestId('approval-facts');
const decisionCard = () => screen.getByRole('region', { name: 'Your decision' });
const posts = (calls: ReturnType<typeof stubDetail>) => calls.filter((call) => call.method === 'POST');

describe('page 42: header (owner P01)', () => {
  it('the parent "My work" (owner 13 Dec 2026) as a plain link above the record’s title in sentence case; no breadcrumb, no eyebrow; the tab names the approval', async () => {
    await open(FLOW_ROUTE);
    const h1 = screen.getByRole('heading', { level: 1, name: 'Alternate route' });
    expect(header().textContent).not.toContain('Overview');
    const parent = within(header()).getByTestId('page-parent');
    expect(parent).toHaveTextContent(/^My work$/);
    expect(parent).toHaveAttribute('href', '/my-queue?tab=approve');
    expect(parent.querySelector('[data-exit-glyph]')).toBeNull();
    expect(h1).toBeInTheDocument();
    expect(document.title.startsWith('Alternate route · approval')).toBe(true);
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(document.body.textContent).not.toContain('waiting for your decision');
  });

  it('once each: the state beside the title, workflow, unit and version as label: value facts, the record’s own page as the one action; the parent keeps the inbox as left', async () => {
    await open(FLOW_ROUTE, '/approvals?kind=flow-route');
    const titleLine = screen.getByRole('heading', { level: 1 }).parentElement as HTMLElement;
    expect(within(titleLine).getByTestId('approval-state')).toHaveTextContent('Draft');
    expect(screen.getAllByTestId('approval-state')).toHaveLength(1);
    expect(facts()).toHaveTextContent(/Workflow:\s*Plant flow route/);
    expect(facts()).toHaveTextContent(/Unit:\s*unit100/);
    expect(facts()).toHaveTextContent(/Version:\s*1/);
    for (const words of ['Plant flow route', 'unit100']) expect(screen.getAllByText(words)).toHaveLength(1);
    const workspace = within(header()).getByRole('link', { name: 'Plant flow' });
    expect(workspace).toHaveAttribute('href', '/master-data/plant-flow#flow-route-fr-1');
    expect(workspace.querySelector('[data-exit-glyph]')).toBeNull();
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/approvals?kind=flow-route');
    expect(screen.getAllByRole('link', { name: 'My work' })).toHaveLength(1);
    expect(screen.queryByRole('group', { name: 'Approval' })).toBeNull();
  });

  it('no action linking to the approval page itself; a period revision reads "Revision: 2"; a stale one "Waiting for recompute" (P02 D11)', async () => {
    const { unmount } = await (async () => { stubDetail({ item: LOSS_ACCOUNTING }); const view = renderDetail(addressOf(LOSS_ACCOUNTING)); await screen.findByRole('heading', { level: 1 }); return view; })();
    expect(within(header()).getAllByRole('link').map((link) => link.textContent)).toEqual(['My work']);
    expect(facts()).toHaveTextContent(/Unit:\s*Plant-wide/);
    unmount();
    await open(PERIOD);
    expect(facts()).toHaveTextContent(/Revision:\s*2/);
    const state = within(header()).getByTestId('approval-state');
    expect(state).toHaveTextContent('Waiting for recompute');
    expect(state).toHaveAttribute('data-tone', 'neutral');
  });

  it('phone: the header facts stay readable; the change table keeps three columns at most', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    await open(FLOW_ROUTE);
    expect(facts()).toHaveTextContent(/Workflow:\s*Plant flow route/);
    await screen.findByTestId('approval-changes');
    for (const table of screen.getAllByRole('table')) expect(within(table).getAllByRole('columnheader').length).toBeLessThanOrEqual(3);
  });
});

describe('page 42: What changes (owner P01)', () => {
  it('a framed card without "?"; a new record says so in a badge beside the title; times in the short plant form; no value reads "Not set"', async () => {
    await open(FLOW_ROUTE);
    const card = screen.getByRole('region', { name: 'What changes' });
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(await within(card).findByTestId('approval-changes-basis')).toHaveTextContent(/^New record$/);
    const effective = within(card).getAllByTestId('approval-change-row').find((row) => row.textContent?.startsWith('Effective from')) as HTMLElement;
    expect(effective.textContent).toContain('26\u00a0Nov\u00a002:30');
    expect(card.textContent).not.toContain('(+');
    expect(within(card).getByText('Not set')).toBeInTheDocument();
  });

  it('the table head in the shared header look; a stored word reads in sentence case, a name as written (UI review 42.3, 42.4)', async () => {
    await open(FLOW_ROUTE);
    const card = screen.getByRole('region', { name: 'What changes' });
    const table = await within(card).findByRole('table');
    for (const head of within(table).getAllByRole('columnheader')) expect(head.className).toMatch(/uppercase/);
    const rowOf = (label: string) => within(card).getAllByTestId('approval-change-row').find((row) => row.textContent?.startsWith(label)) as HTMLElement;
    expect(within(rowOf('Route role')).getByRole('cell')).toHaveTextContent(/^Alternate$/);
    expect(within(rowOf('To unit')).getByRole('cell')).toHaveTextContent(/^unit200$/);
  });

  it('against the approved version: the count in words, a neutral "Changed" badge, no tint; the unchanged fields behind an outlined toggle', async () => {
    await open(RATE);
    expect(await screen.findByTestId('approval-changes-basis')).toHaveTextContent(/^2 fields change$/);
    const [row] = screen.getAllByTestId('approval-change-row');
    expect(within(row).getByText('Changed')).toHaveAttribute('data-tone', 'neutral');
    expect(row.className).not.toMatch(/bg-primary/);
    expect(document.body.textContent).not.toMatch(/differ/);
    expect(screen.getByRole('button', { name: 'Show unchanged fields (1)' })).toHaveClass('h-7');
  });

  it('no Request section and no record dump: no ids, no "User", no raw summary', async () => {
    await open(FLOW_ROUTE);
    await screen.findByTestId('approval-changes');
    expect(screen.queryByRole('heading', { name: /^(Request|Record content)$/ })).toBeNull();
    expect(screen.queryByText('Current record details')).toBeNull();
    expect(document.body.textContent).not.toMatch(/fr-1|User |To unit 18d6|0\.98000000/);
  });
});

describe('page 42: Your decision (owner P01)', () => {
  it('a framed card without "?"; who asked, when and which role decides as label: value facts; no sentences', async () => {
    await open(FLOW_ROUTE);
    expect(decisionCard()).toHaveAttribute('data-testid', 'approval-eligibility');
    expect(decisionCard()).toHaveAttribute('data-can-decide', 'true');
    expect(within(decisionCard()).queryByRole('button', { name: /^About this card/ })).toBeNull();
    const facts = within(decisionCard()).getByTestId('approval-request-facts');
    expect([...facts.querySelectorAll('dt')].map((term) => term.textContent)).toEqual(['Requested by', 'Created', 'Approval role']);
    expect(facts).toHaveTextContent(/Requested by\s*Charlotte Evans/);
    expect(facts).toHaveTextContent(/Created\s*12 Nov 07:54/);
    expect(facts).toHaveTextContent(/Approval role\s*Manager \(approver\)/);
    expect(decisionCard().textContent).not.toMatch(/You can decide here|server|never decided by the person/i);
    expect(within(decisionCard()).queryByTestId('approval-reason-line')).toBeNull();
  });

  it('an automatic request reads "Requested by System", with why it was suggested', async () => {
    await open(STOP_MERGE);
    expect(within(decisionCard()).getByTestId('approval-request-facts')).toHaveTextContent(/^Requested by\s*System/);
    expect(within(decisionCard()).getByTestId('approval-reason-line')).toHaveTextContent('Suggested because both from the same source');
  });

  it('the request’s own words: what changed under a revision, what triggered a proposal', async () => {
    const { unmount } = await (async () => { stubDetail({ item: PERIOD }); const view = renderDetail(addressOf(PERIOD)); await screen.findByRole('heading', { level: 1 }); return view; })();
    // a period review (owner P02): the request is a row of labels above the Accounting composition, no decision card
    expect(await screen.findByTestId('approval-reason-line', {}, { timeout: 15000 })).toHaveTextContent('Inputs changed after submission: loss event changed');
    expect(document.body.textContent).not.toContain('loss_event_changed');
    unmount();
    await open(PROPOSAL);
    expect(within(decisionCard()).getByTestId('approval-reason-line')).toHaveTextContent('Trigger: Correction proposed');
  }, 20000);

  it('no separation-of-duties sentence when the decision is open, nor for month lock (the server applies the rule)', async () => {
    const { unmount } = await (async () => { stubDetail({ item: FLOW_ROUTE }); const view = renderDetail(addressOf(FLOW_ROUTE)); await screen.findByRole('heading', { level: 1 }); return view; })();
    expect(screen.queryByText('A request is never decided by the person who made it.')).toBeNull();
    unmount();
    actAs('finance_approver', 'finance-1');
    await open(MONTH_LOCK);
    expect(screen.queryByText('A request is never decided by the person who made it.')).toBeNull();
  });

  it('refused: one line naming the blocked decisions with the reason; Retire stays open on one’s own draft', async () => {
    const own = 'A different approver must decide your own request.';
    const { unmount } = await (async () => { stubDetail({ item: { ...FLOW_ROUTE, actions: [{ action: 'approve', disabledReason: own }, { action: 'retire', disabledReason: null }] } }); const view = renderDetail(addressOf(FLOW_ROUTE)); await screen.findByRole('heading', { level: 1 }); return view; })();
    const refusal = within(decisionCard()).getByTestId('approval-refusal');
    expect(refusal).toHaveTextContent(`Approve is not open to you: ${own}`);
    expect(decisionCard().textContent).not.toContain('You can still retire your draft.');
    expect(within(decisionCard()).queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(within(decisionCard()).getByRole('button', { name: 'Retire' })).toBeInTheDocument();
    unmount();
    await open({ ...LOSS_ACCOUNTING, actions: [{ action: 'approve', disabledReason: own }, { action: 'reject', disabledReason: own }] });
    expect(within(decisionCard()).getByTestId('approval-refusal')).toHaveTextContent(`Approve and Reject are not open to you: ${own}`);
  });

  it('a plan without periods: Approve is closed with the reason and the way to the plan; Return to author stays open', async () => {
    const waitsFor = 'Generate the periods of this plan before it can be approved.';
    await open({ ...PLAN, waitsFor, reviewHref: '/planning/plans/plan-1?version=7', actions: [{ action: 'approve', disabledReason: waitsFor }, { action: 'return', disabledReason: null }] });
    const note = within(decisionCard()).getByTestId('approval-waits-for');
    expect(note).toHaveTextContent(`Approve is not open yet: ${waitsFor}`);
    expect(within(note).getByRole('link', { name: /Plan/ })).toHaveAttribute('href', '/planning/plans/plan-1?version=7');
    expect(within(decisionCard()).queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(within(decisionCard()).getByRole('button', { name: 'Return to author' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('not open to you');
  });

  it('a refused decision keeps a way to the record', async () => {
    const item = { ...PLAN, reviewHref: '/planning/plans/plan-1?version=7' };
    stubV2Fetch((call) => {
      if (call.method === 'POST') return jsonResponse(409, errorBody('PERIODS_NOT_GENERATED', 'generate the periods of this version (generate-periods) before approving it'));
      if (call.url.pathname.endsWith('/changes')) return jsonResponse(200, FULL);
      return jsonResponse(200, call.url.pathname.includes('/approval-inbox/') ? item : { rowVersion: 3, version: { rowVersion: 3 } });
    });
    renderDetail(addressOf(item));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog').catch(() => screen.findByRole('dialog'));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Approve' })).toBeEnabled());
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    expect(await within(dialog).findByText('Decision could not be saved')).toBeInTheDocument();
    expect(within(dialog).getByTestId('approval-refused-record')).toHaveAttribute('href', '/planning/plans/plan-1?version=7');
  });

  it('SuperAdmin, own request: a "!" beside "Requested by" with the self-decision words; another’s request: none', async () => {
    actAs('SuperAdmin', AUTHOR);
    const { unmount } = await (async () => { stubDetail({ item: FLOW_ROUTE }); const view = renderDetail(addressOf(FLOW_ROUTE)); await screen.findByRole('heading', { level: 1 }); return view; })();
    const glyph = within(decisionCard()).getByTestId('approval-own-request');
    expect(glyph).toHaveAccessibleName('You requested this. The record will show “Self-approved (SuperAdmin)”.');
    expect(glyph).toHaveClass('text-status-warning-fg');
    expect(within(decisionCard()).getByRole('button', { name: 'Approve' })).toBeEnabled();
    unmount();
    actAs('SuperAdmin', ADMIN);
    await open(FLOW_ROUTE);
    expect(within(decisionCard()).queryByTestId('approval-own-request')).toBeNull();
    expect(decisionCard().textContent).not.toContain('SuperAdmin');
  });
});

describe('page 42: decisions and the dialog (rulings 9–12)', () => {
  it('one row at one height: the primary Approve first, Retire outlined after it; approving returns to the inbox as it was left', async () => {
    const calls = await open(FLOW_ROUTE, '/approvals?kind=flow-route');
    const row = screen.getByTestId('approval-detail-actions');
    const approve = within(row).getByRole('button', { name: 'Approve' });
    const retire = within(row).getByRole('button', { name: 'Retire' });
    expect(approve).toHaveAttribute('data-variant', 'default');
    expect(retire).toHaveAttribute('data-variant', 'outline');
    for (const button of [approve, retire]) expect(button).toHaveClass('h-8', 'min-w-[6rem]');
    expect(approve.compareDocumentPosition(retire) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByTestId('approval-destructive-decisions')).toBeNull();
    fireEvent.click(approve);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).queryByTestId('approval-changes')).toBeNull();
    expect(within(dialog).queryByTestId('approval-dialog-line')).toBeNull();
    expect(dialog.textContent).not.toContain('Review the record and its effective dates');
    expect(within(dialog).queryByText('Current record details')).toBeNull();
    const confirm = within(dialog).getByRole('button', { name: 'Approve' });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(posts(calls)).toHaveLength(1));
    expect(posts(calls)[0].url.pathname).toMatch(/\/flow-routes\/fr-1\/approve$/);
    expect(posts(calls)[0].body).toEqual({ supersede: false });
    expect(await screen.findByText('Inbox page')).toBeInTheDocument();
    expect(where.current).toBe('/approvals?kind=flow-route');
    expect(await screen.findByText('Approved')).toBeInTheDocument();
  });

  it('a plan’s approval reason says it replaces the change reason while the version keeps none of its own', async () => {
    stubDetail({ item: PLAN, record: { version: { rowVersion: 3 } } });
    const { unmount } = renderDetail(addressOf(PLAN));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    let dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText('Replaces the change reason in the history.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Approval reason (optional)')).toBeInTheDocument();
    unmount();
    stubDetail({ item: PLAN, record: { version: { rowVersion: 3, approvalReason: null } } });
    renderDetail(addressOf(PLAN));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    dialog = await screen.findByRole('alertdialog');
    await waitFor(() => expect(within(dialog).queryByText('Reading the record…')).toBeNull());
    expect(within(dialog).getByLabelText('Approval reason (optional)')).toBeInTheDocument();
    expect(within(dialog).queryByText('Replaces the change reason in the history.')).toBeNull();
  });

  it('a rule activation waits for a reason and says so beside the button', async () => {
    await open(RULE);
    fireEvent.click(within(decisionCard()).getByRole('button', { name: 'Approve & activate' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText('Enter a reason to approve & activate.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Approve & activate' })).toBeDisabled();
  });
});

describe('page 42: no longer pending (ruling 13)', () => {
  it('inside the page frame, with the way back and no Retry', async () => {
    stubDetail({ item: null });
    renderDetail('/approvals/flow-route/fr-1');
    await screen.findByRole('heading', { level: 1, name: 'No longer pending' });
    expect(header().textContent).not.toContain('Overview');
    expect(screen.getByText(/not waiting for your approval any more/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'My work' })).toHaveLength(1);
    expect(within(header()).getByTestId('page-parent')).toHaveAttribute('href', '/my-queue?tab=approve');
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('a record read earlier in this session keeps its own page one click away', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['v2', 'tenant-a', 'approval-item', 'flow-route', 'fr-1'], FLOW_ROUTE);
    stubDetail({ item: null });
    renderDetail('/approvals/flow-route/fr-1', client);
    await screen.findByRole('heading', { level: 1, name: 'No longer pending' });
    const workspace = screen.getByRole('link', { name: 'Plant flow' });
    expect(workspace).toHaveAttribute('href', '/master-data/plant-flow#flow-route-fr-1');
    expect(workspace.querySelector('[data-exit-glyph]')).toBeNull();
  });
});
