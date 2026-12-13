import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { NOW, QUEUE, queueRowOf, renderMyWork, stubMyWork, where } from './page36-test-render';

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

const card = () => screen.getByRole('region', { name: 'Periods waiting for you' });
/** Periods is a tab after To approve for the readers here (owner 13 Dec 2026) */
const PERIODS = '/my-queue?tab=periods';
const overdueTable = () => screen.findByRole('table', { name: 'Periods waiting for you: Overdue' });

describe('page 36: the Periods card (rulings 4, 5, 22)', () => {
  it('one framed card titled for screen readers, no help (owner 13 Dec), the groups as h3 without counts, no Status or Open', async () => {
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    expect(card()).toHaveAttribute('data-testid', 'my-work-periods');
    expect(within(card()).getByRole('heading', { level: 2, name: 'Periods waiting for you' })).toHaveClass('sr-only');
    expect(within(card()).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: 'Due today' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Later' })).toBeInTheDocument();
    const overdueBadge = within(screen.getByRole('heading', { level: 3, name: 'Overdue' })).getByText('Overdue');
    expect(overdueBadge).toHaveAttribute('data-tone', 'warning');
    expect(overdueBadge.querySelector('svg')).not.toBeNull();
    for (const heading of screen.getAllByRole('heading')) expect(heading.textContent).not.toMatch(/\(\d+\)/);
    expect(screen.queryByRole('columnheader', { name: 'Status' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open' })).toBeNull();
  });

  it('the pager sits inside the card, under the last group', async () => {
    stubMyWork({ queueNext: true });
    renderMyWork(PERIODS);
    await overdueTable();
    expect(within(card()).getByRole('navigation', { name: 'Periods waiting for you pages' })).toBeInTheDocument();
  });

  it('Overdue once: the group heading only, never on its rows', async () => {
    stubMyWork();
    renderMyWork(PERIODS);
    expect(within(await overdueTable()).queryByTestId('sla-overdue')).toBeNull();
    expect(screen.getAllByText('Overdue')).toHaveLength(1);
  });

  it('escalation once (ruling 7): the To do names the role, Due does not repeat it; review rows keep it in Due', async () => {
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    const first = queueRowOf('per-1');
    expect(within(first).getByTestId('queue-task')).toHaveTextContent('Escalated to Manager (approver)');
    expect(within(first).getByTestId('queue-task')).toHaveAttribute('data-tone', 'info');
    expect(within(first).queryByTestId('sla-escalated')).toBeNull();
    const review = queueRowOf('per-3');
    expect(within(review).getByTestId('queue-task')).toHaveTextContent('Review and approve');
    expect(within(review).getByTestId('queue-task')).toHaveAttribute('data-tone', 'neutral');
    expect(within(review).getByTestId('sla-escalated')).toHaveTextContent('Escalated to Production accountant');
    expect(within(queueRowOf('per-5')).getByTestId('sla-rejections')).toHaveTextContent('Rejected 3×');
  });

  it('UI review 36.2: a reader reached by an earlier escalation level reads "Escalated to you"; Due names the role', async () => {
    actAs('production_accountant', 'sara');
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    const first = queueRowOf('per-1');
    expect(within(first).getByTestId('queue-task')).toHaveTextContent(/^Escalated to you$/);
    expect(within(first).getByTestId('queue-task')).toHaveAttribute('data-tone', 'info');
    expect(within(first).getByTestId('sla-escalated')).toHaveTextContent('Escalated to Manager (approver)');
    expect(within(card()).queryByText('Escalated to Manager (approver)', { selector: '[data-testid="queue-task"]' })).toBeNull();
  });

  it('UI review 36.2: the manager reads the role in To do, once', async () => {
    actAs('manager_approver', 'reza');
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    const first = queueRowOf('per-1');
    expect(within(first).getByTestId('queue-task')).toHaveTextContent('Escalated to Manager (approver)');
    expect(within(first).queryByTestId('sla-escalated')).toBeNull();
  });

  it('dates in the short plant form, no zone per row; on hold shows the badge and no time', async () => {
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    const cells = within(queueRowOf('per-1')).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent('unit200 · 13 Oct · Morning shift');
    expect(cells[2]).toHaveTextContent(/^14 Oct 14:30$/);
    for (const cell of screen.getAllByRole('cell')) expect(cell.textContent).not.toContain('(+');
    const held = within(queueRowOf('per-6')).getAllByRole('cell')[2];
    expect(held).toHaveTextContent(/^Waiting for data$/);
    expect(screen.queryByText(/paused/)).toBeNull();
  });

  it('row target (owner 13 Dec 2026, decision 2): every row opens its period’s Review & close, without a plan at /periods/:id/review', async () => {
    stubMyWork();
    // each navigation leaves the Periods tab, so each row is opened from a fresh render
    const openRow = async (periodId: string, how: 'click' | 'key') => {
      const view = renderMyWork(PERIODS);
      await overdueTable();
      const row = queueRowOf(periodId);
      expect(within(row).queryByTestId('no-plan')).toBeNull();
      if (how === 'click') fireEvent.click(within(row).getAllByRole('cell')[2]);
      else fireEvent.keyDown(row, { key: 'Enter' });
      const address = where.current;
      view.unmount();
      return address;
    };
    expect(await openRow('per-7', 'click')).toBe('/periods/per-7/review');
    expect(await openRow('per-2', 'click')).toBe('/plans/plan-1/periods/per-2/review');
    expect(await openRow('per-1', 'key')).toBe('/plans/plan-1/periods/per-1/review');
  });

  it('owner 13 Dec 2026 (P02 D11 follow-up): a writer’s recompute task reads "Recompute", is actionable and opens the period', async () => {
    actAs('production_engineer', 'leila');
    const [base] = QUEUE;
    stubMyWork({ queue: [{ ...base, periodId: 'per-9', workflowState: 'stale', task: 'recompute', escalationLevel: 0, escalatedTo: null }] });
    renderMyWork(PERIODS);
    await overdueTable();
    const row = queueRowOf('per-9');
    expect(within(row).getByTestId('queue-task')).toHaveTextContent(/^Recompute$/);
    expect(within(row).getByTestId('queue-task')).toHaveAttribute('data-task', 'recompute');
    expect(screen.queryByRole('heading', { name: 'Waiting for recompute' })).toBeNull();
    fireEvent.click(within(row).getAllByRole('cell')[2]);
    expect(where.current).toBe('/plans/plan-1/periods/per-9/review');
  });

  it('tables on the standard: plain cells, no links, the whole row opens (pointer, keyboard)', async () => {
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    expect(within(card()).queryAllByRole('link')).toHaveLength(0);
    expect(queueRowOf('per-1')).toHaveClass('cursor-pointer');
    expect(queueRowOf('per-1')).toHaveAttribute('tabindex', '0');
  });

  it('no "Pending approvals" link in the card head (To approve is a tab of My work), no help', async () => {
    actAs('production_accountant');
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    expect(within(card()).queryByRole('link', { name: 'Pending approvals' })).toBeNull();
    expect(within(card()).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('phone (ruling 10): one stacked column per table, each row with its Period, To do and Due', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubMyWork();
    renderMyWork(PERIODS);
    await overdueTable();
    for (const table of screen.getAllByRole('table')) expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(screen.getAllByTestId('queue-row')).toHaveLength(7);
    const stacked = screen.getAllByTestId('queue-row').find((node) => node.getAttribute('data-period-id') === 'per-1') as HTMLElement;
    expect(within(stacked).getByText('unit200 · 13 Oct · Morning shift')).toBeInTheDocument();
    expect(within(stacked).getByTestId('queue-task')).toHaveTextContent('Escalated to Manager (approver)');
    expect(stacked).toHaveTextContent('14 Oct 14:30');
  });

  it('empty: the own words inside the card, no table, no help', async () => {
    stubMyWork({ queue: [] });
    renderMyWork(PERIODS);
    expect(await screen.findByTestId('my-work-periods-empty')).toHaveTextContent('Nothing waiting for you');
    expect(card()).toContainElement(screen.getByTestId('my-work-periods-empty'));
    expect(screen.queryByRole('table')).toBeNull();
    expect(within(card()).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('error: Retry inside the card, never the empty words', async () => {
    stubMyWork({ failQueue: true });
    renderMyWork(PERIODS);
    expect(await within(card()).findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('Nothing waiting for you')).toBeNull();
  });
});
