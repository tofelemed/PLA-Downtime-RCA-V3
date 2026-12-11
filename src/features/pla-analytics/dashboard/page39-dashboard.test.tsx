import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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
  where: '',
}));

vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: world.selection }) }));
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
vi.mock('../charts/oee-trend-chart', () => ({ OeeTrendChart: () => <div data-testid="oee-trend-mock" /> }));
vi.mock('../charts/oee-loss-chart', () => ({ OeeLossChart: () => <div data-testid="oee-loss" /> }));
vi.mock('../charts/plan-trend-bars', () => ({ PlanTrendBars: () => <div data-testid="plan-trend-mock" /> }));
vi.mock('../charts/downtime-trend-bars', () => ({ DowntimeTrendBars: () => <div data-testid="downtime-trend-mock" /> }));
vi.mock('../charts/downtime-pareto-bars', () => ({ DowntimeParetoBars: () => <div data-testid="downtime-pareto-mock" /> }));
vi.mock('../charts/mtbf-trend-lines', () => ({ MtbfTrendLines: () => <div data-testid="mtbf-mock" /> }));

const { AnalyticsDashboard } = await import('./analytics-dashboard');

const PLANT = { id: 'tenant-a', name: 'HDPE plant' };
const LOSS_GROUPS = [
  { key: F.REASON, label: 'MECH-GEARBOX · Gearbox failure', unit: 't', amount: '68', eventLines: 3 },
  { key: null, label: null, unit: 't', amount: '14', eventLines: 0 },
];

function Probe() {
  const location = useLocation();
  world.where = `${location.pathname}${location.search}`;
  return null;
}

function renderAt(entry = '/dashboard') {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[entry]}>
        <Probe />
        <Routes>
          <Route path="/dashboard" element={<AnalyticsDashboard />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByRole('region', { name });
const quality = (missingCount: number) => ({ missingCount });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(F.NOW));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin', 'admin');
  Object.assign(world, { selection: { tenant: PLANT }, declared: false, oeeCalls: [] });
  world.oee = { operational: ok(F.envelope(F.OEE_OPERATIONAL)), reconciled: ok(F.envelope(F.OEE_RECONCILED)) };
  world.trend = ok(F.envelope(F.trend([F.trendTotal()])));
  world.lossTree = ok(F.envelope({ groups: LOSS_GROUPS, totals: [], truncated: 0, calculationRunIds: [] }));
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

describe('page 39 Dashboard: header, band and order (rulings 1–4)', () => {
  it('header: eyebrow "Overview" above h1 "Dashboard"; no radio group', () => {
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Overview')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup')).toBeNull();
  });

  it('band: the scope in words and the time period; choosing 7 days writes ?window=7d', () => {
    renderAt();
    const band = screen.getByRole('group', { name: 'Dashboard scope' });
    expect(within(band).getByText('HDPE plant · whole plant')).toBeInTheDocument();
    const select = within(band).getByRole('combobox', { name: 'Time period' });
    expect(select).toHaveDisplayValue('30 days');
    fireEvent.change(select, { target: { value: '7d' } });
    expect(world.where).toBe('/dashboard?window=7d');
  });

  it('band: a unit in the header reads its name', () => {
    world.selection = { tenant: PLANT, unit: { id: F.UNIT, code: 'EX1', name: 'HDPE Extruder 1' } };
    renderAt();
    expect(within(screen.getByRole('group', { name: 'Dashboard scope' })).getByText('HDPE Extruder 1')).toBeInTheDocument();
  });

  it('band note: one asset note and no other "reported per unit"; the organization note', () => {
    world.selection = { tenant: PLANT, unit: { id: F.UNIT, code: 'EX1', name: 'HDPE Extruder 1' }, asset: { id: F.ASSET, code: 'D1', name: 'Main drive and gearbox', unitId: F.UNIT } };
    const { unmount } = renderAt();
    expect(screen.getByText("OEE, production and downtime are reported per unit: they show HDPE Extruder 1, the selected asset's unit.")).toBeInTheDocument();
    expect(screen.getAllByText(/reported per unit/)).toHaveLength(1);
    unmount();
    world.selection = { organization: { id: 'o1', code: 'O', name: 'Org' } };
    renderAt();
    expect(screen.getByTestId('dashboard-org-note')).toHaveTextContent('Organization-wide figures are not available yet: showing your plant.');
  });

  it('card order: Production vs plan, OEE, Downtime, Asset reliability, Reconciliation, Latest loss events', () => {
    renderAt();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);
    expect(headings).toEqual(['Production vs plan', 'OEE', 'Downtime', 'Asset reliability', 'Reconciliation', 'Latest loss events']);
  });
});

describe('page 39 Dashboard: help, words and tones (rulings 6, 12–14, 18, 21)', () => {
  it('one help per card under the eyebrow "Dashboard"; no tile ⓘ; no "server"', async () => {
    renderAt();
    const buttons = screen.getAllByRole('button', { name: /^About this card: / });
    expect(buttons).toHaveLength(6);
    expect(screen.queryByRole('button', { name: 'About Operational OEE' })).toBeNull();
    for (const button of buttons) {
      fireEvent.click(button);
      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('Dashboard')).toBeInTheDocument();
      expect(dialog.textContent).not.toMatch(/server/i);
      fireEvent.click(within(dialog).getAllByRole('button', { name: 'Close' })[0]);
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  });

  it('plan words (Ask 1): five titles, the notes, and the above-target danger badge', () => {
    world.trend = ok(F.envelope(F.trend([F.trendTotal({ unexplainedAboveTarget: true })])));
    renderAt();
    const plan = card('Production vs plan');
    for (const title of ['Plan', 'Actual', 'Below plan', 'Explained by causes', 'Not explained by a cause']) expect(within(plan).getByText(title)).toBeInTheDocument();
    expect(screen.queryByText(/Shortfall|Unexplained/)).toBeNull();
    expect(within(plan).getByText('0 % of plan')).toBeInTheDocument();
    expect(within(plan).getByText('0 % of below plan')).toBeInTheDocument();
    expect(within(plan).getByTestId('plan-above-target')).toHaveAttribute('data-tone', 'danger');
  });

  it('where production was lost sits in Production vs plan, not in OEE', () => {
    renderAt();
    expect(within(card('Production vs plan')).getByTestId('oee-loss')).toBeInTheDocument();
    expect(within(card('OEE')).queryByTestId('oee-loss')).toBeNull();
  });

  it('tones: no highlighted tile; MTBF falling is a warning badge; MTTR in full', () => {
    const { container } = renderAt();
    expect(container.querySelector('[class*="shadow-[inset_3px"]')).toBeNull();
    expect(screen.getByTestId('mtbf-falling-chip')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByTestId('mtbf-falling-chip')).toHaveTextContent('MTBF falling 3 months in a row');
    expect(screen.getByRole('heading', { name: 'MTBF and mean active repair time (MTTR)' })).toBeInTheDocument();
  });

  it('words: "Not coded" for the reason group without a reason, in Top loss reasons and under the causes', () => {
    renderAt();
    expect(within(screen.getByTestId('plan-top-reasons')).getByText('Not coded')).toBeInTheDocument();
    const drills = screen.getByTestId('downtime-pareto-drills');
    expect(within(drills).getByRole('link', { name: 'Not coded' }).getAttribute('href')).toContain('coding=uncoded');
    expect(screen.queryByText('Not categorised')).toBeNull();
  });
});

describe('page 39 Dashboard: drills and links (rulings 7–9, Ask 4)', () => {
  const drillOf = (testId: string) => within(screen.getByTestId(testId)).getAllByRole('link').at(-1) as HTMLAnchorElement;

  it('every tile drills with "Approved only" to its rows', () => {
    renderAt();
    const plan = drillOf('dashboard-plan-plan-tile').getAttribute('href') ?? '';
    expect(plan.startsWith('/pla-analytics/statement')).toBe(true);
    expect(plan).toContain('approved=1');
    expect(plan.endsWith('#per-day')).toBe(true);
    expect(drillOf('dashboard-plan-explained-tile').getAttribute('href')).toMatch(/^\/pla-analytics\/losses/);
    expect(drillOf('dashboard-plan-unexplained-tile').getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?.*periods=unaccounted/);
    expect(drillOf('dashboard-downtime-downtime_total-tile').getAttribute('href')).toMatch(/^\/downtime\/stops/);
    expect(drillOf('dashboard-downtime-downtime_planned-tile').getAttribute('href')).toMatch(/^\/downtime\/stops\?.*class=planned/);
    expect(drillOf('dashboard-rca-open-tile').getAttribute('href')).toBe('/rca?open=true');
    expect(drillOf('dashboard-workflow-draft-tile').getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?.*periods=draft/);
    expect(drillOf('dashboard-overdue-tile').getAttribute('href')).toMatch(/#overdue$/);
    expect(drillOf('dashboard-oee-operational-tile').getAttribute('href')).toMatch(/^\/pla-analytics\/oee\?.*approved=1/);
    for (const id of ['dashboard-plan-plan-tile', 'dashboard-rca-open-tile', 'dashboard-overdue-tile']) expect(drillOf(id).querySelector('[data-exit-glyph]')).not.toBeNull();
  });

  it('effectiveness pending (Ask 4) opens the actions waiting for their result', () => {
    renderAt();
    expect(drillOf('dashboard-rca-effectivenessPending-tile').getAttribute('href')).toBe('/rca?tab=actions&mine=false&effectiveness=pending');
  });

  it('card links are named by their page with the exit glyph; operators lose the analysis links', () => {
    const { unmount } = renderAt();
    for (const name of ['Reconciliation & data quality', 'Event Hub', 'RCA analysis', 'Repeat causes', 'OEE and downtime report', 'Cause portfolio']) {
      expect(screen.getByRole('link', { name }).querySelector('[data-exit-glyph]')).not.toBeNull();
    }
    expect(screen.queryAllByRole('link').filter((link) => /→\s*$/.test(link.textContent ?? ''))).toEqual([]);
    unmount();
    actAs('operator');
    renderAt();
    expect(screen.queryByRole('link', { name: 'OEE and downtime report' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cause portfolio' })).toBeNull();
    expect(screen.getByRole('link', { name: 'RCA analysis' })).toBeInTheDocument();
  });
});

describe('page 39 Dashboard: declared plant, incomplete and absent figures (rulings 10, 11, 22; Asks 2, 3)', () => {
  it('declared OEE (owner 2026-12-08, superseding Ask 2): the OEE tiles show and OEE is asked; Scheduled availability stays', () => {
    world.declared = true;
    renderAt();
    const oee = card('OEE');
    expect(within(oee).queryByText('Not available: this plant declares its losses, so capacity figures are not computed')).toBeNull();
    expect(within(oee).getByTestId('dashboard-oee-operational-tile')).toBeInTheDocument();
    expect(world.oeeCalls.some((query) => query !== null)).toBe(true);
    expect(screen.getByTestId('dashboard-downtime-scheduled_availability-tile')).toBeInTheDocument();
  });

  it('incomplete note: one per period card naming 180; no "Provisional"', () => {
    world.oee = { operational: ok(F.envelope(F.OEE_OPERATIONAL, quality(180))), reconciled: ok(F.envelope(F.OEE_RECONCILED, quality(180))) };
    world.trend = ok(F.envelope(F.trend([F.trendTotal()]), quality(180)));
    world.bundle = ok(F.envelope(F.downtimeBundle(), quality(180)));
    world.reliability = ok(F.envelope(F.RELIABILITY, quality(180)));
    renderAt();
    const notes = screen.getAllByTestId('snapshot-incomplete');
    expect(notes).toHaveLength(4);
    notes.forEach((note) => expect(note).toHaveTextContent(/Totals are incomplete:.*180/));
    expect(screen.queryByText(/Provisional/)).toBeNull();
  });

  it('approved empty: "No approved period in this window yet." instead of "No downtime in this window."', () => {
    world.bundle = ok(F.envelope(F.downtimeBundle(false), quality(180)));
    renderAt();
    const downtime = card('Downtime');
    expect(within(downtime).getByText('No approved period in this window yet.')).toBeInTheDocument();
    expect(screen.queryByText('No downtime in this window.')).toBeNull();
  });

  it('absence: "—" with the shared reason said once under the row', () => {
    world.oee = { operational: ok(F.envelope(F.OEE_EMPTY)), reconciled: ok(F.envelope({ ...F.OEE_RECONCILED, total: [F.kpi('reconciled_oee', null, 'no_calculated_periods')] })) };
    renderAt();
    const oee = card('OEE');
    expect(within(screen.getByTestId('dashboard-oee-operational-tile')).getByTestId('oee-tile-value')).toHaveTextContent('—');
    expect(within(oee).getAllByText('No calculated periods')).toHaveLength(1);
    expect(within(oee).queryByTestId('kpi-caption')).toBeNull();
  });

  it('demo plant (UI review 39.3): "No approved period" is not said again under the tiles the incomplete note explains', () => {
    const unapproved = (rows: Array<{ metric: string }>) => rows.map((row) => ({ ...row, value: null, reason: 'no_approved_periods' }));
    world.oee = {
      operational: ok(F.envelope({ ...F.OEE_OPERATIONAL, total: unapproved(F.OEE_OPERATIONAL.total) }, quality(180))),
      reconciled: ok(F.envelope({ ...F.OEE_RECONCILED, total: unapproved(F.OEE_RECONCILED.total) }, quality(180))),
    };
    world.bundle = ok(F.envelope({ ...F.downtimeBundle(false), summary: unapproved(F.DOWNTIME_SUMMARY) }, quality(180)));
    renderAt();
    for (const name of ['OEE', 'Downtime']) {
      const region = card(name);
      expect(within(region).getByTestId('snapshot-incomplete')).toHaveTextContent(/180 periods not approved yet/);
      expect(within(region).queryByTestId('kpi-shared-reason')).toBeNull();
      expect(within(region).queryByTestId('kpi-caption')).toBeNull();
      expect(within(region).queryByText(/No calculated periods/)).toBeNull();
    }
  });

  it('a 1-period uncovered line in the singular (UI review 39.1)', () => {
    world.status = ok(F.envelope(F.status({ uncoveredPeriods: 1 })));
    renderAt();
    expect(screen.getByTestId('dashboard-uncovered')).toHaveTextContent('1 period without an approved plan or declared target is not counted');
  });

  it('reconciliation coverage (Ask 3): the uncovered periods named once with Plans', () => {
    world.status = ok(F.envelope(F.status({ uncoveredPeriods: 12 })));
    const { unmount } = renderAt();
    const line = screen.getByTestId('dashboard-uncovered');
    expect(line).toHaveTextContent('12 periods without an approved plan or declared target are not counted');
    expect(within(line).getByRole('link', { name: 'Plans' })).toHaveAttribute('href', '/planning');
    unmount();
    world.status = ok(F.envelope(F.status({ uncoveredPeriods: 0 })));
    renderAt();
    expect(screen.queryByTestId('dashboard-uncovered')).toBeNull();
  });

  it('errors: a failed downtime bundle shows Retry in its card; the other cards render', () => {
    world.bundle = failed;
    renderAt();
    expect(within(card('Downtime')).getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(within(card('Production vs plan')).getByTestId('dashboard-plan-plan-tile')).toBeInTheDocument();
  });
});

describe('page 39 Dashboard: latest events and phones (rulings 15–17)', () => {
  it('latest events: the short plant form, no ISO date', () => {
    renderAt();
    const events = screen.getByTestId('dashboard-latest-events');
    expect(within(events).getByText('29 Oct 09:30')).toBeInTheDocument();
    expect(events.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('at 390: the band folds, events stack in one column, no width wider than the phone, every card clips sideways', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    const { container } = renderAt();
    expect(screen.getByRole('button', { name: /HDPE plant · whole plant · 30 days/ })).toBeInTheDocument();
    const events = screen.getByTestId('dashboard-latest-events');
    expect(within(events).getAllByRole('columnheader')).toHaveLength(1);
    const first = within(events).getAllByTestId('latest-event-stacked')[0];
    for (const fact of ['30 Oct 06:00', '24 h', 'HDPE Extruder 1', 'Production loss', 'MECH-GEARBOX · Gearbox failure']) expect(first).toHaveTextContent(fact);
    expect(tooWide(container)).toEqual([]);
    screen.getAllByRole('region').filter((region) => region.matches('section')).forEach((region) => expect(region.className).toContain('overflow-x-clip'));
  });
});
