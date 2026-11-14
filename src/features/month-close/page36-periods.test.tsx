import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import { NOW, queueRowOf, renderMyWork, stubMyWork, where } from './page36-test-render';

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
const overdueTable = () => screen.findByRole('table', { name: 'Periods waiting for you: Overdue' });

describe('page 36: the Periods card (rulings 4, 5, 22)', () => {
  it('one framed card titled for screen readers, one help, the groups as h3 without counts, no Status or Open', async () => {
    stubMyWork();
    renderMyWork();
    await overdueTable();
    expect(card()).toHaveAttribute('data-testid', 'my-work-periods');
    expect(within(card()).getByRole('heading', { level: 2, name: 'Periods waiting for you' })).toHaveClass('sr-only');
    expect(within(card()).getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
    expect(within(card()).getByRole('button', { name: 'About this card: Periods waiting for you' })).toBeInTheDocument();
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
    renderMyWork();
    await overdueTable();
    expect(within(card()).getByRole('navigation', { name: 'Periods waiting for you pages' })).toBeInTheDocument();
  });

  it('Overdue once: the group heading only, never on its rows', async () => {
    stubMyWork();
    renderMyWork();
    expect(within(await overdueTable()).queryByTestId('sla-overdue')).toBeNull();
    expect(screen.getAllByText('Overdue')).toHaveLength(1);
  });

  it('escalation once (ruling 7): the To do names the role, Due does not repeat it; review rows keep it in Due', async () => {
    stubMyWork();
    renderMyWork();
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
    renderMyWork();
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
    renderMyWork();
    await overdueTable();
    const first = queueRowOf('per-1');
    expect(within(first).getByTestId('queue-task')).toHaveTextContent('Escalated to Manager (approver)');
    expect(within(first).queryByTestId('sla-escalated')).toBeNull();
  });

  it('dates in the short plant form, no zone per row; on hold shows the badge and no time', async () => {
    stubMyWork();
    renderMyWork();
    await overdueTable();
    const cells = within(queueRowOf('per-1')).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent('unit200 · 13 Oct · Morning');
    expect(cells[2]).toHaveTextContent(/^14 Oct 14:30$/);
    for (const cell of screen.getAllByRole('cell')) expect(cell.textContent).not.toContain('(+');
    const held = within(queueRowOf('per-6')).getAllByRole('cell')[2];
    expect(held).toHaveTextContent(/^Waiting for data$/);
    expect(screen.queryByText(/paused/)).toBeNull();
  });

  it('row target (Ask 2, UI review 36.1): a submitted period opens Review & close, a draft Reconciliation; a unit without a plan, no target', async () => {
    stubMyWork();
    renderMyWork();
    await overdueTable();
    expect(within(queueRowOf('per-2')).getByRole('link', { name: 'unit200 · 13 Oct · Night' })).toHaveAttribute('href', '/plans/plan-1/periods/per-2/review');
    expect(within(queueRowOf('per-1')).getByRole('link', { name: 'unit200 · 13 Oct · Morning' })).toHaveAttribute('href', '/plans/plan-1/periods/per-1');
    const orphan = queueRowOf('per-7');
    expect(within(orphan).getByTestId('no-plan')).toHaveTextContent(/^This unit has no plan to open the period from · Plans$/);
    expect(within(orphan).queryByText(/No approved plan/)).toBeNull();
    expect(within(orphan).getByRole('link', { name: 'Plans' })).toHaveAttribute('href', '/planning');
    expect(within(orphan).queryByRole('link', { name: /unit200/ })).toBeNull();
    fireEvent.click(within(orphan).getAllByRole('cell')[2]);
    expect(where.current).toBe('/my-queue');
    fireEvent.click(within(queueRowOf('per-2')).getAllByRole('cell')[2]);
    expect(where.current).toBe('/plans/plan-1/periods/per-2/review');
  });

  it('Pending approvals (Ask 3) in the card head before the help, for readers who reach it', async () => {
    actAs('production_accountant');
    stubMyWork();
    renderMyWork();
    await overdueTable();
    const link = within(card()).getByRole('link', { name: 'Pending approvals' });
    expect(link).toHaveAttribute('href', '/approvals');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    const help = within(card()).getByRole('button', { name: 'About this card: Periods waiting for you' });
    expect(link.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a viewer gets no Pending approvals link', async () => {
    actAs('viewer');
    stubMyWork();
    renderMyWork('/my-queue?tab=periods');
    await overdueTable();
    expect(screen.queryByRole('link', { name: 'Pending approvals' })).toBeNull();
  });

  it('phone (ruling 10): one stacked column per table, each row with its Period, To do and Due', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    stubMyWork();
    renderMyWork();
    await overdueTable();
    for (const table of screen.getAllByRole('table')) expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(screen.getAllByTestId('queue-row')).toHaveLength(7);
    const stacked = screen.getAllByTestId('queue-row').find((node) => node.getAttribute('data-period-id') === 'per-1') as HTMLElement;
    expect(within(stacked).getByRole('link', { name: 'unit200 · 13 Oct · Morning' })).toBeInTheDocument();
    expect(within(stacked).getByTestId('queue-task')).toHaveTextContent('Escalated to Manager (approver)');
    expect(stacked).toHaveTextContent('14 Oct 14:30');
  });

  it('the help: the former sentence, where a row leads, where other work lives, and the list time', async () => {
    stubMyWork();
    renderMyWork();
    await overdueTable();
    fireEvent.click(within(card()).getByRole('button', { name: 'About this card: Periods waiting for you' }));
    const dialog = screen.getByRole('dialog', { name: 'About periods waiting for you' });
    expect(within(dialog).getByText('My work')).toBeInTheDocument();
    expect(dialog).toHaveTextContent(
      "Periods waiting for you, to prepare, to review, or escalated to your role, earliest due first. Deadlines follow the plant's reconciliation policy.",
    );
    expect(dialog).toHaveTextContent('Review & close');
    expect(dialog).toHaveTextContent('Event Hub');
    expect(dialog).toHaveTextContent('As of 13 Nov 10:42');
    expect(dialog.textContent).not.toMatch(/server/i);
  });

  it('empty: the own words inside the card, no table, the help still there', async () => {
    stubMyWork({ queue: [] });
    renderMyWork();
    expect(await screen.findByTestId('my-work-periods-empty')).toHaveTextContent('Nothing waiting for you');
    expect(card()).toContainElement(screen.getByTestId('my-work-periods-empty'));
    expect(screen.queryByRole('table')).toBeNull();
    expect(within(card()).getByRole('button', { name: 'About this card: Periods waiting for you' })).toBeInTheDocument();
  });

  it('error: Retry inside the card, never the empty words', async () => {
    stubMyWork({ failQueue: true });
    renderMyWork();
    expect(await within(card()).findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('Nothing waiting for you')).toBeNull();
  });
});
