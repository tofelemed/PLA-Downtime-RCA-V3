import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { actAs } from '@/test/acting-user';
import { CloseActions } from './components/close-actions';
import { monthCloseFixture } from './month-close-test-fixtures';
import { renderClose, stubMonthClose, type Call } from './page37-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const header = () => screen.getByRole('banner');
const primaries = () => screen.getByTestId('close-sign-offs').querySelectorAll('[data-emphasis="primary"]');

describe('page 37 — Month close: header, month, tabs (owner decision 1, 13 Dec 2026)', () => {
  let view: MonthCloseView;
  let calls: Call[];
  let unconfigure: () => void;
  beforeEach(() => {
    view = monthCloseFixture(); calls = []; actAs('manager_approver', 'manager');
    unconfigure = stubMonthClose(() => view, calls);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('header: the section label, the title and the month dropdown at the top right; no ‹ › steppers, no date range', async () => {
    renderClose('?month=1405-07&section=periods'); await screen.findByTestId('pending-periods');
    expect(within(header()).getByText('Daily operations')).toBeInTheDocument();
    expect(within(header()).getByRole('heading', { level: 1, name: 'Month close' })).toBeInTheDocument();
    expect(within(header()).getByRole('combobox', { name: 'Month' })).toHaveDisplayValue('Mehr 1405');
    expect(within(header()).queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('month-next')).toBeNull();
    expect(screen.queryByTestId('month-previous')).toBeNull();
    expect(screen.queryByTestId('close-month-dates')).toBeNull();
    expect(document.body.textContent).not.toContain('23 Sep – 22 Oct 2026');
    expect(screen.queryByRole('combobox', { name: 'Unit' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Problem' })).toBeNull();
  });

  it('Exceptions: Unit and Problem at the right of the card head, "All units" and "All problems"', async () => {
    renderClose('?month=1405-07&section=exceptions'); const card = await screen.findByTestId('close-exceptions');
    expect(within(card).getByRole('combobox', { name: 'Unit' })).toHaveDisplayValue('All units');
    expect(within(card).getByRole('combobox', { name: 'Problem' })).toHaveDisplayValue('All problems');
    expect(within(header()).queryByRole('combobox', { name: 'Unit' })).toBeNull();
  });

  it('month dropdown (Ask 2): plant months in Solar Hijri; a choice keeps the section and asks once', async () => {
    renderClose('?month=1405-07&section=history'); await screen.findByTestId('close-history-empty');
    const month = within(header()).getByRole('combobox', { name: 'Month' });
    expect(within(month).getAllByRole('option').length).toBeGreaterThanOrEqual(24);
    expect(within(month).getByRole('option', { name: 'Mordad 1405' })).toBeInTheDocument();
    fireEvent.change(month, { target: { value: '1405-05' } });
    await waitFor(() => expect(screen.getByTestId('month-label')).toHaveAttribute('data-month', '1405-05'));
    expect(screen.getByTestId('test-location')).toHaveTextContent('?month=1405-05&section=history');
    expect(calls.filter((c) => c.path.endsWith('/month-closes/1405-05'))).toHaveLength(1);
  });

  it('tab row: six links in order; the current one marked; links keep month and unit', async () => {
    renderClose('?month=1405-07&unit=u1'); await screen.findByTestId('close-prerequisites');
    const nav = screen.getByRole('navigation', { name: 'Month close sections' });
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Overview', 'Periods', 'Days', 'Proposals', 'Exceptions', 'History']);
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Periods' })).toHaveAttribute('href', '/month-close?month=1405-07&unit=u1&section=periods');
    expect(screen.queryByRole('tablist')).toBeNull();
    await userEvent.click(within(nav).getByRole('link', { name: 'Periods' }));
    expect(await screen.findByTestId('pending-periods')).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Periods' })).toHaveAttribute('aria-current', 'page');
  });

  it('no foot strip and no "Next" link (owner 9 Dec 2026)', async () => {
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.queryByTestId('close-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });
});

describe('page 37 — Overview', () => {
  let view: MonthCloseView;
  let unconfigure: () => void;
  beforeEach(() => {
    view = monthCloseFixture(); actAs('manager_approver', 'manager');
    unconfigure = stubMonthClose(() => view, []);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('order: Close steps, Prerequisites, Deadlines; one rule "?" per card', async () => {
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Close steps', 'Prerequisites', 'Deadlines']);
    for (const card of ['Close steps', 'Prerequisites', 'Deadlines']) expect(screen.getByRole('button', { name: `About this card: ${card}` })).toBeInTheDocument();
  });

  it('progress line: five steps in order with their state badges; who signs a step still to come', async () => {
    renderClose(); const line = await screen.findByRole('list', { name: 'Close steps' });
    const steps = within(line).getAllByRole('listitem');
    expect(steps.map((step) => step.dataset.testid)).toEqual(['close-step-prerequisites', 'close-step-quantities', 'close-step-materiality', 'close-step-finance', 'close-step-lock']);
    expect(steps.map((step) => step.dataset.status)).toEqual(['done', 'current', 'not-required', 'pending', 'pending']);
    expect(screen.getByTestId('close-headline')).toHaveTextContent('Met');
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('signoff-quantities')).toHaveTextContent('Manager approver');
    expect(screen.getByTestId('signoff-finance')).toHaveTextContent('Finance approver');
    expect(screen.queryByTestId('signoff-materiality')).toBeNull();
    expect(screen.getByTestId('close-state')).toHaveTextContent('Open');
  });

  it('blocker cards: label, icon and value; the meaning on hover; the whole card opens its tab', async () => {
    view.prerequisites = { ...view.prerequisites, periods: 0, approved: 0, pendingCount: 0 };
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-count-periods-value')).toHaveTextContent('0');
    expect(screen.getByTestId('close-count-days')).toHaveAccessibleDescription('30 of 30 certified');
    for (const [id, section] of [['periods', 'periods'], ['days', 'days'], ['proposals', 'proposals'], ['missing', 'periods']]) {
      expect(screen.getByTestId(`close-count-${id}`)).toHaveAttribute('href', `/month-close?month=1405-07&section=${section}`);
    }
  });

  it('a prerequisite the policy does not apply has no card, unless its count is above zero', async () => {
    view.policy = { ...view.policy, requireCertifiedDays: false, blockOnOpenProposals: false };
    view.prerequisites = { ...view.prerequisites, openProposalCount: 2 };
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.queryByTestId('close-count-days')).toBeNull();
    expect(screen.getByTestId('close-count-proposals')).toHaveAccessibleDescription('Open proposals do not block close under this policy');
  });

  it.each(['production_accountant', 'production_engineer'])('the month end shows in Deadlines for %s', async (role) => {
    actAs(role, 'reader');
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false };
    renderClose(); await screen.findByTestId('close-prerequisites');
    const status = screen.getByTestId('close-month-end-status');
    expect(status).toHaveTextContent('1 Nov 00:00 · not ended yet');
    expect(screen.getByRole('region', { name: 'Deadlines' })).toContainElement(status);
    expect(screen.getByTestId('close-headline')).toHaveTextContent('Month not ended');
  });

  it('missing expected periods for every reader: a card on Overview, the list on Periods', async () => {
    actAs('production_accountant', 'sara');
    const shift = (name: string, utcStart: string) => ({ unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-21', shiftName: name, utcStart });
    view.prerequisites = { ...view.prerequisites, met: false, missingPeriodCount: 3,
      missingPeriods: [shift('A', '2026-10-21T02:30:00Z'), shift('B', '2026-10-21T10:30:00Z'), shift('C', '2026-10-21T18:30:00Z')] };
    const first = renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-count-missing-value')).toHaveTextContent('3');
    expect(screen.getByTestId('close-headline')).toHaveTextContent('Not met');
    expect(screen.queryByTestId('step-close-quantities')).toBeNull();
    first.unmount();
    renderClose('?month=1405-07&section=periods');
    const list = await screen.findByTestId('close-missing-periods');
    expect(within(list).getAllByRole('row')).toHaveLength(4);
    expect(within(list).getAllByRole('row')[1]).toHaveTextContent('21 OctExtruder 1A');
  });

  it('one primary: the current step; finance steps wait on their nodes; reopen at the head', async () => {
    actAs('SuperAdmin', 'admin');
    const first = renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getByTestId('close-step-quantities')).toContainElement(screen.getByTestId('step-close-quantities'));
    expect(screen.getByTestId('step-close-quantities')).toHaveAttribute('data-emphasis', 'primary');
    expect(screen.getByTestId('close-step-finance')).toContainElement(screen.getByTestId('step-finance-sign-off'));
    expect(screen.getByTestId('step-finance-sign-off')).toHaveAttribute('data-emphasis', 'outline');
    expect(screen.getByTestId('close-step-lock')).toContainElement(screen.getByTestId('step-lock'));
    expect(primaries()).toHaveLength(1);
    first.unmount();
    view.state = 'quantities_closed';
    view.signOffs = { ...view.signOffs, quantitiesClosedBy: { id: 'manager', name: 'Reza' }, quantitiesClosedAt: '2026-11-02T06:42:00Z' };
    renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getByTestId('step-finance-sign-off')).toHaveAttribute('data-emphasis', 'primary');
    expect(screen.getByTestId('close-actions')).not.toContainElement(screen.getByTestId('step-reopen'));
    expect(screen.getByTestId('signoff-quantities')).toHaveTextContent('Reza · 2 Nov 10:12');
    expect(primaries()).toHaveLength(1);
  });

  it('reason once: the month end names its time beside "Close quantities…"', async () => {
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false };
    renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getAllByText('The month ends 1 Nov 00:00.')).toHaveLength(1);
    expect(screen.getByTestId('step-close-quantities')).toHaveAccessibleDescription('The month ends 1 Nov 00:00.');
    expect(screen.queryByTestId('close-blocked')).toBeNull();
  });

  it('adjustment totals (Ask 3) and findings in the shared quantity format', async () => {
    view.policy = { ...view.policy, materialityEnabled: true };
    view.materiality = { adjustmentTotals: [{ uom: 't', quantity: '3.2' }], findings: [{ quantity: '12.5', threshold: '10', uom: 't' }] };
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('materiality-totals')).toHaveTextContent('Adjusted3.2 t');
    expect(screen.getByTestId('materiality-findings')).toHaveTextContent('12.5 t · threshold 10 t');
  });

  it('roles: an engineer has no step; finance sees its steps disabled with reasons and none primary', async () => {
    actAs('production_engineer', 'leila');
    const first = renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getByTestId('close-actions').querySelectorAll('button')).toHaveLength(0);
    first.unmount();
    actAs('finance_approver', 'kamran');
    renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getByTestId('step-finance-sign-off')).toBeDisabled();
    expect(screen.getByTestId('step-lock')).toBeDisabled();
    expect(screen.getByText(/Plant management closes the quantities first/)).toBeVisible();
    expect(screen.getByText(/Finance signs off the month first/)).toBeVisible();
    expect(primaries()).toHaveLength(0);
  });

  it('approval page: CloseActions with only the lock renders that step apart, with its typed confirmation', () => {
    actAs('finance_approver', 'kamran');
    view.state = 'finance_signed_off';
    view.signOffs = { ...view.signOffs, quantitiesClosedBy: { id: 'manager', name: 'Manager' } };
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><CloseActions view={view} only={['lock']} /></MemoryRouter></QueryClientProvider>);
    const lock = screen.getByTestId('step-lock');
    expect(screen.getByTestId('close-destructive-steps')).toContainElement(lock);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(lock);
    expect(screen.getByTestId('step-lock-confirm')).toBeInTheDocument();
  });
});
