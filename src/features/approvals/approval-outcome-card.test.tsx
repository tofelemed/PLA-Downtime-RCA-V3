import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { actAs } from '@/test/acting-user';
import { approvalItem } from '@/test/approval-item';
import { DIFF, FLOW_ROUTE, FULL, NOW, RULE } from './page42-fixtures';
import { addressOf, renderDetail, stubDetail } from './page42-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  actAs('manager_approver', 'approver-1');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const decided = (outcome: Partial<NonNullable<ApprovalItem['outcome']>> = {}): ApprovalItem => ({
  ...FLOW_ROUTE,
  actions: [],
  canDecide: false,
  state: 'approved',
  outcome: { decision: 'approved', decidedBy: '5d1e0c3b-9a8f-4e7d-b6c5-a4f3e2d1c0b9', decidedByName: 'Jonas Weber', decidedAt: '2026-11-13T07:12:00Z', reason: null, selfDecided: false, ...outcome },
});

async function openDecided(item: ApprovalItem) {
  stubDetail({ item });
  renderDetail(addressOf(item));
  return screen.findByRole('region', { name: 'Decision' });
}

describe('a decided record (page 42 Ask 42.1, B11)', () => {
  it('reads as a decision record: the outcome in the band, who and when, "Not stated", and no button or form', async () => {
    const card = await openDecided(decided());
    const band = screen.getByRole('group', { name: 'Approval' });
    const outcome = within(band).getByTestId('approval-outcome');
    expect(outcome).toHaveTextContent('Approved');
    expect(outcome).toHaveAttribute('data-tone', 'success');
    expect(within(card).getByText('Jonas Weber · 13 Nov 10:42')).toBeInTheDocument();
    expect(within(card).getByText('Not stated')).toBeInTheDocument();
    expect(within(card).getByText('Charlotte Evans · created 12 Nov 11:24')).toBeInTheDocument();
    expect(within(card).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Your decision' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve|Retire/ })).toBeNull();
    expect(screen.queryByTestId('self-decision-badge')).toBeNull();
    expect(screen.getByRole('region', { name: 'What changes' })).toBeInTheDocument();
  });

  it('shows the self-decision badge when the server flags it, and the reason given', async () => {
    const card = await openDecided(decided({ decision: 'rejected', reason: 'Wrong route role', selfDecided: true }));
    expect(within(card).getByTestId('self-decision-badge')).toHaveTextContent('Self-decided (SuperAdmin)');
    expect(within(card).getByText('Wrong route role')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Approval' })).getByTestId('approval-outcome')).toHaveAttribute('data-tone', 'neutral');
  });

  it('What changes of a decided first version: the decided basis line and the decided value column, never "Pending" (fix round 9)', async () => {
    const item = decided();
    stubDetail({ item, changes: { ...FULL, afterLabel: 'Approved' } });
    renderDetail(addressOf(item));
    const card = await screen.findByRole('region', { name: 'What changes' });
    expect(await within(card).findByTestId('approval-changes-basis')).toHaveTextContent(/^First version: no version before it\.$/);
    expect(within(card).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Field', 'Approved']);
    expect(card.textContent).not.toMatch(/needs your approval|Pending/);
  });

  it('a decided record with a version before it keeps its comparison line', async () => {
    const item = { ...decided(), kind: 'rate', id: 'rate-2', commandId: 'rate-2' };
    stubDetail({ item, changes: { ...DIFF, afterLabel: 'Approved' } });
    renderDetail(addressOf(item));
    const card = await screen.findByRole('region', { name: 'What changes' });
    expect(await within(card).findByTestId('approval-changes-basis')).toHaveTextContent('Against the approved version: 2 fields change.');
    expect(within(card).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Field', 'Approved version', 'Approved']);
  });

  it('a decider no longer in the plant reads "Former user", never an id', async () => {
    const card = await openDecided(decided({ decidedByName: null }));
    expect(within(card).getByText('Former user · 13 Nov 10:42')).toBeInTheDocument();
    expect(card.textContent).not.toContain('5d1e0c3b');
  });
});

const RETIRED_RULE: ApprovalItem = {
  ...RULE,
  actions: [],
  canDecide: false,
  state: 'retired',
  outcome: { decision: 'retired', decidedBy: '5d1e0c3b-9a8f-4e7d-b6c5-a4f3e2d1c0b9', decidedByName: 'Jonas Weber', decidedAt: '2026-11-13T07:12:00Z', reason: null, selfDecided: false },
};
const RETURNED_CLOSURE = approvalItem({
  id: 'rca-1', commandId: 'rca-1', kind: 'rca-closure', kindLabel: 'RCA closure', title: 'Cutter knife breakage', state: 'Monitoring', resource: null, version: null,
  supersede: false, actions: [], canDecide: false, authorId: 'u-viktor', authorName: 'Viktor Petrov', createdAt: '2026-11-12T08:23:00Z', reviewHref: '/rca/rca-1#rca-workflow',
  outcome: { decision: 'returned', decidedBy: 'u-jonas', decidedByName: 'Jonas Weber', decidedAt: '2026-11-13T07:12:00Z', reason: 'Breakage continues at the old rate', selfDecided: false },
});

describe('decided states (UI review 42.5)', () => {
  it('a rule retired before its reason was kept reads "Not recorded", never "Not stated"', async () => {
    const card = await openDecided(RETIRED_RULE);
    expect(within(card).getByText('Not recorded')).toBeInTheDocument();
    expect(card.textContent).not.toContain('Not stated');
    expect(within(screen.getByRole('group', { name: 'Approval' })).getByTestId('approval-outcome')).toHaveTextContent('Retired');
  });

  it('a retired rule shows the reason it was retired with', async () => {
    const card = await openDecided({ ...RETIRED_RULE, outcome: { ...RETIRED_RULE.outcome!, reason: 'Replaced by the stop-length rule' } });
    expect(within(card).getByText('Replaced by the stop-length rule')).toBeInTheDocument();
    expect(card.textContent).not.toContain('Not recorded');
  });

  it('a rejected RCA closure (stored "returned") reads "Rejected" in the band and the card, with the approver’s note and who asked (owner D35)', async () => {
    const card = await openDecided(RETURNED_CLOSURE);
    const outcome = within(screen.getByRole('group', { name: 'Approval' })).getByTestId('approval-outcome');
    expect(outcome).toHaveTextContent(/^Rejected$/);
    expect(outcome).toHaveAttribute('data-tone', 'neutral');
    expect(within(card).getByText('Rejected')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/Returned|sent back/);
    expect(within(card).getByText('Breakage continues at the old rate')).toBeInTheDocument();
    expect(within(card).getByText('Viktor Petrov · created 12 Nov 11:53')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('Returned to author');
    expect(document.body.textContent).not.toContain('No longer pending');
  });

  it('a month reopened after its finance sign-off reads "Reopened" for that step, neutral, with the reopen reason (owner D35)', async () => {
    const reopened = approvalItem({
      id: 'mc-2', commandId: 'mc-2', kind: 'month-finance', kindLabel: 'Month finance sign-off', title: '2026-10 finance sign-off', state: 'open', resource: null,
      version: null, supersede: false, actions: [], canDecide: false, requiredRoles: ['finance_approver'], reviewHref: '/month-close?month=2026-10#close-step-finance-sign-off',
      outcome: { decision: 'reopened', decidedBy: 'u-jonas', decidedByName: 'Jonas Weber', decidedAt: '2026-11-13T07:12:00Z', reason: 'Late correction on the 14th', selfDecided: false },
    });
    const card = await openDecided(reopened);
    const outcome = within(screen.getByRole('group', { name: 'Approval' })).getByTestId('approval-outcome');
    expect(outcome).toHaveTextContent(/^Reopened$/);
    expect(outcome).toHaveAttribute('data-tone', 'neutral');
    expect(within(card).getByText('Late correction on the 14th')).toBeInTheDocument();
    expect(within(card).getByText('Jonas Weber · 13 Nov 10:42')).toBeInTheDocument();
  });
});
