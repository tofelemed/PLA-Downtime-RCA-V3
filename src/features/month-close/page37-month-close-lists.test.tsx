import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import type { ReconciliationExceptionView } from '@/api/v2/types/reconciliation-exceptions';
import { actAs } from '@/test/acting-user';
import { cappedMonthCloseFixture, monthCloseFixture } from './month-close-test-fixtures';
import { renderClose, stubMonthClose, viewport } from './page37-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const LEFT_OUT = '30 production days have no approved plan or declared target and are not part of this close.';

const exception = (extra: Partial<ReconciliationExceptionView>): ReconciliationExceptionView => ({
  id: 'x1', type: 'stale_submission', periodId: 'p-1', unitId: 'u1', unitName: 'Extruder 1', planId: 'plan-1',
  localDate: '2026-10-20', shiftName: 'A', utcStart: '2026-10-20T02:30:00Z', utcEnd: '2026-10-20T10:30:00Z',
  workflowState: 'stale', revision: 1, count: 1, message: 'Inputs changed after submission',
  target: { screen: 'period', planId: 'plan-1', periodId: 'p-1', section: 'review' }, ...extra,
});

describe('page 37 — what the close leaves out (Ask 1, ruling 27)', () => {
  let view: MonthCloseView;
  let unconfigure: () => void;
  beforeEach(() => {
    view = monthCloseFixture(); actAs('manager_approver', 'reza');
    view.prerequisites = { ...view.prerequisites, periods: 0, approved: 0, pendingCount: 0, days: 0, certifiedDays: 0, uncertifiedDayCount: 0, uncoveredDayCount: 30,
      uncoveredDays: [{ unitId: 'u1', unitName: 'HDPE Extruder 1', localDate: '2026-10-23', shifts: 1 }] };
    unconfigure = stubMonthClose(() => view, []);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('Overview: a "!" after Prerequisites names the days left out; the Periods card says why nothing is counted', async () => {
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-uncovered-note')).toHaveAccessibleName(LEFT_OUT);
    expect(screen.getByTestId('close-count-periods')).toHaveAccessibleDescription('No period has an approved plan or declared target');
    expect(screen.queryByTestId('uncovered-days')).toBeNull();
  });

  it('Periods and Days say why they are empty; the days are listed once, on Days', async () => {
    const periods = renderClose('?month=1405-07&section=periods'); await screen.findByTestId('pending-periods');
    expect(screen.getByTestId('pending-none')).toHaveTextContent('No period of this month has an approved plan or declared target, so none is counted here.');
    expect(screen.queryByTestId('uncovered-days')).toBeNull();
    periods.unmount();
    renderClose('?month=1405-07&section=days'); await screen.findByTestId('uncertified-days');
    expect(screen.getByTestId('days-certified')).toHaveTextContent('No production day of this month has an approved plan or declared target, so none is counted here.');
    expect(screen.getByRole('heading', { name: 'Days without a plan or target' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Days without a plan or target' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(screen.getByTestId('uncovered-days')).getAllByRole('row')).toHaveLength(2);
  });

  it('no "My work" link on Periods; "Plans" on Days is the shared card link, no underline', async () => {
    const periods = renderClose('?month=1405-07&section=periods');
    expect(within(await screen.findByTestId('pending-periods')).queryByRole('link', { name: 'My work' })).toBeNull();
    periods.unmount();
    renderClose('?month=1405-07&section=days');
    const plans = within(await screen.findByTestId('uncovered-days')).getByRole('link', { name: 'Plans' });
    expect(plans).toHaveAttribute('href', '/planning');
    expect(plans).toHaveClass('text-sm', 'font-medium', 'text-primary');
    expect(plans).not.toHaveClass('underline');
  });

  it('Days without a plan or target grows with its rows, with no box that scrolls on its own; a long list pages (fix round 2, 37.11)', async () => {
    const days = Array.from({ length: 27 }, (_, i) => ({ unitId: 'u1', unitName: 'HDPE Extruder 1', localDate: `2026-10-${String(i + 1).padStart(2, '0')}`, shifts: 3 }));
    view.prerequisites = { ...view.prerequisites, uncoveredDayCount: 27, uncoveredDays: days };
    renderClose('?month=1405-07&section=days');
    const card = await screen.findByTestId('uncovered-days');
    const table = within(card).getByRole('table', { name: 'Days without a plan or target' });
    for (let box = table.parentElement; box && box !== card; box = box.parentElement) expect(box.style.maxHeight).toBe('');
    expect(table.querySelectorAll('tbody tr')).toHaveLength(20);
    const pager = within(card).getByRole('navigation', { name: 'Days without a plan or target pages' });
    fireEvent.click(within(pager).getByRole('button', { name: 'Next page' }));
    expect(table.querySelectorAll('tbody tr')).toHaveLength(7);
  });

  it('some periods counted, all approved', async () => {
    view.prerequisites = { ...view.prerequisites, periods: 90, approved: 90, uncoveredDayCount: 2 };
    renderClose('?month=1405-07&section=periods'); await screen.findByTestId('pending-periods');
    expect(screen.getByTestId('pending-none')).toHaveTextContent('Every period with an approved plan or declared target is approved.');
  });

  it('the Close quantities and Lock confirmations name the days left out', async () => {
    const closer = renderClose(); fireEvent.click(await screen.findByTestId('step-close-quantities'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(LEFT_OUT);
    closer.unmount();
    actAs('finance_approver', 'kamran');
    view.state = 'finance_signed_off';
    view.signOffs = { ...view.signOffs, quantitiesClosedBy: { id: 'manager', name: 'Manager' } };
    renderClose(); fireEvent.click(await screen.findByTestId('step-lock'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(LEFT_OUT);
  });

  it('without days left out none of these texts shows', async () => {
    view = monthCloseFixture();
    renderClose(); fireEvent.click(await screen.findByTestId('step-close-quantities'));
    expect(screen.queryByTestId('close-uncovered-note')).toBeNull();
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('not part of this close');
  });
});

describe('page 37 — list tabs', () => {
  let view: MonthCloseView;
  let rows: ReconciliationExceptionView[];
  let unconfigure: () => void;
  beforeEach(() => {
    view = cappedMonthCloseFixture(); rows = []; actAs('manager_approver', 'reza');
    unconfigure = stubMonthClose(() => view, [], () => rows);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('Periods: "50 of 70" beside the title, status badges, Shift named once, no My work link', async () => {
    renderClose('?month=1405-07&section=periods'); const card = await screen.findByTestId('pending-periods');
    expect(within(card).getByTestId('close-capped')).toHaveTextContent(/^50 of 70$/);
    expect(within(card).queryByText(/are listed/)).toBeNull();
    expect(within(card).getAllByRole('row')[1].querySelector('[data-tone]')).not.toBeNull();
    expect(within(card).queryByRole('columnheader', { name: 'Shift' })).toBeNull();
    expect(within(card).queryByRole('link')).toBeNull();
  });

  it('Periods: the whole row opens the period’s Review & close page (owner decision 2)', async () => {
    view.prerequisites = { ...view.prerequisites, pendingCount: 2, pending: [
      { periodId: 'p1', unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-20', shiftName: null, workflow: 'draft' },
      { periodId: 'p2', unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-21', shiftName: 'A', workflow: 'in_review', planId: 'plan-a' },
    ] };
    renderClose('?month=1405-07&section=periods'); const card = await screen.findByTestId('pending-periods');
    fireEvent.click(within(card).getAllByRole('row')[2]);
    expect(screen.getByTestId('test-location-path')).toHaveTextContent('/plans/plan-a/periods/p2/review');
  });

  it('Periods: three rows, no capped line; each period by its one name, a whole day by its date (owner P02 D14)', async () => {
    view.prerequisites = { ...view.prerequisites, pendingCount: 2, pending: [
      { periodId: 'p1', unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-20', shiftName: null, workflow: 'draft' },
      { periodId: 'p2', unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-21', shiftName: 'A', workflow: 'none', planId: 'plan-a' },
    ] };
    renderClose('?month=1405-07&section=periods'); const card = await screen.findByTestId('pending-periods');
    expect(within(card).queryByText(/are listed/)).toBeNull();
    expect(within(card).getByRole('cell', { name: /(^|\.)\s*20 Oct$/ })).toBeInTheDocument();
    expect(within(card).getByRole('cell', { name: /(^|\.)\s*21 Oct · Shift A$/ })).toBeInTheDocument();
    expect(within(card).getByText('Not calculated')).toBeInTheDocument();
  });

  it('Proposals: "System proposal", Created in the short form; a period without a plan opens /periods/:id/review', async () => {
    view.prerequisites = { ...view.prerequisites, openProposalCount: 1, openProposals: [
      { proposalId: 'cp1', periodId: 'p1', unitId: 'u1', localDate: '2026-10-20', trigger: 'event_change', planId: null, manualReason: null, createdAt: '2026-10-25T08:00:00Z' },
    ] };
    renderClose('?month=1405-07&section=proposals'); const card = await screen.findByTestId('open-proposals');
    expect(within(card).getByRole('heading', { name: 'Open change proposals' })).toBeInTheDocument();
    expect(within(card).getByText('System proposal')).toBeInTheDocument();
    expect(within(card).getByRole('cell', { name: '25 Oct 11:30' })).toBeInTheDocument();
    fireEvent.click(within(card).getAllByRole('row')[1]);
    expect(screen.getByTestId('test-location-path')).toHaveTextContent('/periods/p1/review');
  });

  it('Exceptions: the shared workflow words, the problem glyph, the fix as a small button; the row opens it', async () => {
    rows = [exception({})];
    renderClose('?month=1405-07&section=exceptions'); const card = await screen.findByTestId('close-exceptions');
    expect(await within(card).findByText('In review (inputs changed)')).toBeInTheDocument();
    expect(within(card).getByTestId('exception-type').querySelector('svg')).not.toBeNull();
    const fix = within(card).getByTestId('exception-link');
    expect(fix).toHaveTextContent(/^Open review$/);
    expect(fix.querySelector('[data-exit-glyph]')).toBeNull();
    fireEvent.click(within(card).getAllByRole('row')[1]);
    expect(screen.getByTestId('test-location-path')).toHaveTextContent('/plans/plan-1/periods/p-1/review');
  });

  it('History: When · Step · By · Comment or reason, the self-decision badge, no count', async () => {
    view.history = [{ id: 'h1', action: 'close_quantities', fromState: 'open', toState: 'quantities_closed', actor: { id: 'admin', name: 'Admin' },
      reason: 'All approved', detail: {}, selfDecided: true, createdAt: '2026-10-25T08:00:00Z' }];
    renderClose('?month=1405-07&section=history'); const history = await screen.findByTestId('close-history');
    expect(within(history).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['When', 'Step', 'By', 'Comment or reason']);
    expect(within(history).getByText('25 Oct 2026 11:30')).toBeInTheDocument();
    expect(within(history).getByTestId('self-decision-badge')).toBeInTheDocument();
    expect(screen.queryByText(/History \(/)).toBeNull();
  });

  it('History empty', async () => {
    renderClose('?month=1405-07&section=history');
    expect(await screen.findByTestId('close-history-empty')).toHaveTextContent('No close step recorded for this month.');
  });

  it('phones: Periods, Proposals, Exceptions and History stack into one column; Days keeps two', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    rows = [exception({})];
    view.history = [{ id: 'h1', action: 'lock', fromState: 'finance_signed_off', toState: 'locked', actor: null, reason: null, detail: {}, createdAt: '2026-10-25T08:00:00Z' }];
    for (const [section, testId] of [['periods', 'pending-periods'], ['proposals', 'open-proposals'], ['exceptions', 'close-exceptions'], ['history', 'close-history']]) {
      const page = renderClose(`?month=1405-07&section=${section}`);
      const card = await screen.findByTestId(testId);
      if (section === 'exceptions') await within(card).findByTestId('exception-row');
      expect(within(card).getAllByRole('columnheader')).toHaveLength(1);
      page.unmount();
    }
    renderClose('?month=1405-07&section=days');
    expect(within(await screen.findByTestId('uncertified-days')).getAllByRole('columnheader')).toHaveLength(2);
  });
});
