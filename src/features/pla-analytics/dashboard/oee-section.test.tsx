import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { SeriesChartProps } from '../charts/series-chart';

const state = vi.hoisted(() => ({ canViewAnalysis: true, declared: false, oeeQueries: [] as unknown[], trendGroups: [] as unknown[], lossGroups: [] as unknown[], chartProps: [] as unknown[], failOee: false, trendMissing: 0, refetch: vi.fn() }));

vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewAnalysis: state.canViewAnalysis }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', unitName: (id: string) => (id === 'u1' ? 'Extruder1' : id) }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: state.declared, anyDeclared: state.declared, isLoading: false }) }));
vi.mock('../charts/series-chart', () => ({
  SeriesChart: (props: SeriesChartProps) => {
    state.chartProps.push(props);
    return <div data-testid="series-chart-mock" />;
  },
}));

const kpi = (metric: string, value: string | null, reason: string | null = null) => ({ metric, value, reason, numerator: null, denominator: null });
const ENVELOPE = { isProvisional: false, coverage: { ratio: 1 }, dataQuality: { missingCount: 0, provisionalCount: 0 } };
const result = (data: unknown, missingCount = 0) => ({ data: { data, ...ENVELOPE, dataQuality: { missingCount, provisionalCount: 0 } }, isLoading: false, isError: false, error: null, refetch: () => undefined });
vi.mock('@/api/v2/queries/reports', async (original) => ({
  ...(await original<typeof import('@/api/v2/queries/reports')>()),
  useOeeReport: (query: { groupBy: string; policy: string } | null) => {
    state.oeeQueries.push(query);
    if (query === null) return { data: undefined, isLoading: false, isError: false, error: null, refetch: state.refetch };
    if (state.failOee && query.groupBy === 'unit' && query.policy === 'operational') return { data: undefined, isLoading: false, isError: true, error: new Error('boom'), refetch: state.refetch };
    if (query.groupBy !== 'unit') return result({ label: 'Operational OEE (ISO 22400)', groups: state.trendGroups, total: [] }, state.trendMissing);
    if (query.policy === 'reconciled') return result({ label: 'Reconciled PLA OEE', groups: [], total: [kpi('reconciled_oee', null, 'no_scheduled_time')] });
    const readings = state.declared ? { declaredUnitIds: ['u1'], readingsLabel: 'from declared production' } : { declaredUnitIds: [], readingsLabel: null };
    return result({ label: 'Operational OEE (ISO 22400)', groups: [], total: [kpi('oee', '0.924'), kpi('availability', '0.938'), kpi('performance', '0.99'), kpi('quality', '0.99')], ...readings });
  },
}));
vi.mock('@/api/v2/queries/pla-analytics', async (original) => ({
  ...(await original<typeof import('@/api/v2/queries/pla-analytics')>()),
  useLossTree: () => result({ groups: state.lossGroups }),
}));

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const { parseScope } = await import('../model/analytics-scope');
const { TooltipProvider } = await import('@/components/ui/tooltip');
const { OeeSection } = await import('./oee-section');
const { OeeLossChart } = await import('../charts/oee-loss-chart');
const { OEE_AVAILABILITY_CAPTION } = await import('./availability-captions');

const SCOPE = { ...parseScope(new URLSearchParams('from=2026-10-12T00:00:00.000Z&to=2026-10-19T00:00:00.000Z'), 0), trendBy: 'day' as const };
const group = (key: string, oee: string | null) => ({ key, label: key, metrics: [kpi('oee', oee), kpi('availability', '0.9')] });
const loss = (key: string | null, unit: string | null, amount: string) => ({ key, label: key, unit, amount });

function renderSection(content = <OeeSection scope={SCOPE} node={{}} />) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TooltipProvider>
          {content}
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('OeeSection', () => {
  it('shows the five tiles with plain titles and no ISO text outside the help', () => {
    renderSection();
    const titles = ['Operational OEE', 'Availability', 'Performance', 'Quality', 'Reconciled PLA OEE'];
    const tiles = ['operational', 'availability', 'performance', 'quality', 'reconciled'].map((id) => screen.getByTestId(`dashboard-oee-${id}-tile`));
    tiles.forEach((tile, index) => expect(within(tile).getByText(titles[index])).toBeInTheDocument());
    expect(within(tiles[0]).getByTestId('oee-tile-value')).toHaveTextContent('92.4');
    expect(screen.queryByText(/ISO 22400/)).not.toBeInTheDocument();
    expect(screen.queryByText(OEE_AVAILABILITY_CAPTION)).not.toBeInTheDocument();
  });

  it('puts the ISO 22400 text and the availability caption in the card help, not on tiles (page 39 W5)', async () => {
    renderSection();
    expect(screen.queryByRole('button', { name: 'About Operational OEE' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: OEE' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Operational OEE \(ISO 22400\): good output/)).toBeInTheDocument();
    expect(within(dialog).getByText(OEE_AVAILABILITY_CAPTION)).toBeInTheDocument();
  });

  it('shows "—" and the server reason as the tile caption when a value is missing (page 39 ruling 11)', () => {
    renderSection();
    const tile = screen.getByTestId('dashboard-oee-reconciled-tile');
    expect(within(tile).getByTestId('oee-tile-value')).toHaveTextContent('—');
    expect(within(tile).getByTestId('kpi-caption')).toHaveTextContent('No scheduled time');
  });

  it('declared plant (owner 2026-12-08 and 2026-12-12): OEE asked and shown, labelled from declared production', () => {
    state.declared = true;
    state.oeeQueries = [];
    renderSection();
    expect(screen.queryByText('Not available: this plant declares its losses, so capacity figures are not computed')).toBeNull();
    expect(screen.getByTestId('dashboard-oee-operational-tile')).toBeInTheDocument();
    expect(screen.getByTestId('oee-readings-label')).toHaveTextContent('OEE from declared production for Extruder1 (declares its losses; the losses stay declared).');
    expect(state.oeeQueries.some((query) => query !== null)).toBe(true);
    state.declared = false;
  });

  it('a computed plant carries no readings label', () => {
    renderSection();
    expect(screen.queryByTestId('oee-readings-label')).toBeNull();
  });

  it('offers the report link only with canViewAnalysis', () => {
    state.canViewAnalysis = true;
    const { unmount } = renderSection();
    expect(screen.getByRole('link', { name: /OEE and downtime report/ })).toBeInTheDocument();
    unmount();
    state.canViewAnalysis = false;
    renderSection();
    expect(screen.queryByRole('link', { name: /OEE and downtime report/ })).not.toBeInTheDocument();
    state.canViewAnalysis = true;
  });

});

describe('OeeSection charts', () => {
  it('passes one row per server group, in order, with OEE only and no target line', async () => {
    state.trendGroups = [group('2026-10-14', '0.8'), group('2026-10-12', null), group('2026-10-13', '0.9')];
    state.chartProps = [];
    renderSection();
    await screen.findByTestId('series-chart-mock');
    const props = state.chartProps.at(-1) as SeriesChartProps;
    expect(props.rows.map((row) => row.values.oee)).toEqual(['0.8', null, '0.9']);
    expect(props.series.map((s) => s.key)).toEqual(['oee']);
    expect(props.kind).toBe('line');
  });

  it('toggles a component line on through an accessible button', async () => {
    state.trendGroups = [group('2026-10-12', '0.8')];
    renderSection();
    await screen.findByTestId('series-chart-mock');
    const button = within(screen.getByRole('group', { name: 'Lines on the chart' })).getByRole('button', { name: 'Availability' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect((state.chartProps.at(-1) as SeriesChartProps).series.map((s) => s.key)).toEqual(['oee', 'availability']);
  });

  it('shows the empty state when the server returns no groups', async () => {
    state.trendGroups = [];
    renderSection();
    expect(await screen.findByText('No OEE periods in this window.')).toBeInTheDocument();
    expect(screen.queryByTestId('series-chart-mock')).not.toBeInTheDocument();
  });

  it('a window with no approved period reads the approved empty text, not an empty plot (UI review 39.4)', async () => {
    state.trendGroups = [group('2026-10-12', null), group('2026-10-13', null)].map((g) => ({ ...g, metrics: g.metrics.map((m) => ({ ...m, value: null })) }));
    state.trendMissing = 180;
    state.chartProps = [];
    renderSection();
    expect(await screen.findByText('No approved period in this window yet.')).toBeInTheDocument();
    expect(screen.queryByTestId('series-chart-mock')).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Lines on the chart' })).toBeNull();
    state.trendMissing = 0;
  });

  it('draws the loss chart (now in Production vs plan) once per unit of measure and never adds across units', async () => {
    state.lossGroups = [loss('availability', 't', '10'), loss('quality', 't', '2'), loss('availability', 'm', '5')];
    renderSection(<OeeLossChart scope={SCOPE} />);
    const units = await screen.findAllByTestId('oee-loss-unit');
    expect(units.map((unit) => unit.getAttribute('data-uom'))).toEqual(['t', 'm']);
    expect(units[0]).toHaveTextContent('Availability 10.00, Quality 2.00');
    expect(units[1]).toHaveTextContent('Availability 5.00');
    expect(screen.getByRole('heading', { name: 'Where production was lost · t' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Where production was lost · m' })).toBeInTheDocument();
  });
});

describe('OeeSection failed request', () => {
  it('shows an error with Retry instead of a plain "—"', async () => {
    state.failOee = true;
    renderSection();
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByTestId('oee-tile-value')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(state.refetch).toHaveBeenCalled();
    state.failOee = false;
  });
});
