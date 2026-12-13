import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';

vi.mock('./use-declared-capacity', () => ({ useDeclaredCapacity: () => ({ declared: false, loading: false }) }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewAnalysis: true, canViewMoney: true }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitName: (id: string) => id }) }));

const kpi = (metric: string, value: string | null): KpiAggregateView => ({ metric, numerator: null, denominator: null, value, unit: 'ratio', quality: 'ok', reason: value === null ? 'no_approved_plan' : null, rows: 1, missing: 0 });
const day = (key: string, value: string | null, noApprovedPlan = false) => ({ key, label: null, metrics: ['availability', 'performance', 'quality', 'oee'].map((m) => kpi(m, value)), noApprovedPlan });
const snapshot = (data: unknown, missingCount: number) => ({
  data,
  isProvisional: false,
  coverage: { from: '', to: '', ratio: missingCount > 0 ? 0.5 : 1 },
  dataQuality: { missingCount, warnings: [] },
  asOf: '2026-11-13T09:30:00.000Z',
});
const world = vi.hoisted(() => ({ missing: 20, noPlan: true }));
vi.mock('@/api/v2/queries/reports', () => ({
  useOeeReport: () => ({
    data: snapshot({ label: 'Operational OEE (ISO 22400)', groups: [day('2026-10-17', '0.92'), day('2026-10-18', null, world.noPlan)], total: day('total', '0.9').metrics, calculationRunIds: ['r1'] }, world.missing),
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
  useDowntimeReport: () => ({
    data: snapshot({ groups: [{ key: 'r1', label: 'MECH-GEARBOX Gearbox failure', value: '16440', share: '0.234', cumulativeShare: null, periods: 3 }, { key: null, label: null, value: '7320', share: '0.104', cumulativeShare: null, periods: 2 }], calculationRunIds: [] }, 0),
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  }),
}));

const { ReportChrome } = await import('../components/report-chrome');
const { DowntimeReasonCard, OeeByDay } = await import('./production-report');

const SCOPE = { unitIds: ['u1'], from: '2026-10-14T02:30:00.000Z', to: '2026-11-12T02:30:00.000Z', approvedOnly: true, windowLabel: 'Last 30 days', ledger: 'plan' } as Parameters<typeof OeeByDay>[0]['scope'];
const SNAPSHOT = { scopeLabel: 'u1 · Last 30 days', timezone: 'Asia/Tehran', timezoneIsFallback: false };

/** Where a row click led. */
function Where() {
  const location = useLocation();
  return <span data-testid="where">{`${location.pathname}${location.search}`}</span>;
}
const where = () => new URL(screen.getByTestId('where').textContent ?? '', 'http://x');

/** As on Reports: the report look with the cards’ own empty words and the snapshot context (rulings 6, 7). */
const onReports = (node: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AnalysisSnapshotContext.Provider value={SNAPSHOT}>
          <ReportChrome approvedOnly ownEmpty>
            {node}
            <Where />
          </ReportChrome>
        </AnalysisSnapshotContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => {
  world.missing = 20;
  world.noPlan = true;
  vi.unstubAllGlobals();
});

describe('page 40 Reports: OEE by day (rulings 9, 10, 16)', () => {
  it('a row no approved plan covers keeps its words, muted; incomplete totals are the card’s "!", one line, no link (owner P01)', () => {
    onReports(<OeeByDay scope={SCOPE} />);
    const card = screen.getByTestId('report-oee');
    const table = within(card).getByRole('table');
    expect(within(table).getByText('No approved plan or declared target covers this period')).toBeInTheDocument();
    const glyph = within(card).getByTestId('snapshot-incomplete');
    expect(glyph).toHaveAccessibleName(/^Totals are incomplete: .*20 periods not approved yet/);
    expect(within(card).queryByRole('link', { name: /Plans/ })).toBeNull();
    expect(card).not.toHaveTextContent('Totals are incomplete');
  });

  it('every period counted but a date without a plan: the "!" says so once', () => {
    world.missing = 0;
    onReports(<OeeByDay scope={SCOPE} />);
    expect(screen.getByTestId('snapshot-incomplete')).toHaveAccessibleName(/no approved plan or declared target covers some of these periods/);
  });

  it('with every period covered and no row without a plan, no "!" and no link', () => {
    world.missing = 0;
    world.noPlan = false;
    onReports(<OeeByDay scope={SCOPE} />);
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
    expect(screen.queryByRole('link', { name: /Plans/ })).toBeNull();
  });

  it('dates read the short plant form', () => {
    onReports(<OeeByDay scope={SCOPE} />);
    const table = within(screen.getByTestId('report-oee')).getByRole('table');
    expect(within(table).getByText('17 Oct')).toBeInTheDocument();
    expect(table.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it('below 640 px each date is one stacked row: the date, then OEE, Availability, Performance and Quality by name', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    onReports(<OeeByDay scope={SCOPE} />);
    const table = within(screen.getByTestId('report-oee')).getByRole('table');
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    const first = within(table).getAllByTestId('report-stacked')[0];
    expect(first).toHaveTextContent('17 Oct');
    for (const name of ['OEE', 'Availability', 'Performance', 'Quality']) expect(first).toHaveTextContent(name);
  });
});

describe('page 40 Reports: Downtime by reason (rulings 8, 15, 16)', () => {
  it('a reason row opens its stops with the band’s dates, units and revision; "Not coded" opens the stops to code; no link in a cell', () => {
    onReports(<DowntimeReasonCard scope={SCOPE} />);
    expect(screen.queryByRole('link', { name: 'MECH-GEARBOX Gearbox failure' })).toBeNull();
    fireEvent.click(screen.getByText('MECH-GEARBOX Gearbox failure'));
    expect(where().pathname).toBe('/events');
    expect(where().searchParams.get('reasons')).toBe('r1');
    expect(where().searchParams.get('units')).toBe('u1');
    expect(where().searchParams.get('approved')).toBe('1');
    fireEvent.click(screen.getByText('Not coded'));
    expect(where().searchParams.get('coding')).toBe('uncoded');
    expect(where().searchParams.get('approved')).toBe('1');
  });

  it('a list of reasons needs no "?" and no ⓘ (owner P01 D4)', () => {
    onReports(<DowntimeReasonCard scope={SCOPE} />);
    expect(screen.queryAllByRole('button', { name: /^About/ })).toHaveLength(0);
  });

  it('below 640 px each reason stacks with its name and every figure', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    onReports(<DowntimeReasonCard scope={SCOPE} />);
    const rows = screen.getAllByTestId('report-stacked');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('MECH-GEARBOX Gearbox failure');
    expect(rows[0]).toHaveTextContent(/Downtime\s*4 h 34 min/);
    expect(rows[0]).toHaveTextContent(/Share\s*23\.4/);
    expect(rows[0]).toHaveTextContent(/Periods\s*3/);
  });
});
