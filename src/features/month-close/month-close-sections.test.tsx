import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { monthCloseFixture, cappedMonthCloseFixture } from './month-close-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const { MonthClosePage } = await import('./month-close-page');
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
interface Call { path: string; method: string }
const sectionLink = (name: string) => within(screen.getByRole('navigation', { name: 'Month close sections' })).getByRole('link', { name });

function NavigationProbe() {
  const location = useLocation(); const navigate = useNavigate();
  return <><output data-testid="test-location">{location.search}</output>
    <button onClick={() => navigate(-1)}>Test Back</button><button onClick={() => navigate(1)}>Test Forward</button>
    <button onClick={() => navigate('/month-close?month=1405-06')}>Test external month change</button>
    <button onClick={() => navigate('/month-close?month=1405-07&section=history')}>Test external section change</button></>;
}

describe('month-close section navigation and command ownership', () => {
  let view: MonthCloseView;
  let calls: Call[];
  let unconfigure: () => void;
  let postReply: (() => Promise<Response>) | undefined;
  function mount(search = '?month=1405-07') {
    return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/month-close${search}`]}><MonthClosePage /><NavigationProbe /></MemoryRouter>
    </QueryClientProvider>);
  }
  beforeEach(() => {
    view = monthCloseFixture(); calls = []; postReply = undefined; actAs('manager_approver', 'manager');
    unconfigure = configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname; const method = init.method ?? 'GET';
      if (path.endsWith('/plant-clock')) return json(hdpeClockView()); // the month nav's latest month, not a monthly read
      calls.push({ path, method });
      if (method === 'POST' && postReply) return postReply();
      const month = path.split('/').at(-1)!;
      return json(method === 'GET' && month !== 'current' ? { ...view, monthKey: month } : view);
    }));
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it.each([
    ['overview', 'Overview', 'close-prerequisites'], ['periods', 'Periods', 'pending-periods'],
    ['days', 'Days', 'uncertified-days'], ['proposals', 'Proposals', 'open-proposals'], ['history', 'History', 'close-history-empty'],
  ])('loads and remounts the %s bookmark without changing its query', async (section, label, panel) => {
    const search = `?month=1405-07&section=${section}&source=review`;
    const first = mount(search); await screen.findByTestId(panel);
    expect(sectionLink(label)).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('test-location')).toHaveTextContent(search);
    if (section !== 'overview') expect(screen.queryByTestId('close-sign-offs')).not.toBeInTheDocument();
    first.unmount(); mount(search); await screen.findByTestId(panel);
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(0);
  });

  it('falls back from an invalid section to overview without replacing the URL', async () => {
    mount('?month=1405-07&section=missing&source=review');
    await screen.findByTestId('close-prerequisites');
    expect(sectionLink('Overview')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('test-location')).toHaveTextContent('section=missing&source=review');
    expect(calls).toHaveLength(1);
  });

  it('count links, tabs and Back/Forward preserve context without additional monthly reads', async () => {
    view = cappedMonthCloseFixture(); mount('?month=1405-07&source=review');
    await userEvent.click(await screen.findByTestId('close-count-periods'));
    expect(screen.getByTestId('test-location')).toHaveTextContent('month=1405-07&source=review&section=periods');
    await userEvent.click(sectionLink('Days'));
    await userEvent.click(screen.getByRole('button', { name: 'Test Back' }));
    expect(sectionLink('Periods')).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Test Forward' }));
    expect(sectionLink('Days')).toHaveAttribute('aria-current', 'page');
    await userEvent.click(sectionLink('Overview'));
    for (const section of ['days', 'proposals']) {
      expect(screen.getByTestId(`close-count-${section}`)).toHaveAttribute('href', `/month-close?month=1405-07&source=review&section=${section}`);
    }
    expect(screen.getAllByTestId('close-sign-offs')).toHaveLength(1);
    expect(screen.queryByTestId('pending-periods')).not.toBeInTheDocument();
    expect(calls).toHaveLength(1);
  });

  it('Tab moves through the section links in order (no arrow keys)', async () => {
    mount(); await screen.findByTestId('close-prerequisites');
    sectionLink('Overview').focus();
    await userEvent.tab();
    expect(sectionLink('Periods')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByTestId('pending-periods')).toBeVisible();
    expect(sectionLink('Periods')).toHaveAttribute('aria-current', 'page');
    expect(calls).toHaveLength(1);
  });

  it('one click on a section link records one history entry', async () => {
    mount('?month=1405-07&section=proposals&source=review');
    await screen.findByTestId('open-proposals');
    await userEvent.click(sectionLink('History'));
    expect(sectionLink('History')).toHaveAttribute('aria-current', 'page');
    await userEvent.click(screen.getByRole('button', { name: 'Test Back' }));
    expect(sectionLink('Proposals')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('test-location')).toHaveTextContent('?month=1405-07&section=proposals&source=review');
    await userEvent.click(screen.getByRole('button', { name: 'Test Forward' }));
    expect(sectionLink('History')).toHaveAttribute('aria-current', 'page');
    expect(calls).toHaveLength(1);
  });

  it.each([['periods', 'pending'], ['days', 'uncertifiedDays'], ['proposals', 'openProposals']] as const)('discloses a missing %s sample without presenting an empty backlog', async (section, key) => {
    view = cappedMonthCloseFixture(); view.prerequisites[key] = [];
    mount(`?month=1405-07&section=${section}`);
    expect(await screen.findByText(/records reported; sample rows are unavailable/)).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: /pages/ })).not.toBeInTheDocument();
  });

  it('distinguishes policy-disabled blockers while retaining their reported counts and lists', async () => {
    view = cappedMonthCloseFixture(); view.policy.requireCertifiedDays = false; view.policy.blockOnOpenProposals = false;
    mount(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-count-days-value')).toHaveTextContent('60');
    expect(screen.getByTestId('close-count-days')).toHaveAccessibleDescription('Certification does not block close under this policy');
    expect(screen.getByTestId('close-count-proposals-value')).toHaveTextContent('56');
    expect(screen.getByTestId('close-count-proposals')).toHaveAccessibleDescription('Open proposals do not block close under this policy');
    await userEvent.click(sectionLink('Days'));
    expect(within(screen.getByTestId('uncertified-days')).getByTestId('close-not-blocking')).toHaveTextContent('Does not block close');
    expect(screen.getByRole('table', { name: 'Days not certified' }).querySelectorAll('tbody tr')).toHaveLength(50);
  });

  it('says when the month ends and lists the expected periods that do not exist yet (Marun G1), for every reader', async () => {
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false, monthEndsAt: '2026-10-23T02:30:00Z', missingPeriodCount: 13,
      missingPeriods: [{ unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-21', shiftName: 'A', utcStart: '2026-10-21T02:30:00Z' }] };
    mount(); await screen.findByTestId('close-month-end');
    expect(screen.getByTestId('step-close-quantities')).toBeDisabled();
    expect(screen.getByTestId('close-month-end-status')).toHaveTextContent('23 Oct 06:00 · not ended yet');
    expect(screen.getByTestId('close-count-missing-value')).toHaveTextContent('13');
    await userEvent.click(screen.getByTestId('close-count-missing'));
    const missing = await screen.findByTestId('close-missing-periods');
    expect(within(missing).getByTestId('close-capped')).toHaveTextContent('1 of 13');
    expect(within(missing).getAllByRole('row')[1]).toHaveTextContent('21 OctExtruder 1A');
    expect(screen.queryByRole('button', { name: 'About the month end' })).not.toBeInTheDocument();
  });

  it('shows explicit empty states for all lists and history', async () => {
    mount(); await screen.findByTestId('close-prerequisites');
    for (const [label, id] of [['Periods', 'pending-none'], ['Days', 'days-certified'], ['Proposals', 'proposals-none'], ['History', 'close-history-empty']]) {
      await userEvent.click(sectionLink(label)); expect(await screen.findByTestId(id)).toBeVisible();
    }
  });

  it('shows history directly, including the actor, reason and server timestamp', async () => {
    view.history = [{ id: 'h1', action: 'reopen', fromState: 'finance_signed_off', toState: 'open', actor: { id: 'finance', name: 'Finance reviewer' },
      reason: 'Late laboratory result', detail: {}, createdAt: '2026-10-25T08:00:00Z' }];
    mount('?month=1405-07&section=history'); const history = await screen.findByTestId('close-history');
    const row = within(history).getAllByRole('row')[1];
    expect(row).toHaveTextContent('25 Oct 2026 11:30');
    expect(row).toHaveTextContent('Month reopened');
    expect(row).toHaveTextContent('Finance reviewer');
    expect(row).toHaveTextContent('Late laboratory result');
    expect(screen.queryByRole('button', { name: 'History' })).not.toBeInTheDocument();
  });

  it('drops an unsubmitted confirmation when browser navigation changes the month', async () => {
    mount(); fireEvent.click(await screen.findByTestId('step-close-quantities'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Mehr 1405');
    fireEvent.change(screen.getByTestId('step-close-quantities-text'), { target: { value: 'Old month notes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Test external month change', hidden: true }));
    await waitFor(() => expect(screen.getByTestId('month-label')).toHaveAttribute('data-month', '1405-06'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('step-close-quantities'));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Shahrivar 1405');
    expect(screen.getByTestId('step-close-quantities-text')).toHaveValue('');
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Close quantities' }));
    await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toEqual([{ method: 'POST', path: '/api/v2/month-closes/1405-06/close-quantities' }]));
  });

  it('unmounts a confirmation on section navigation without sending a command', async () => {
    mount(); fireEvent.click(await screen.findByTestId('step-close-quantities'));
    fireEvent.click(screen.getByRole('button', { name: 'Test external section change', hidden: true }));
    await screen.findByTestId('close-history-empty');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls.every((call) => call.method === 'GET')).toBe(true);
  });

  it('an already pending command keeps its original month even when navigation changes the view', async () => {
    let complete!: (response: Response) => void;
    postReply = () => new Promise<Response>((resolve) => { complete = resolve; });
    mount(); fireEvent.click(await screen.findByTestId('step-close-quantities'));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Close quantities' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Test external month change', hidden: true }));
    await waitFor(() => expect(screen.getByTestId('month-label')).toHaveAttribute('data-month', '1405-06'));
    complete(json({ ...view, state: 'quantities_closed' }));
    await waitFor(() => expect(screen.getByTestId('step-close-quantities')).toBeEnabled());
    expect(calls.filter((call) => call.method === 'POST')).toEqual([{ method: 'POST', path: '/api/v2/month-closes/1405-07/close-quantities' }]);
  });
});
