import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { GlobalWindowProvider } from '@/features/ux-kit/global-window';
import { actAs } from '@/test/acting-user';
import { viewportMatcher, tooWide } from '@/features/rca/pages/page18-test-render';
import * as F from './page39-fixtures';

type Result = { data: unknown; isLoading: boolean; isError: boolean; error: unknown; refetch: () => void };
const ok = (data: unknown): Result => ({ data, isLoading: false, isError: false, error: null, refetch: () => undefined });
const idle: Result = { data: undefined, isLoading: false, isError: false, error: null, refetch: () => undefined };
const failed: Result = { data: undefined, isLoading: false, isError: true, error: new Error('boom'), refetch: () => undefined };

const world = vi.hoisted(() => ({
  selection: null as unknown,
  declared: false,
  oeeCalls: [] as Array<{ groupBy: string; policy: string } | null>,
  oee: {} as Record<string, Result>,
  trend: undefined as unknown as Result,
  lossTree: undefined as unknown as Result,
  status: undefined as unknown as Result,
  bundle: undefined as unknown as Result,
  rca: undefined as unknown as Result,
  reliability: undefined as unknown as Result,
  events: undefined as unknown as Result,
}));

vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: world.selection }), useOptionalPlantSelection: () => null }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitName: () => 'HDPE Extruder 1', reasonName: () => 'MECH-GEARBOX · Gearbox failure' }),
}));
vi.mock('@/api/v2/queries/loss-accounting', () => ({
  useLossAccountingInForce: () => ({
    data: {
      policy: { lossBasis: world.declared ? 'declared' : 'computed', targetSource: 'declared' },
      unit: { lossBasis: world.declared ? 'declared' : 'computed', grain: 'day' },
      anyDeclared: world.declared,
    },
    isLoading: false,
  }),
}));
vi.mock('@/api/v2/queries/reports', async (original) => ({
  ...(await original<object>()),
  useOeeReport: (query: { groupBy: string; policy: string } | null) => {
    world.oeeCalls.push(query);
    return query ? (world.oee[query.policy] ?? idle) : idle;
  },
}));
vi.mock('@/api/v2/queries/pla-analytics', async (original) => ({
  ...(await original<object>()),
  useReconciliationTrend: () => world.trend,
  useLossTree: () => world.lossTree,
  useReconciliationStatus: () => world.status,
}));
vi.mock('@/features/downtime-analysis/hooks/use-downtime-bundle', () => ({ useDowntimeBundle: () => world.bundle }));
vi.mock('@/api/v2/queries/rca-cases', async (original) => ({ ...(await original<object>()), useRcaSummary: () => world.rca }));
vi.mock('@/api/v2/queries/ops-reports', async (original) => ({ ...(await original<object>()), useReliabilityTrend: () => world.reliability }));
vi.mock('@/api/v2/queries/production-events', async (original) => ({ ...(await original<object>()), useProductionEvents: () => world.events }));
vi.mock('../charts/plan-trend-bars', () => ({ PlanTrendBars: () => <div data-testid="plan-trend-mock" /> }));

const { AnalyticsDashboard } = await import('./analytics-dashboard');

const PLANT = { id: 'tenant-a', name: 'HDPE plant' };
const CARD_IDS = ['actual', 'shortfall', 'unexplained', 'oee', 'availability', 'unplanned', 'stops', 'overdueInvestigations', 'overdueActions', 'overduePeriods'];

function renderAt(entry = '/dashboard') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <GlobalWindowProvider>
          <Routes>
            <Route path="/dashboard" element={<AnalyticsDashboard />} />
          </Routes>
        </GlobalWindowProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const cardOf = (id: string) => screen.getByTestId(`overview-card-${id}`);
const valueOf = (id: string) => within(cardOf(id)).getByTestId('kpi-card-value');
const hoverOf = (id: string) => within(cardOf(id)).getByRole('tooltip');
const quality = (missingCount: number) => ({ missingCount });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(F.NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.localStorage.clear();
  actAs('SuperAdmin', 'admin');
  Object.assign(world, { selection: { tenant: PLANT }, declared: false, oeeCalls: [] });
  world.oee = { operational: ok(F.envelope(F.OEE_OPERATIONAL)), reconciled: ok(F.envelope(F.OEE_RECONCILED)) };
  world.trend = ok(F.envelope(F.trend([F.trendTotal()])));
  world.lossTree = ok(F.envelope({ groups: [], totals: [], truncated: 0, calculationRunIds: [] }));
  world.status = ok(F.envelope(F.status()));
  world.bundle = ok(F.envelope(F.downtimeBundle()));
  world.rca = ok(F.RCA_SUMMARY);
  world.reliability = ok(F.envelope(F.RELIABILITY));
  world.events = ok({ pages: [{ items: F.EVENTS }] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Overview dashboard (owner P01, 12 Dec 2026): layout', () => {
  it('no visible title (D5): the h1 is for screen readers; no eyebrow, no scope band, no period control on the page', () => {
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toHaveClass('sr-only');
    expect(screen.queryByText('Overview')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Dashboard scope' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Time period' })).toBeNull();
  });

  it('slim overview (D1): ten cards, then Plan vs production, then Latest loss events; the module sections are gone', () => {
    renderAt();
    const cards = within(screen.getByTestId('overview-kpis')).getAllByRole('link');
    expect(cards.map((link) => link.getAttribute('data-testid'))).toEqual(CARD_IDS.map((id) => `overview-card-${id}`));
    const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);
    expect(headings).toEqual(['Plan vs production', 'Latest loss events']);
    for (const gone of [/Show controllable view/, /Show what is behind a bar/, /^Per day/, /View values/]) expect(screen.queryByText(gone)).toBeNull();
  });

  it('the asset note and the organization note stay one line', () => {
    world.selection = { tenant: PLANT, unit: { id: F.UNIT, code: 'EX1', name: 'HDPE Extruder 1' }, asset: { id: F.ASSET, code: 'D1', name: 'Main drive and gearbox', unitId: F.UNIT } };
    const { unmount } = renderAt();
    expect(screen.getAllByText(/reported per unit/)).toHaveLength(1);
    unmount();
    world.selection = { organization: { id: 'o1', code: 'O', name: 'Org' } };
    renderAt();
    expect(screen.getByTestId('dashboard-org-note')).toHaveTextContent('Organization-wide figures are not available yet: showing your plant.');
  });
});

describe('Overview dashboard: KPI cards (owner 12 Dec: label, icon and value only)', () => {
  it('each card shows its label and value; everything else is the hover line', () => {
    renderAt();
    expect(within(cardOf('actual')).getByText('Actual production')).toBeInTheDocument();
    expect(valueOf('actual')).toHaveTextContent(/1,?037/);
    expect(hoverOf('actual')).toHaveTextContent(/Output recorded over the approved periods · plan 1,?152/);
    expect(valueOf('oee')).toHaveTextContent('92.4');
    expect(hoverOf('oee')).toHaveTextContent(/Availability × Performance × Quality · A 93\.8.* · P .* · Q /);
    for (const id of CARD_IDS) expect(cardOf(id)).toHaveAttribute('aria-describedby', hoverOf(id).id);
  });

  it('every card opens the rows behind it, approved only', () => {
    renderAt();
    const href = (id: string) => cardOf(id).getAttribute('href') ?? '';
    expect(href('actual')).toMatch(/^\/pla-analytics\/statement\/days\?.*approved=1/);
    expect(href('shortfall')).toMatch(/^\/pla-analytics\/statement\/days\?.*approved=1/);
    expect(href('unexplained')).toMatch(/^\/pla-analytics\/reconciliation\?.*periods=unaccounted/);
    expect(href('oee')).toMatch(/^\/pla-analytics\/oee\?.*approved=1/);
    expect(href('unplanned')).toMatch(/^\/downtime\/stops/);
    expect(href('overduePeriods')).toMatch(/^\/pla-analytics\/reconciliation.*#overdue$/);
    expect(href('overdueActions')).toMatch(/^\/rca\?/);
  });

  it('an unexplained loss above target marks its card and says so first on hover', () => {
    world.trend = ok(F.envelope(F.trend([F.trendTotal({ unexplainedAboveTarget: true })])));
    renderAt();
    expect(within(cardOf('unexplained')).getByTestId('kpi-card-alert')).toBeInTheDocument();
    expect(hoverOf('unexplained')).toHaveTextContent(/^Above target · Part of below plan with no cause given yet/);
    expect(within(cardOf('actual')).queryByTestId('kpi-card-alert')).toBeNull();
  });

  it('periods without a plan are said in the Overdue periods hover line, in the singular for one', () => {
    world.status = ok(F.envelope(F.status({ uncoveredPeriods: 1 })));
    renderAt();
    expect(hoverOf('overduePeriods')).toHaveTextContent('1 period without an approved plan or declared target not counted');
    expect(screen.queryByTestId('dashboard-uncovered')).toBeNull();
  });

  it('a failed source shows "—" on its own cards, says why on hover, and leaves the other cards', () => {
    world.bundle = failed;
    renderAt();
    for (const id of ['availability', 'unplanned', 'stops']) {
      expect(valueOf(id)).toHaveTextContent('—');
      expect(hoverOf(id)).toHaveTextContent(/could not load this figure/);
    }
    expect(valueOf('actual')).not.toHaveTextContent('—');
  });

  it('declared plant (owner 2026-12-08): OEE is still asked and shown', () => {
    world.declared = true;
    renderAt();
    expect(world.oeeCalls.some((query) => query !== null)).toBe(true);
    expect(valueOf('oee')).toHaveTextContent('92.4');
  });
});

describe('Overview dashboard: Plan vs production (D4 popover, "!" glyph)', () => {
  it('the "?" opens the formula only, with no documentation and no "server"', () => {
    renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Plan vs production' }));
    const popover = screen.getByRole('dialog', { name: 'Plan vs production' });
    expect(within(popover).getByText('Explained by causes + Not explained by a cause = Below plan')).toBeInTheDocument();
    expect(popover.textContent).not.toMatch(/server/i);
    expect(within(popover).queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('incomplete totals are one "!" next to the title, never a row of text', () => {
    world.trend = ok(F.envelope(F.trend([F.trendTotal()]), quality(180)));
    renderAt();
    expect(screen.getByTestId('plan-incomplete')).toHaveAccessibleName(/^Totals are incomplete:.*180/);
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
    expect(screen.queryByText(/^Totals are incomplete/)).toBeNull();
  });

  it('operators see the same ten cards and the plan analysis link (operations view, as before)', () => {
    actAs('operator');
    renderAt();
    expect(screen.getAllByTestId(/^overview-card-/)).toHaveLength(10);
    expect(screen.getByRole('link', { name: 'Production loss analysis' })).toBeInTheDocument();
  });
});

describe('Overview dashboard: latest events and phones', () => {
  it('latest events: the short plant form, no ISO date', () => {
    renderAt();
    const events = screen.getByTestId('dashboard-latest-events');
    expect(within(events).getByText('29 Oct 09:30')).toBeInTheDocument();
    expect(events.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('at 390: events stack in one column and nothing is wider than the phone', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    const { container } = renderAt();
    const events = screen.getByTestId('dashboard-latest-events');
    expect(within(events).getAllByRole('columnheader')).toHaveLength(1);
    expect(tooWide(container)).toEqual([]);
  });
});
