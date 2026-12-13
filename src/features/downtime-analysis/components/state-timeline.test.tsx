import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { parseFilters } from '../model/downtime-filters';

const query = {
  data: undefined as { pages: Array<{ items: ProductionEventView[] }> } | undefined,
  isLoading: false,
  isError: false,
  error: null,
  hasNextPage: false,
  isFetchingNextPage: false,
  fetchNextPage: vi.fn(),
  refetch: vi.fn(),
};

vi.mock('@/api/v2/queries/production-events', () => ({ useProductionEvents: () => query }));
// jsdom has no layout, so the virtualizer would render no row: draw every row (the list's own behaviour is its own test)
vi.mock('@/features/ux-kit/virtual-list', () => ({
  VirtualList: ({ items, renderRow, getKey }: { items: unknown[]; renderRow: (item: unknown, i: number) => ReactNode; getKey: (item: unknown, i: number) => string }) => (
    <div>{items.map((item, i) => <div key={getKey(item, i)}>{renderRow(item, i)}</div>)}</div>
  ),
}));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, unitsLoading: false, allReasonCodes: [], reasonCodes: [], units: [],
    unitName: (id: string) => (id === 'b' ? 'EXT-Line2' : 'HDPE Extruder 1'),
    reasonName: (id: string | null) => (id === 'r1' ? 'ELEC-TRIP · Electrical trip' : '—'),
  }),
}));

const { StateTimeline } = await import('./state-timeline');

const FROM = '2026-10-11T09:23:00.000Z';
const TO = '2026-11-10T09:23:00.000Z';
const filters = parseFilters(new URLSearchParams({ from: FROM, to: TO }), Date.parse(TO));

const stop = (patch: Partial<ProductionEventView>): ProductionEventView =>
  ({
    id: 'e1', unitId: 'a', startTime: '2026-10-29T06:00:00.000Z', endTime: '2026-10-29T06:12:00.000Z', isOpen: false, durationSeconds: 720, elapsedSeconds: 720,
    asOf: TO, reasonCodeId: 'r1', classification: { physicalType: 'downtime', scheduleClass: 'unplanned' }, states: { physical: 'closed', coding: 'coded', rca: 'none' },
    ...patch,
  }) as ProductionEventView;

const ONGOING = stop({ id: 'e2', unitId: 'b', startTime: '2026-11-10T08:03:00.000Z', endTime: null, isOpen: true, durationSeconds: null, elapsedSeconds: 4800, reasonCodeId: null, states: { physical: 'open', coding: 'uncoded', rca: 'none' } });

const show = (events: ProductionEventView[], more = false) => {
  Object.assign(query, { data: { pages: [{ items: events }] }, hasNextPage: more });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StateTimeline filters={filters} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Object.assign(query, { data: undefined, hasNextPage: false, isFetchingNextPage: false });
});

describe('page 14: the stop timeline', () => {
  it('heading for screen readers, no "?" (no formula), no "!" while nothing is to note; the legend under the axis', () => {
    show([stop({})]);
    expect(screen.getByRole('heading', { level: 2, name: 'Stop timeline' })).toHaveClass('sr-only');
    expect(screen.queryByRole('button', { name: /^About / })).toBeNull();
    expect(screen.queryByTestId('state-timeline-notices')).toBeNull();
    const legend = screen.getByLabelText('Legend');
    expect([...legend.querySelectorAll('li')].map((item) => item.textContent)).toEqual(['Unplanned', 'Planned', 'External', 'Not classified', 'Ongoing']);
    expect(screen.getByTestId('timeline-axis').compareDocumentPosition(legend) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('a choice carried from another page is a line of the one "!", not a row', () => {
    Object.assign(query, { data: { pages: [{ items: [stop({})] }] }, hasNextPage: false });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <StateTimeline filters={filters} notices={['Not applied to the timeline: the schedule class carried from another page.']} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('button', { name: 'Not applied to the timeline: the schedule class carried from another page.' })).toBeInTheDocument();
    expect(screen.queryByTestId('carried-filters-note')).toBeNull();
  });

  it('rows in name order, each name in full on hover', () => {
    show([stop({}), ONGOING]);
    const lanes = screen.getAllByTestId('timeline-lane');
    expect(lanes.map((lane) => lane.getAttribute('data-unit-id'))).toEqual(['b', 'a']);
    expect(within(lanes[0]).getByTitle('EXT-Line2')).toHaveTextContent('EXT-Line2');
    expect(within(lanes[1]).getByTitle('HDPE Extruder 1')).toHaveTextContent('HDPE Extruder 1');
  });

  it('bar names: unit, short start, duration or elapsed time, class, reason or Not coded', () => {
    show([stop({}), ONGOING]);
    const [ongoing, coded] = screen.getAllByTestId('timeline-segment');
    expect(coded).toHaveAttribute('aria-label', 'HDPE Extruder 1 · 29 Oct 09:30 · 12 min · Unplanned · ELEC-TRIP · Electrical trip');
    expect(coded).toHaveAttribute('title', coded.getAttribute('aria-label'));
    expect(ongoing.getAttribute('aria-label')).toContain('Ongoing 1 h 20 min');
    expect(ongoing.getAttribute('aria-label')).toContain('Not coded');
  });

  it('incomplete while more stops exist: a line of the one "!", Load more in the card head, and the boundary line', () => {
    const oldest = Date.parse('2026-10-26T17:44:00.000Z');
    const events = Array.from({ length: 500 }, (_, i) => stop({ id: `e${i}`, startTime: new Date(oldest + (499 - i) * 60_000 * 20).toISOString(), endTime: null, isOpen: false }));
    const { unmount } = show(events, true);
    // 500 bars: test ids, not role queries (the accessible-name scan of 500 buttons is slow in jsdom)
    expect(screen.getByTestId('state-timeline-notices')).toHaveAccessibleName('Timeline is incomplete: the 500 newest stops are drawn; stops that started before 26 Oct 21:14 are not drawn yet.');
    expect(screen.queryByTestId('timeline-incomplete')).toBeNull();
    const more = within(screen.getByTestId('card-head-end')).getByTestId('timeline-load-more');
    expect(more).toHaveTextContent(/^Load more stops$/);
    fireEvent.click(more);
    expect(query.fetchNextPage).toHaveBeenCalled();
    expect(screen.getAllByTitle('Stops before 26 Oct 21:14 are not drawn yet').length).toBeGreaterThan(0);
    unmount();
    show(events, false);
    expect(screen.queryByTestId('state-timeline-notices')).toBeNull();
    expect(screen.queryByTestId('timeline-load-more')).toBeNull();
    expect(screen.queryByTitle(/are not drawn yet/)).toBeNull();
  });

  it('while the next stops load, Load more is disabled with its reason', () => {
    const events = [stop({ id: 'old', startTime: '2026-10-26T17:44:00.000Z', endTime: '2026-10-26T17:54:00.000Z' }), ONGOING];
    Object.assign(query, { isFetchingNextPage: true });
    show(events, true);
    const more = screen.getByRole('button', { name: 'Load more stops' });
    expect(more).toBeDisabled();
    expect(more).toHaveAccessibleDescription('Loading the next stops.');
  });

  it('screenshot check F1: the span not drawn yet is hatched in every lane, with its legend item, only while incomplete', () => {
    const oldest = Date.parse('2026-10-26T17:44:00.000Z');
    const events = [stop({ id: 'old', startTime: new Date(oldest).toISOString(), endTime: new Date(oldest + 600_000).toISOString() }), ONGOING];
    const { unmount } = show(events, true);
    const hatches = screen.getAllByRole('img', { name: 'Not drawn yet: stops before 26 Oct 21:14 are not loaded' });
    expect(hatches).toHaveLength(screen.getAllByTestId('timeline-lane').length);
    const drawnFrom = ((oldest - Date.parse(FROM)) / (Date.parse(TO) - Date.parse(FROM))) * 100;
    for (const hatch of hatches) {
      expect(hatch).toHaveClass('left-0', 'bg-hatch-undrawn');
      expect(Number.parseFloat(hatch.style.width)).toBeCloseTo(drawnFrom, 6);
    }
    expect(within(screen.getByLabelText('Legend')).getByText('Not drawn yet')).toBeInTheDocument();
    expect(screen.getAllByTitle('Stops before 26 Oct 21:14 are not drawn yet').length).toBeGreaterThan(0);
    unmount();
    show(events, false);
    expect(screen.queryByRole('img', { name: /^Not drawn yet/ })).toBeNull();
    expect(within(screen.getByLabelText('Legend')).queryByText('Not drawn yet')).toBeNull();
  });

  it('axis under the rows: production-day starts every 5 days', () => {
    show([stop({})]);
    const axis = screen.getByTestId('timeline-axis');
    expect(axis).toHaveAttribute('aria-hidden', 'true');
    expect(Array.from(axis.querySelectorAll('[data-tick-label]')).map((tick) => tick.textContent)).toEqual(['12 Oct', '17 Oct', '22 Oct', '27 Oct', '1 Nov', '6 Nov']);
  });

  it('empty: the stop words, no lane, no axis', () => {
    show([]);
    expect(screen.getByText('No stops recorded in this window.')).toBeInTheDocument();
    expect(screen.queryByTestId('timeline-lane')).toBeNull();
    expect(screen.queryByTestId('timeline-axis')).toBeNull();
  });
});
