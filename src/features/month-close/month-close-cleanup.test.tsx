import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { actAs } from '@/test/acting-user';
import { monthCloseFixture } from './month-close-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const { MonthClosePage } = await import('./month-close-page');
const sectionLink = (name: string) => within(screen.getByRole('navigation', { name: 'Month close sections' })).getByRole('link', { name });
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

describe('month close page cleanup', () => {
  let view: MonthCloseView;
  let unconfigure: () => void;
  function mount(search = '?month=1405-07') {
    return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/month-close${search}`]}><MonthClosePage /></MemoryRouter>
    </QueryClientProvider>);
  }
  beforeEach(() => {
    view = monthCloseFixture(); actAs('manager_approver', 'manager');
    unconfigure = configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async () => json(view)));
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('drops the header description, the count hint, the calendar suffix and the zone suffixes', async () => {
    view.prerequisites = { ...view.prerequisites, met: false, monthEnded: false, monthEndsAt: '2026-10-23T02:30:00Z' };
    mount(); await screen.findByTestId('close-prerequisites');
    const page = screen.getByTestId('month-close');
    expect(page).not.toHaveTextContent('Close the plant');
    expect(page).not.toHaveTextContent('Select a count');
    expect(page).not.toHaveTextContent('Solar Hijri month');
    expect(page).not.toHaveTextContent('Asia/Tehran');
    expect(page).not.toHaveTextContent('Working days skip');
    expect(page).not.toHaveTextContent('finance signs off independently');
    expect(page).not.toHaveTextContent('Settle open proposals');
    expect(page).not.toHaveTextContent('the quantities can be closed after that');
    expect(screen.getByTestId('close-headline')).toBeVisible();
    expect(screen.getByTestId('deadline-quantities')).toBeVisible();
    expect(screen.getByTestId('signoff-finance')).toBeVisible();
    expect(screen.getByTestId('step-close-quantities')).toBeDisabled();
    expect(screen.queryByTestId('close-blocked')).toBeNull();
    expect(screen.getByTestId('step-close-quantities')).toHaveAccessibleDescription('The month ends 23 Oct 06:00.');
  });

  it('no "?" on the status, deadline and sign-off cards (owner 13 Dec 2026)', async () => {
    mount(); await screen.findByTestId('close-prerequisites');
    for (const card of ['Deadlines', 'Close steps', 'Prerequisites']) expect(screen.queryByRole('button', { name: `About this card: ${card}` })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Close steps' })).toBeVisible();
  });

  it('names the uncovered days in a "!" on Overview (Ask 1) and lists them on Days', async () => {
    view.prerequisites = { ...view.prerequisites, uncoveredDayCount: 1, uncoveredDays: [{ unitId: 'u1', unitName: 'Extruder 1', localDate: '2026-10-23', shifts: 3 }] };
    const first = mount(); const note = await screen.findByTestId('close-uncovered-note');
    expect(note).toHaveAccessibleName('1 production day has no approved plan or declared target and is not part of this close.');
    expect(screen.queryByTestId('uncovered-days')).toBeNull();
    first.unmount();
    mount('?month=1405-07&section=days'); await screen.findByTestId('uncovered-days');
    expect(within(screen.getByTestId('uncovered-days')).getByRole('columnheader', { name: 'Date' })).toBeVisible();
    expect(screen.queryByRole('columnheader', { name: 'Operational date' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Plans' })).toBeVisible();
  });

  it('removes the section descriptions of the list tabs and the My work link', async () => {
    mount(); await screen.findByTestId('close-prerequisites');
    await userEvent.click(sectionLink('Periods'));
    expect(screen.getByRole('heading', { name: 'Periods not approved' })).toBeVisible();
    expect(screen.getByTestId('month-close')).not.toHaveTextContent('not a complete list');
    expect(screen.queryByRole('link', { name: 'My work' })).toBeNull();
    await userEvent.click(sectionLink('History'));
    expect(screen.getByTestId('month-close')).not.toHaveTextContent('newest first');
  });
});

describe('month close overview trims (24 Oct 2026)', () => {
  let view: MonthCloseView;
  let unconfigure: () => void;
  const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/month-close?month=1405-07']}><MonthClosePage /></MemoryRouter>
  </QueryClientProvider>);
  beforeEach(() => {
    view = monthCloseFixture(); actAs('manager_approver', 'manager');
    unconfigure = configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async () => json(view)));
  });
  afterEach(() => { unconfigure(); vi.unstubAllGlobals(); actAs('SuperAdmin'); });

  it('hides the "x of y" sub-line when the total is zero and keeps it above zero', async () => {
    view.prerequisites = { ...view.prerequisites, periods: 0, approved: 0, pendingCount: 0, days: 0, certifiedDays: 0, uncertifiedDayCount: 0 };
    const { unmount } = mount(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-prerequisites')).not.toHaveTextContent(/of 0 (approved|certified)/);
    unmount();
    view = monthCloseFixture();
    mount(); await screen.findByTestId('close-prerequisites');
    expect(screen.getByTestId('close-count-periods')).toHaveTextContent(/\d+ of \d+ approved/);
  });

  it('shows the deadline day and its working day; the midnight rule sits in the help, not a hover title', async () => {
    mount(); await screen.findByTestId('deadline-quantities');
    expect(screen.getByRole('region', { name: 'Deadlines' })).toHaveTextContent('26 Oct · working day 3');
    expect(screen.getByRole('region', { name: 'Deadlines' })).not.toHaveTextContent(/until/i);
    expect(document.querySelector('[title^="Until "]')).toBeNull();
  });

  it('renders the Materiality card only when the policy enables it', async () => {
    view.policy = { ...view.policy, materialityEnabled: false };
    const { unmount } = mount(); await screen.findByTestId('close-prerequisites');
    expect(screen.queryByRole('heading', { name: 'Materiality' })).toBeNull();
    expect(screen.queryByText(/not enabled by this policy/)).toBeNull();
    unmount();
    view.policy = { ...view.policy, materialityEnabled: true };
    mount();
    expect(await screen.findByRole('heading', { name: 'Materiality' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'About this card: Materiality' })).toBeVisible();
  });
});
