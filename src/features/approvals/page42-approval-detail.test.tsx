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
const band = () => screen.getByRole('group', { name: 'Approval' });
const decisionCard = () => screen.getByRole('region', { name: 'Your decision' });
const posts = (calls: ReturnType<typeof stubDetail>) => calls.filter((call) => call.method === 'POST');

describe('page 42: header and band (rulings 1, 2)', () => {
  it('header: the eyebrow "Overview" over the record’s title in sentence case; the tab names the approval', async () => {
    await open(FLOW_ROUTE);
    const h1 = screen.getByRole('heading', { level: 1, name: 'Alternate route' });
    expect(h1.parentElement?.textContent).toContain('Overview');
    expect(document.title.startsWith('Alternate route · approval')).toBe(true);
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(document.body.textContent).not.toContain('waiting for your decision');
    expect(within(h1.closest('header') as HTMLElement).queryAllByRole('link')).toHaveLength(0);
  });

  it('band: the workflow, the record line, the unit and the state once; the record’s own page and the way back at the far end', async () => {
    await open(FLOW_ROUTE, '/approvals?kind=flow-route');
    expect(within(band()).getByTestId('approval-workflow')).toHaveTextContent('Plant flow route');
    expect(within(band()).getByTestId('approval-workflow')).toHaveAttribute('data-tone', 'neutral');
    for (const words of ['Version 1', 'unit100']) expect(within(band()).getByText(words)).toBeInTheDocument();
    expect(within(band()).getByTestId('approval-state')).toHaveTextContent('Draft');
    const workspace = within(band()).getByRole('link', { name: 'Plant flow' });
    expect(workspace).toHaveAttribute('href', '/master-data/plant-flow#flow-route-fr-1');
    expect(workspace.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(band()).getByRole('link', { name: 'Pending approvals' })).toHaveAttribute('href', '/approvals?kind=flow-route');
  });

  it('band: no link back to the approval page itself; a period revision reads "Revision 2" and its warning state', async () => {
    const { unmount } = await (async () => { stubDetail({ item: LOSS_ACCOUNTING }); const view = renderDetail(addressOf(LOSS_ACCOUNTING)); await screen.findByRole('heading', { level: 1 }); return view; })();
    expect(within(band()).getAllByRole('link').map((link) => link.textContent)).toEqual(['Pending approvals']);
    expect(within(band()).getByRole('link', { name: 'Pending approvals' })).toHaveAttribute('href', '/approvals');
    unmount();
    await open(PERIOD);
    expect(within(band()).getByText('Revision 2')).toBeInTheDocument();
    const state = within(band()).getByTestId('approval-state');
    expect(state).toHaveTextContent('In review (inputs changed)');
    expect(state).toHaveAttribute('data-tone', 'warning');
  });

  it('phone: the band is one button reading what it states; the change table keeps three columns at most', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    await open(FLOW_ROUTE);
    expect(within(band()).getByRole('button', { name: /Plant flow route · Version 1 · Draft/ })).toBeInTheDocument();
    await screen.findByTestId('approval-changes');
    for (const table of screen.getAllByRole('table')) expect(within(table).getAllByRole('columnheader').length).toBeLessThanOrEqual(3);
  });
});

describe('page 42: What changes (rulings 4, 5, 17; Ask 42.2)', () => {
  it('a framed card with one help; a new record says so; times in the short plant form; no value reads "Not set"', async () => {
    await open(FLOW_ROUTE);
    const card = screen.getByRole('region', { name: 'What changes' });
    expect(within(card).getByRole('button', { name: 'About this card: What changes' })).toBeInTheDocument();
    expect(await within(card).findByText('New record: no approved version before it, so every field needs your approval.')).toBeInTheDocument();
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

  it('against the approved version: the count in words, a neutral "Changed" badge, no tint', async () => {
    await open(RATE);
    expect(await screen.findByText('Against the approved version: 2 fields change.')).toBeInTheDocument();
    const [row] = screen.getAllByTestId('approval-change-row');
    expect(within(row).getByText('Changed')).toHaveAttribute('data-tone', 'neutral');
    expect(row.className).not.toMatch(/bg-primary/);
    expect(document.body.textContent).not.toMatch(/differ/);
  });

  it('no Request section and no record dump: no ids, no "User", no raw summary', async () => {
    await open(FLOW_ROUTE);
    await screen.findByTestId('approval-changes');
    expect(screen.queryByRole('heading', { name: /^(Request|Record content)$/ })).toBeNull();
    expect(screen.queryByText('Current record details')).toBeNull();
    expect(document.body.textContent).not.toMatch(/fr-1|User |To unit 18d6|0\.98000000/);
  });
});

describe('page 42: Your decision (rulings 6–9)', () => {
  it('a framed card with one help; who asked, when and who decides; no "You can decide here", no "server"', async () => {
    await open(FLOW_ROUTE);
    expect(decisionCard()).toHaveAttribute('data-testid', 'approval-eligibility');
    expect(decisionCard()).toHaveAttribute('data-can-decide', 'true');
    expect(within(decisionCard()).getByRole('button', { name: 'About this card: Your decision' })).toBeInTheDocument();
    // UI review 42.2: nobody has decided a pending record yet; the line names who is to decide it
    expect(within(decisionCard()).getByTestId('approval-request-line')).toHaveTextContent('Requested by Charlotte Evans · created 12 Nov 07:54 · to be decided by Manager (approver)');
    expect(decisionCard().textContent).not.toMatch(/You can decide here|server/i);
    expect(within(decisionCard()).queryByTestId('approval-reason-line')).toBeNull();
  });

  it('an automatic request reads "Requested by System", with why it was suggested', async () => {
    await open(STOP_MERGE);
    expect(within(decisionCard()).getByTestId('approval-request-line').textContent).toMatch(/^Requested by System · /);
    expect(within(decisionCard()).getByTestId('approval-reason-line')).toHaveTextContent('Suggested because both from the same source');
  });

  it('the request’s own words: what changed under a revision, what triggered a proposal', async () => {
    const { unmount } = await (async () => { stubDetail({ item: PERIOD }); const view = renderDetail(addressOf(PERIOD)); await screen.findByRole('heading', { level: 1 }); return view; })();
    expect(within(decisionCard()).getByTestId('approval-reason-line')).toHaveTextContent('Inputs changed after submission: loss event changed');
    expect(document.body.textContent).not.toContain('loss_event_changed');
    unmount();
    await open(PROPOSAL);
    expect(within(decisionCard()).getByTestId('approval-reason-line')).toHaveTextContent('Trigger: Correction proposed');
  });

  it('separation of duties when the decision is open; none for month lock', async () => {
    const { unmount } = await (async () => { stubDetail({ item: FLOW_ROUTE }); const view = renderDetail(addressOf(FLOW_ROUTE)); await screen.findByRole('heading', { level: 1 }); return view; })();
    expect(within(decisionCard()).getByText('A request is never decided by the person who made it.')).toBeInTheDocument();
    unmount();
    actAs('finance_approver', 'finance-1');
    await open(MONTH_LOCK);
    expect(screen.queryByText('A request is never decided by the person who made it.')).toBeNull();
  });

  it('refused: one notice naming the blocked decisions with the reason; Retire stays open on one’s own draft', async () => {
    const own = 'A different approver must decide your own request.';
    const { unmount } = await (async () => { stubDetail({ item: { ...FLOW_ROUTE, actions: [{ action: 'approve', disabledReason: own }, { action: 'retire', disabledReason: null }] } }); const view = renderDetail(addressOf(FLOW_ROUTE)); await screen.findByRole('heading', { level: 1 }); return view; })();
    const refusal = within(decisionCard()).getByTestId('approval-refusal');
    expect(refusal).toHaveTextContent(`Approve is not open to you: ${own}`);
    expect(refusal).toHaveTextContent('You can still retire your draft.');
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

  it('SuperAdmin, own request: the warning note with the self-decision words; another’s request: no SuperAdmin line', async () => {
    actAs('SuperAdmin', AUTHOR);
    const { unmount } = await (async () => { stubDetail({ item: FLOW_ROUTE }); const view = renderDetail(addressOf(FLOW_ROUTE)); await screen.findByRole('heading', { level: 1 }); return view; })();
    const note = within(decisionCard()).getByTestId('approval-own-request');
    expect(note).toHaveTextContent('You requested this. As SuperAdmin you may decide it; the record will show “Self-approved (SuperAdmin)”.');
    expect(note.className).toMatch(/warning/);
    unmount();
    actAs('SuperAdmin', ADMIN);
    await open(FLOW_ROUTE);
    expect(within(decisionCard()).queryByTestId('approval-own-request')).toBeNull();
    expect(decisionCard().textContent).not.toContain('SuperAdmin');
  });
});

describe('page 42: decisions and the dialog (rulings 9–12)', () => {
  it('one primary; the destructive decisions apart; approving returns to the inbox as it was left', async () => {
    const calls = await open(FLOW_ROUTE, '/approvals?kind=flow-route');
    const approve = within(decisionCard()).getByRole('button', { name: 'Approve' });
    expect(approve).toHaveAttribute('data-variant', 'default');
    expect(within(screen.getByTestId('approval-destructive-decisions')).getByRole('button', { name: 'Retire' })).toHaveAttribute('data-variant', 'outline');
    fireEvent.click(approve);
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).queryByTestId('approval-changes')).toBeNull();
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
    const h1 = await screen.findByRole('heading', { level: 1, name: 'No longer pending' });
    expect(h1.parentElement?.textContent).toContain('Overview');
    expect(screen.getByText(/not waiting for your approval any more/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Pending approvals' })).toHaveAttribute('href', '/approvals');
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('a record read earlier in this session keeps its own page one click away', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['v2', 'tenant-a', 'approval-item', 'flow-route', 'fr-1'], FLOW_ROUTE);
    stubDetail({ item: null });
    renderDetail('/approvals/flow-route/fr-1', client);
    await screen.findByRole('heading', { level: 1, name: 'No longer pending' });
    expect(screen.getByRole('link', { name: 'Plant flow' })).toHaveAttribute('href', '/master-data/plant-flow#flow-route-fr-1');
  });
});
