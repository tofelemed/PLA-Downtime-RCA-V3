import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { actAs } from '@/test/acting-user';
import { CloseActions } from './components/close-actions';
import { monthCloseFixture } from './month-close-test-fixtures';
import { renderClose, stubMonthClose, viewport, type Call } from './page37-test-kit';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const band = () => screen.getByRole('group', { name: 'Month close scope' });
const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const primaries = () => screen.getByTestId('close-sign-offs').querySelectorAll('[data-emphasis="primary"]');

describe('page 37 — Month close: header, band, tabs, foot strip', () => {
  let view: MonthCloseView;
  let calls: Call[];
  let unconfigure: () => void;
  beforeEach(() => {
    view = monthCloseFixture(); calls = []; actAs('manager_approver', 'manager');
    unconfigure = stubMonthClose(() => view, calls);
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('header: the eyebrow above the title, no button in the header', async () => {
    renderClose(); await screen.findByTestId('close-prerequisites');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Daily operations')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Month close' })).toBeInTheDocument();
    expect(within(header).queryByRole('button')).toBeNull();
  });

  it('band: the month field, then ‹ newer and › older; no filters off Exceptions', async () => {
    renderClose('?month=1405-07&section=periods'); await screen.findByTestId('pending-periods');
    const month = within(band()).getByRole('combobox', { name: 'Month' });
    expect(month).toHaveDisplayValue('Mehr 1405');
    const newer = within(band()).getByTestId('month-next');
    const older = within(band()).getByTestId('month-previous');
    expect(newer).toHaveAccessibleName('Newer month: Aban 1405');
    expect(older).toHaveAccessibleName('Older month: Shahrivar 1405');
    expect(before(month, newer) && before(newer, older)).toBe(true);
    // UI review 37.3: the shared band stepper, 36 px like the month field and every band select
    for (const step of [newer, older]) {
      expect(step).toHaveClass('h-9', 'w-9');
      expect(step).not.toHaveClass('h-10');
    }
    fireEvent.click(newer);
    await waitFor(() => expect(screen.getByTestId('month-label')).toHaveAttribute('data-month', '1405-08'));
    expect(within(band()).queryByRole('combobox', { name: 'Unit' })).toBeNull();
    expect(within(band()).queryByRole('combobox', { name: 'Problem' })).toBeNull();
  });

  it('band line 2 on Exceptions: "All units" and "All problems"', async () => {
    renderClose('?month=1405-07&section=exceptions'); await screen.findByTestId('close-exceptions');
    expect(within(band()).getByRole('combobox', { name: 'Unit' })).toHaveDisplayValue('All units');
    expect(within(band()).getByRole('combobox', { name: 'Problem' })).toHaveDisplayValue('All problems');
  });

  it('phone band: one button reading the month (and the filters on Exceptions)', async () => {
    vi.stubGlobal('matchMedia', viewport(390));
    const first = renderClose(); await screen.findByTestId('close-prerequisites');
    expect(within(band()).getByTestId('band-summary')).toHaveTextContent('Mehr 1405');
    first.unmount();
    renderClose('?month=1405-07&section=exceptions&problem=stale_submission'); await screen.findByTestId('close-exceptions');
    expect(within(band()).getByTestId('band-summary')).toHaveTextContent('Mehr 1405 · All units · Stale submission');
  });

  it('month field (Ask 2): plant months in Solar Hijri; a choice keeps the section and asks once', async () => {
    renderClose('?month=1405-07&section=history'); await screen.findByTestId('close-history-empty');
    const month = within(band()).getByRole('combobox', { name: 'Month' });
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

  it('no foot strip: the month’s dates once, in the short form, beside the month; no "Next" link (owner 9 Dec 2026)', async () => {
    const first = renderClose(); await screen.findByTestId('close-prerequisites');
    const dates = screen.getByTestId('close-month-dates');
    expect(dates).toHaveTextContent(/^23 Sep – 22 Oct 2026$/);
    expect(dates).toHaveClass('text-sm', 'text-muted-foreground');
    expect(document.body.textContent?.match(/23 Sep – 22 Oct 2026/g)).toHaveLength(1);
    expect(screen.queryByTestId('close-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    first.unmount();
    renderClose('?month=1405-07&section=history'); await screen.findByTestId('close-history-empty');
    expect(screen.getByTestId('close-month-dates')).toHaveTextContent('23 Sep – 22 Oct 2026');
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

  it('order: Prerequisites, Close status, Sign-offs; one help button per card, no toggletips', async () => {
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Prerequisites', 'Close status', 'Sign-offs']);
    for (const card of ['Prerequisites', 'Close status', 'Sign-offs']) expect(screen.getByRole('button', { name: `About this card: ${card}` })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'About Status and deadlines' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'About the month end' })).toBeNull();
  });

  it('tiles: server values, today’s captions, a drill to each tab', async () => {
    view.prerequisites = { ...view.prerequisites, periods: 0, approved: 0, pendingCount: 0 };
    renderClose(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-count-periods-value')).toHaveTextContent('0');
    expect(screen.getByTestId('close-count-days')).toHaveTextContent('30 of 30 certified');
    for (const [section, label] of [['periods', 'Periods'], ['days', 'Days'], ['proposals', 'Proposals']]) {
      expect(within(screen.getByTestId(`close-count-${section}`)).getByRole('link', { name: label })).toHaveAttribute('href', `/month-close?month=1405-07&section=${section}`);
    }
  });

  it.each(['production_accountant', 'production_engineer'])('the month end shows in Close status for %s', async (role) => {
    actAs(role, 'reader');
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false };
    renderClose(); await screen.findByTestId('close-prerequisites');
    const status = screen.getByTestId('close-month-end-status');
    expect(status).toHaveTextContent('1 Nov 00:00 · not ended yet');
    expect(screen.getByRole('region', { name: 'Close status' })).toContainElement(status);
  });

  it('missing expected periods for every reader, in Prerequisites', async () => {
    actAs('production_accountant', 'sara');
    const shift = (name: string, utcStart: string) => ({ unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-21', shiftName: name, utcStart });
    view.prerequisites = { ...view.prerequisites, met: false, missingPeriodCount: 3,
      missingPeriods: [shift('A', '2026-10-21T02:30:00Z'), shift('B', '2026-10-21T10:30:00Z'), shift('C', '2026-10-21T18:30:00Z')] };
    renderClose(); await screen.findByTestId('close-prerequisites');
    const note = screen.getByTestId('close-missing-periods');
    expect(screen.getByTestId('close-prerequisites')).toContainElement(note);
    expect(note).toHaveTextContent('3 expected periods do not exist yet');
    expect(note).toHaveTextContent('Extruder 1 · 21 Oct · shift A');
    expect(screen.queryByTestId('step-close-quantities')).toBeNull();
  });

  it('one primary: the reachable step; the lock and the reopen apart', async () => {
    actAs('SuperAdmin', 'admin');
    const first = renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getByTestId('step-close-quantities')).toHaveAttribute('data-emphasis', 'primary');
    expect(screen.getByTestId('step-finance-sign-off')).toHaveAttribute('data-emphasis', 'outline');
    expect(screen.getByTestId('close-destructive-steps')).toContainElement(screen.getByTestId('step-lock'));
    expect(primaries()).toHaveLength(1);
    first.unmount();
    view.state = 'quantities_closed';
    renderClose(); await screen.findByTestId('close-sign-offs');
    expect(screen.getByTestId('step-finance-sign-off')).toHaveAttribute('data-emphasis', 'primary');
    expect(screen.getByTestId('close-destructive-steps')).toContainElement(screen.getByTestId('step-reopen'));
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
    expect(screen.getByTestId('materiality-totals')).toHaveTextContent('Adjusted this month: 3.2 t');
    expect(screen.getByTestId('materiality-findings')).toHaveTextContent('12.5 t adjusted, threshold 10 t');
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
