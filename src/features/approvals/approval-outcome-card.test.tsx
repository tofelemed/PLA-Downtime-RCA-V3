import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { actAs } from '@/test/acting-user';
import { FLOW_ROUTE, NOW } from './page42-fixtures';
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

  it('a decider no longer in the plant reads "Former user", never an id', async () => {
    const card = await openDecided(decided({ decidedByName: null }));
    expect(within(card).getByText('Former user · 13 Nov 10:42')).toBeInTheDocument();
    expect(card.textContent).not.toContain('5d1e0c3b');
  });
});
