import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { ProductionEventView } from '@/api/v2/types/events';
import { actAs } from '@/test/acting-user';
import { defaultFilters } from './model/event-filters';
import { EventHubEnvContext, type EventHubEnv } from './use-event-hub-env';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./hooks/use-asset-options', () => ({ useAssetOptions: () => [] }));
vi.mock('@/api/v2/queries/units', () => ({ useShiftInstances: () => ({ data: undefined }) }));
const downtimeReport = { coverageRatio: 1 };
vi.mock('@/api/v2/queries/reports', () => ({
  useDowntimeReport: () => ({
    data: { isProvisional: true, coverage: { ratio: downtimeReport.coverageRatio }, dataQuality: { missingCount: 0 }, data: { total: 3600, calculationRunIds: ['r1'] } },
    isLoading: false,
    isError: false,
    isSuccess: true,
  }),
}));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: false, anyDeclared: false, isDay: false, isLoading: false }) }));

const { nameRepeats, sameName } = await import('./model/name-repeats');
const { UnitLabel } = await import('./components/unit-label');
const { eventColumns } = await import('./components/event-columns');
const { EventStateCell } = await import('./components/event-state-cell');
const { EventHubBand } = await import('./components/event-hub-band');
const { WindowFiguresCard } = await import('./components/window-figures-card');
const { CurrentStopsPanel } = await import('./components/current-stops-panel');
const { EventListCard } = await import('./components/event-list-card');

const ENV: EventHubEnv = {
  tenantId: 'tenant-a', timezone: 'UTC', timezoneIsFallback: false, units: [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null }],
  unitsLoading: false, reasonCodes: [], allReasonCodes: [], unitName: () => 'HDPE Extruder 1', reasonName: () => '—', unitCode: () => 'Extruder1',
};
const EVENT = {
  id: 'e1', unitId: 'u1', assetId: 'a1', startTime: '2026-10-24T06:00:00.000Z', endTime: '2026-10-24T06:10:00.000Z', isOpen: false,
  durationSeconds: 600, elapsedSeconds: 600, asOf: '2026-10-24T07:00:00.000Z', sourceKind: 'source', source: 'PI',
  classification: { physicalType: 'downtime', scheduleClass: 'unplanned' }, states: { physical: 'closed', coding: 'coded', rca: 'none' },
  accountingState: 'draft', reasonCodeId: null, rowVersion: 1,
} as unknown as ProductionEventView;

let client: QueryClient;
let items: ProductionEventView[] = [];
const wrap = (node: ReactNode) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <EventHubEnvContext.Provider value={ENV}>{node}</EventHubEnvContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  items = [];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items, nextCursor: null, asOf: EVENT.asOf, scope: { tenantId: 'tenant-a' } }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  actAs('Engineer');
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
});

describe('Event Hub cleanup (daily operations, 24 Oct 2026)', () => {
  it('page header has no description, scope line or timezone badge; the actions moved to the band and the Events card (page 29)', () => {
    const source = readFileSync(join(process.cwd(), 'src', 'features', 'event-hub', 'event-hub-page.tsx'), 'utf8');
    expect(source).not.toMatch(/Stops, losses and other production events|ScopeHeader|All units in your scope|description=/);
    expect(source).toMatch(/PageHeader eyebrow="Daily operations" title="Event Hub" \/>/);
    expect(source).toMatch(/EventHubBand/);
    expect(source).toMatch(/New event/);
  });

  it('a code that repeats the unit name is not shown after it (still the tooltip); a different one is', () => {
    expect(nameRepeats('HDPE Extruder 1', 'Extruder1')).toBe(true);
    expect(nameRepeats('Extruder Line 1', 'unit100')).toBe(false);
    expect(nameRepeats('Unit', '')).toBe(false);
    expect(nameRepeats('Extruder 11', 'Extruder1')).toBe(false);
    expect(nameRepeats('Line 1', '1')).toBe(false);
    expect(nameRepeats('Line 10', '10')).toBe(false);
    expect(nameRepeats('Pump 1', 'PUMP-1')).toBe(true);
    expect(sameName('HDPE Extruder 1', 'Extruder')).toBe(false);
    expect(sameName('HDPE Extruder 1', 'hdpe extruder-1')).toBe(true);
    const { unmount } = wrap(<UnitLabel unitId="u1" />);
    expect(screen.getByTestId('unit-label')).toHaveTextContent(/^HDPE Extruder 1$/);
    expect(screen.getByTestId('unit-label')).toHaveAttribute('title', 'Code Extruder1');
    unmount();
    render(
      <EventHubEnvContext.Provider value={{ ...ENV, unitName: () => 'Extruder 11' }}>
        <UnitLabel unitId="u1" />
      </EventHubEnvContext.Provider>,
    );
    expect(screen.getByTestId('unit-label')).toHaveTextContent('Extruder 11Extruder1');
  });

  it('the unit cell drops an asset named like the unit and keeps a different one', () => {
    const context = { unitName: ENV.unitName, reasonName: ENV.reasonName, dateTime: () => '', listSearch: '', prefetch: () => undefined };
    const rows = [{ ...EVENT, assetId: 'a1' }];
    const unitCell = (assetName: string) => eventColumns({ ...context, rows, assetName: () => assetName }).find((c) => c.id === 'asset')?.cell(rows[0], 0);
    const { unmount } = wrap(<>{unitCell('HDPE extruder-1')}</>);
    expect(screen.getByTestId('event-asset')).toHaveTextContent('—');
    unmount();
    wrap(<>{unitCell('Gearbox 2')}</>);
    expect(screen.getByTestId('event-asset')).toHaveTextContent('Gearbox 2');
    for (const partial of ['Extruder', 'HDPE']) {
      cleanup();
      wrap(<>{unitCell(partial)}</>);
      expect(screen.getByTestId('event-asset')).toHaveTextContent(partial);
    }
  });

  it('the accounting badge is left out while draft (explained by the Events help) and shown otherwise, on one line', () => {
    const { unmount } = wrap(<EventStateCell event={EVENT} />);
    expect(screen.queryByTestId('event-accounting-state')).toBeNull();
    expect(screen.queryByText('Accounting: draft')).toBeNull();
    unmount();
    wrap(<EventStateCell event={{ ...EVENT, accountingState: 'approved' } as ProductionEventView} />);
    expect(screen.getByTestId('event-accounting-state')).toHaveTextContent('Accounting: approved');
    expect(screen.getByTestId('event-accounting-state').className).toContain('whitespace-nowrap');
    // page 29 ruling 11: no ⓘ on the column; its sentence is in the Events card's help
    const columns = eventColumns({ unitName: ENV.unitName, reasonName: ENV.reasonName, dateTime: () => '', listSearch: '', prefetch: () => undefined });
    expect(columns.find((c) => c.id === 'states')?.header).toBe('States');
  });

  it('filter row (owner 13 Dec 2026): units, kind, reason, coding, ongoing / ended, schedule, asset, Reset; no window, dates, export or RCA link', () => {
    const filters = defaultFilters({ from: '2026-10-17T00:00:00.000Z', to: '2026-10-24T00:00:00.000Z', label: 'Last 7 days' });
    wrap(<EventHubBand filters={filters} onChange={vi.fn()} onReset={vi.fn()} pageWindow={false} onClearPageWindow={vi.fn()} />);
    const band = screen.getByTestId('event-filters');
    const ids = Array.from(band.querySelectorAll('[data-testid]')).map((node) => node.getAttribute('data-testid'));
    const order = ['filter-units', 'filter-physical-types', 'filter-reasons', 'filter-coding-states', 'filter-open', 'filter-schedule-classes', 'filter-assets', 'filter-reset'];
    expect(ids.filter((id) => order.includes(id ?? ''))).toEqual(order);
    for (const gone of ['event-window', 'event-window-custom', 'export-events', 'rca-trigger-settings', 'more-filters', 'filter-to-code', 'event-shift', 'event-custom-clear', 'event-from', 'event-to']) expect(ids).not.toContain(gone);
    expect(screen.getByLabelText('Ongoing or ended')).toBe(screen.getByTestId('filter-open'));
  });

  it('the downtime tile is labelled "Total downtime" without the window and the card keeps its Provisional badge (page 29 ruling 6)', () => {
    const filters = defaultFilters({ from: '2026-10-17T00:00:00.000Z', to: '2026-10-24T00:00:00.000Z', label: 'Last 7 days' });
    wrap(<WindowFiguresCard filters={filters} />);
    const card = screen.getByTestId('quick-stats');
    expect(within(card).getByText('Total downtime')).toBeInTheDocument();
    expect(card).not.toHaveTextContent('in window');
    expect(card).toHaveTextContent('Provisional');
  });

  it('no period starts in the window (a day-grain plant on "Last 8 h"): the incomplete banner says so instead of "only calculated periods"', () => {
    downtimeReport.coverageRatio = 0;
    try {
      const filters = defaultFilters({ from: '2026-10-28T23:15:00.000Z', to: '2026-10-29T07:15:00.000Z', label: 'Last 8 h' });
      wrap(<WindowFiguresCard filters={filters} />);
      const card = screen.getByTestId('quick-stats');
      // owner 14 Dec 2026: the "!" at the head's right end, its one line on hover
      expect(within(card).getByTestId('quick-stats-note')).toHaveAccessibleName('No accounting period starts in this window; choose a whole production day or a longer window.');
      expect(within(card).queryByRole('status')).toBeNull();
      // page 29 ruling 7: the tile reads "—", never 0
      expect(screen.getByTestId('quick-stats-downtime')).toHaveTextContent('—');
    } finally {
      downtimeReport.coverageRatio = 1;
    }
  });

  it('no ongoing stop: the strip says "Current stops: none open." only (page 29 ruling 9)', async () => {
    wrap(<CurrentStopsPanel unitIds={[]} onClose={() => undefined} />);
    await waitFor(() => expect(screen.getByTestId('current-stops')).toHaveTextContent(/^Current stops: none open\.$/));
  });

  it('filter row: wraps item by item, widths fit their words (owner 13 Dec 2026)', () => {
    const filters = defaultFilters({ from: '2026-10-17T00:00:00.000Z', to: '2026-10-24T00:00:00.000Z', label: 'Last 7 days' });
    wrap(<EventHubBand filters={filters} onChange={vi.fn()} onReset={vi.fn()} pageWindow onClearPageWindow={vi.fn()} />);
    const line = screen.getByRole('group', { name: 'Event filters' });
    expect(line.className).toContain('flex-wrap');
    expect(screen.getByTestId('filter-physical-types').className).not.toMatch(/\bw-\d/);
    expect(screen.getByTestId('filter-reasons').className).not.toMatch(/\bw-\d/);
    expect(screen.getByTestId('filter-open').className).toContain('w-auto');
    // a link's dates are in force: "Clear dates ×" puts the header's window back (owner 13 Dec 2026, round 3)
    expect(screen.getByRole('button', { name: 'Clear dates: use the header window' })).toHaveTextContent('Clear dates');
  });

  it('a current stop shows only "Since <time>" (date when not today), without type, "as of" or the zone', async () => {
    const today = new Date().toISOString();
    items = [{ ...EVENT, id: 'e2', isOpen: true, endTime: null, startTime: today } as unknown as ProductionEventView];
    const { unmount } = wrap(<CurrentStopsPanel unitIds={[]} onClose={() => undefined} />);
    const card = await screen.findByTestId('current-stop');
    expect(card).toHaveTextContent(/Since \d{2}:\d{2}/);
    expect(card).not.toHaveTextContent(/as of|Downtime since|UTC|[+-]\d\d:\d\d/);
    expect(card).toHaveTextContent('Ongoing');
    expect(screen.getByRole('link', { name: 'Open' })).toBeInTheDocument();
    unmount();
    cleanup();
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    items = [{ ...EVENT, id: 'e3', isOpen: true, endTime: null, startTime: '2026-10-01T06:00:00.000Z' } as unknown as ProductionEventView];
    wrap(<CurrentStopsPanel unitIds={[]} onClose={() => undefined} />);
    const earlier = await screen.findByTestId('current-stop');
    // page 13 rulings 22, 23: the owner's short date form, and one word for an uncoded stop
    expect(earlier).toHaveTextContent('Since 1 Oct 06:00');
    expect(earlier).toHaveTextContent('Not coded');
  });

  it('the list sits in an "Events" card with the report look; an empty list keeps its own message', async () => {
    items = [EVENT];
    const { unmount } = wrap(<EventListCard query={{ from: '2026-10-17T00:00:00.000Z', to: '2026-10-24T00:00:00.000Z' }} actions={<button>Merge</button>} />);
    const card = screen.getByTestId('event-list-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Events' })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Merge' })).toBeInTheDocument();
    await waitFor(() => expect(within(card).getAllByRole('columnheader')[0].className).toContain('uppercase'));
    unmount();
    items = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    wrap(<EventListCard query={{ from: '2026-10-17T00:00:00.000Z', to: '2026-10-24T00:00:00.000Z' }} empty={{ title: 'Nothing to code', text: 'All stops in this window are coded.' }} />);
    expect(await screen.findByText('Nothing to code')).toBeInTheDocument();
    expect(screen.queryByText('No data for these dates')).toBeNull();
  });
});
