import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import { PLA_PAGES } from '@/features/analysis-navigation/analysis-pages';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));
vi.mock('@/features/pla-analytics/charts/loss-pareto-bars', () => ({ LossParetoBars: () => <div data-testid="loss-pareto-chart">Chart</div> }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());

const { PlaAnalyticsPage } = await import('./pla-analytics-page');
const FROM = '2026-10-01T00:00:00.000Z';
const TO = '2026-10-08T00:00:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&units=u1`;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const envelope = (data: unknown) => ({ data, asOf: TO, calculationRunId: null, policyVersion: null, scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: 0.98 }, dataQuality: { missingCount: 3, provisionalCount: 1 }, isProvisional: true });

const group = (key: string | null, label: string | null, amount: string, unit = 't') => ({ key, label, unit, amount, share: '0.5', cumulativeShare: '0.5', lines: 3, eventLines: 3, status: 'valued' });

function reportData(url: URL): object {
  const base = { calculationRunIds: ['run-1'], groups: [], totals: [] };
  if (url.pathname.endsWith('/lines-without-event')) return { items: [], total: 0 };
  if (url.pathname.endsWith('/loss-tree')) {
    const value = url.searchParams.get('metric') !== 'qty';
    const unit = value ? 'USD' : 't';
    return {
      ...base, groupBy: url.searchParams.get('groupBy') ?? 'reason', metric: value ? 'margin' : 'qty', view: value ? 'margin' : null, defaultView: false, valuationStatus: 'provisional', approvedPeriods: 0, periods: 7, ledger: 'plan', truncated: 2,
      groups: [group('MECH', 'MECH-GEARBOX Gearbox failure', '68', unit), group(null, null, '14', unit)],
      totals: [{ unit, amount: '140', lines: 12, groups: 6, status: 'valued', reasons: [] }],
    };
  }
  if (url.pathname.endsWith('/downtime')) {
    return { ...base, groups: [{ key: 'MECH', label: 'MECH-GEARBOX Gearbox failure', value: '9', periods: 4, cumulativeShare: '0.4' }, { key: null, label: null, value: '7', periods: 5, cumulativeShare: '1' }] };
  }
  return base;
}

const event = (id: string, startTime: string, durationSeconds: number | null) => ({
  id, unitId: 'u1', startTime, endTime: null, durationSeconds, elapsedSeconds: 2700, reasonCodeId: null, rcaId: null,
  classification: { physicalType: 'downtime' }, states: { rca: 'none' },
});
const EVENTS = [event('e1', '2026-10-05T06:00:00.000Z', null), event('e2', '2026-10-04T05:00:00.000Z', 720)];

const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('Page 3 Loss breakdown (redesign D8, D10, D11)', () => {
  let client: QueryClient;
  const open = (path: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            {PLA_PAGES.map((page) => (
              <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />
            ))}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname.includes('/reports/')) return json(envelope(reportData(url)));
      if (url.pathname.endsWith('/production-events')) return json({ items: EVENTS, nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  it('loss tree: the title that repeats the band is for screen readers only; one note with the missing count; no in-card downtime sentence', async () => {
    open(`/pla-analytics/losses?${WINDOW}&approved=1`);
    const card = await screen.findByTestId('pla-loss-tree');
    expect(within(card).getByRole('heading', { level: 2 })).toHaveClass('sr-only');
    expect(await within(card).findByTestId('snapshot-incomplete')).toHaveAccessibleName('Totals are incomplete: 98 % of periods approved (3 periods not approved yet).');
    expect(card).not.toHaveTextContent(/Drill into the stops/);
    expect(within(card).getByRole('button', { name: /^About this card: / })).toBeInTheDocument();
  });

  it('loss tree (owner 13 Dec 2026, round 2): title and views on line 1, ONE left-aligned filter row under them ending in Group by and the primary "Downtime stops"; the card head keeps Provisional left, "?" and "!" right', async () => {
    open(`/pla-analytics/losses?${WINDOW}&approved=1`);
    const card = await screen.findByTestId('pla-loss-tree');
    const bar = screen.getByTestId('analytics-filters');
    expect(bar).toHaveClass('justify-start', 'w-full');
    expect(bar.closest('header')).toBeNull();
    expect(before(screen.getByRole('navigation', { name: 'Loss breakdown views' }), bar)).toBe(true);
    const groupBy = await within(bar).findByLabelText('Group by');
    const stops = within(bar).getByRole('link', { name: 'Downtime stops' });
    expect(before(within(bar).getByTestId('filter-units'), within(bar).getByLabelText('Revision'))).toBe(true);
    expect(before(within(bar).getByLabelText('Revision'), groupBy) && before(groupBy, stops)).toBe(true);
    expect(within(bar).getByTestId('view-action')).toContainElement(stops);
    expect(within(bar).getByTestId('view-action')).toHaveClass('ms-auto');
    expect(stops.getAttribute('href')).toMatch(/^\/downtime\/stops\?.*units=u1/);
    expect(stops).toHaveClass('bg-primary', 'h-7');
    expect(screen.queryByLabelText('Metric')).toBeNull();
    expect(within(card).queryByRole('combobox')).toBeNull();
    expect(within(card).queryByRole('link', { name: 'Downtime stops' })).toBeNull();
    const end = within(card).getByTestId('card-head-end');
    const warn = await within(end).findByTestId('snapshot-incomplete');
    expect(before(within(end).getByRole('button', { name: /^About this card: / }), warn)).toBe(true);
    expect(within(card).getAllByRole('button', { name: /Totals are incomplete/ })).toHaveLength(1);
    expect(await within(card).findByTestId('loss-pareto-chart')).toBeInTheDocument();
  });

  it('loss tree: the tree is lost quantity for every role (money is Top opportunities\'); an old value link opens Top opportunities in that view', async () => {
    open(`/pla-analytics/losses?${WINDOW}&metric=margin`);
    await screen.findByTestId('pla-opportunities');
    expect(await within(screen.getByTestId('analytics-filters')).findByLabelText('Valuation view')).toHaveValue('margin');
    expect(screen.queryByTestId('pla-loss-tree')).toBeNull();
  });

  it('loss tree table: the unit in the Amount heading, the total as a footer "Total (6 groups)" on every page, no browser-made share', async () => {
    open(`/pla-analytics/losses?${WINDOW}`);
    const table = await screen.findByTestId('loss-table');
    expect(await within(table).findByRole('columnheader', { name: 'Amount (t)' })).toBeInTheDocument();
    const footer = within(table).getByTestId('loss-total');
    expect(footer.tagName).toBe('TR');
    expect(footer).toHaveTextContent(/^Total \(6 groups\)140\s*12$/);
    // one value per cell (owner 13 Dec 2026): the reason code has its own column
    expect(within(table).getAllByTestId('loss-group')[0]).toHaveTextContent(/^Gearbox failure$/);
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent(/^MECH-GEARBOX/);
    // owner P01: the row opens its drill (pointer), the name is plain table text without a link look
    expect(within(table).getAllByTestId('loss-group')[0].className).not.toMatch(/underline|text-primary/);
    expect(within(table).getAllByTestId('loss-group')[0].closest('tr')).toHaveClass('cursor-pointer');
    // UI review 3.1 (X5): the group name and the footer's "Total" stay at the start edge while the figures scroll sideways
    // the first column (the reason code, owner 13 Dec 2026) is the one that stays at the start edge
    expect(within(table).getByRole('columnheader', { name: 'Code' })).toHaveClass('sticky', 'start-0');
    expect(within(table).getByText('MECH-GEARBOX').closest('td')).toHaveClass('sticky', 'start-0', 'bg-card');
  });

  it('top opportunities: "Reason (top 10)", the currency and the view in use in the Amount heading, no lone "USD" sub-heading', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=opportunities`);
    const card = await screen.findByTestId('pla-opportunities');
    expect(await within(card).findByRole('columnheader', { name: 'Reason (top 10)' })).toBeInTheDocument();
    expect(within(card).getByRole('columnheader', { name: /^Amount \(USD\) · Contribution margin/ })).toBeInTheDocument();
    expect(within(card).queryByRole('heading', { level: 4, name: 'USD' })).toBeNull();
    // the groups left out join the incomplete totals in ONE "!" at the head's end, not a line under the table (owner 13 Dec 2026)
    const notices = within(card).getByTestId('card-notices');
    expect(within(card).getByTestId('card-head-end')).toContainElement(notices);
    expect(notices).toHaveAccessibleName(/^Totals are incomplete: .* 2 smaller groups not listed; totals cover every group\.$/);
    expect(within(card).getAllByRole('button', { name: /smaller groups not listed|Totals are incomplete/ })).toHaveLength(1);
    expect(card).not.toHaveTextContent('smaller groups not listed');
    expect(within(screen.getByTestId('analytics-filters')).getByLabelText('Valuation view')).toBeInTheDocument();
    expect(within(card).queryByRole('combobox')).toBeNull();
  });

  it('repeat causes: each card carries its "!" and Provisional mark in its head; a coded reason opens its events, "Not coded" says why it has no list', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=repeat-causes`);
    await screen.findByTestId('pla-repeat-reasons');
    expect(await screen.findAllByTestId('snapshot-incomplete')).toHaveLength(2);
    expect(screen.getAllByText('Provisional')).toHaveLength(2);
    expect(screen.queryByTestId('repeat-status')).toBeNull();
    const reasons = screen.getByTestId('pla-repeat-reasons');
    const link = await within(reasons).findByRole('link', { name: 'MECH-GEARBOX Gearbox failure' });
    expect(link.getAttribute('href')).toContain('/events?');
    expect(link.getAttribute('href')).toContain('reasons=MECH');
    expect(within(reasons).getByText('Not coded')).not.toHaveAttribute('href');
  });

  it('loss events: the event type and OEE component end the filter row (round 2), not the card head, which keeps Provisional left and "?" right; the card title is for screen readers only', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=loss-events&oee=availability`);
    const card = await screen.findByTestId('loss-events-card');
    const bar = screen.getByTestId('analytics-filters');
    expect(await within(bar).findByLabelText('OEE component')).toHaveValue('availability');
    expect(before(within(bar).getByTestId('filter-units'), within(bar).getByLabelText('Event type'))).toBe(true);
    expect(within(card).queryByRole('combobox')).toBeNull();
    expect(within(card).getByTestId('card-head-end')).toContainElement(within(card).getByRole('button', { name: /^About this card: / }));
    expect(before(await within(card).findByTestId('provisional-mark'), within(card).getByRole('button', { name: /^About this card: / }))).toBe(true);
    expect(card).not.toHaveTextContent(/OEE component:|Show all components/);
    expect(within(card).getByRole('heading', { level: 2, name: 'Loss events' })).toHaveClass('sr-only');
  });

  it('loss events: dates "5 Oct 09:30" on the plant clock, "Ongoing" with its elapsed time, "Not coded"; no Unit column with one unit, no Type column with one type picked', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=loss-events&events=downtime`);
    const card = await screen.findByTestId('loss-events-card');
    await within(card).findByText('5 Oct 09:30');
    const rows = within(card).getAllByRole('row');
    const headers = within(card).getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(['Start', 'Reason', 'Duration', 'Lost quantity (attributed)', 'RCA']);
    // UI review 3.1 (X5): the start time names the row and stays at the start edge while the rest scrolls sideways
    expect(within(card).getByRole('columnheader', { name: 'Start' })).toHaveClass('sticky', 'start-0');
    expect(rows[1]).toHaveTextContent('5 Oct 09:30');
    expect(rows[1]).toHaveTextContent('Ongoing 45 min');
    expect(rows[1]).toHaveTextContent('Not coded');
  });

  it('3.7 · each help dialog has the eyebrow "Loss breakdown" and a sentence-case title naming the card the reader sees', async () => {
    const titles: ReadonlyArray<[string, string, string]> = [
      ['', 'pla-loss-tree', 'About the loss tree'],
      ['&breakdown=repeat-causes', 'pla-repeat-reasons', 'About repeat causes by reason'],
      ['&breakdown=loss-events', 'loss-events-card', 'About loss events'],
    ];
    for (const [view, testId, title] of titles) {
      const { unmount } = open(`/pla-analytics/losses?${WINDOW}${view}`);
      const card = await screen.findByTestId(testId);
      await userEvent.click(within(card).getByRole('button', { name: /^About this card: / }));
      const dialog = await screen.findByRole('dialog', { name: title });
      expect(within(dialog).getByText('Loss breakdown')).toBeInTheDocument();
      unmount();
    }
    // owner P01 D4: a ranked list with no formula has no "?"
    open(`/pla-analytics/losses?${WINDOW}&breakdown=opportunities`);
    expect(within(await screen.findByTestId('pla-opportunities')).queryByRole('button', { name: /^About this card: / })).toBeNull();
  });

  it('3.3 · one currency: the opportunities table takes the card width; no USD value: the not-valued lines with their reasons, never a legacy IRR table', async () => {
    const { unmount } = open(`/pla-analytics/losses?${WINDOW}&breakdown=opportunities`);
    await screen.findAllByTestId('opportunity-table');
    expect(screen.getByTestId('opportunities')).not.toHaveClass('lg:grid-cols-2');
    unmount();
    client.clear();
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      // the band's product field (5.8) lists the products: an empty list
      if (!url.pathname.includes('/reports/')) return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
      if (!url.pathname.endsWith('/loss-tree')) return json(envelope(reportData(url)));
      const data = reportData(url) as { groups: unknown[]; totals: Array<Record<string, unknown>> };
      // no USD amount (a legacy rial total and lines without a value, as the server sends them: no currency, reason not_valued)
      const notValued = { ...group('R2', 'R2 Two', '5', null as unknown as string), amount: null, status: 'unvalued', reasons: ['not_valued'] };
      return json(envelope({ ...data, groups: [group('R1', 'R1 One', '7', 'IRR'), notValued], totals: [{ ...data.totals[0], unit: 'IRR' }, { ...data.totals[0], unit: null, amount: null, status: 'unvalued', reasons: ['not_valued'] }] }));
    }));
    open(`/pla-analytics/losses?${WINDOW}&breakdown=opportunities`);
    const card = await screen.findByTestId('opportunities');
    expect(within(card).getAllByTestId('opportunity-table')).toHaveLength(1);
    expect(within(card).getByTestId('opportunity-currency')).toHaveAttribute('data-currency', '');
    expect(card).toHaveTextContent('R2Two');
    expect(card).toHaveTextContent('Not valued (no valuation recorded)');
    expect(card).not.toHaveClass('lg:grid-cols-2');
    expect(card).not.toHaveTextContent(/IRR|R1 One/);
  });

  it('top opportunities: USD and the not-valued lines are offered, a legacy IRR total never; no USD: the not-valued lines with their reasons', async () => {
    const notValuedTotal = { unit: null, amount: null, lines: 2, groups: 1, status: 'unvalued', reasons: ['not_valued'] };
    const notValued = { ...group('R2', 'R2 Two', '5', null as unknown as string), amount: null, status: 'unvalued', reasons: ['not_valued'] };
    const answer = (totals: unknown[], groups: unknown[]) =>
      vi.stubGlobal('fetch', vi.fn(async (input: string) => {
        const url = new URL(input);
        // the band's product field (5.8) lists the products: an empty list
        if (!url.pathname.includes('/reports/')) return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
        const data = reportData(url) as { groups: unknown[]; totals: unknown[] };
        if (!url.pathname.endsWith('/loss-tree') || url.searchParams.get('metric') === 'qty') return json(envelope(data));
        return json(envelope({ ...data, totals, groups }));
      }));
    const usdTotal = { unit: 'USD', amount: '140', lines: 12, groups: 1, status: 'valued', reasons: [] };
    answer([{ ...usdTotal, unit: 'IRR' }, notValuedTotal, usdTotal], [group('R1', 'R1 One', '140', 'USD'), group('R3', 'R3 Rial', '9', 'IRR'), notValued]);
    const { unmount } = open(`/pla-analytics/losses?${WINDOW}&breakdown=opportunities&value=margin`);
    const card = await screen.findByTestId('pla-opportunities');
    const currency = await within(screen.getByTestId('analytics-filters')).findByRole('combobox', { name: 'Currency' });
    expect(within(currency).getAllByRole('option').map((o) => o.textContent)).toEqual(['USD', 'Not valued']);
    expect(currency).toHaveValue('USD');
    // while US dollars show, the lines with no value stay on screen in the card's one "!" (pla-sme invariant 20)
    const unvalued = /Some loss lines have no value/;
    expect(within(card).getByTestId('card-notices')).toHaveAccessibleName(unvalued);
    await userEvent.selectOptions(currency, '');
    expect(within(card).getByTestId('opportunity-table')).toHaveTextContent('R2Two');
    expect(within(card).queryByRole('button', { name: unvalued })).toBeNull();
    unmount();
    client.clear();
    answer([{ ...usdTotal, unit: 'IRR' }, notValuedTotal], [group('R3', 'R3 Rial', '9', 'IRR'), notValued]);
    open(`/pla-analytics/losses?${WINDOW}&breakdown=opportunities&value=margin`);
    const table = await within(await screen.findByTestId('pla-opportunities')).findByTestId('opportunity-table');
    expect(table).toHaveTextContent('R2Two');
    expect(table).toHaveTextContent('Not valued (no valuation recorded)');
    expect(screen.queryByRole('combobox', { name: 'Currency' })).toBeNull();
    expect(screen.getByTestId('pla-opportunities')).not.toHaveTextContent(/IRR|R3 Rial/);
  });

  it('3.4 · in the loss events rows "Start investigation" is a flat link, not an outlined button, with the same name', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=loss-events`);
    const card = await screen.findByTestId('loss-events-card');
    const starts = await within(card).findAllByRole('link', { name: /^Start investigation for the downtime/ });
    expect(starts[0]).toHaveTextContent('Start investigation');
    expect(starts[0].className).not.toMatch(/border|h-7/);
    expect(starts[0]).toHaveClass('text-action-primary');
  });

  it('3.5 · repeat causes: one head row above the table, the title and Provisional at the start, the "?" and the "!" at the end (round 2)', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=repeat-causes`);
    const card = await screen.findByTestId('pla-repeat-reasons');
    const note = await within(card).findByTestId('snapshot-incomplete');
    const heading = within(card).getByRole('heading', { level: 2, name: 'By reason' });
    const end = within(card).getByTestId('card-head-end');
    expect(heading).not.toHaveClass('sr-only');
    expect(before(heading, within(card).getByTestId('provisional-mark')) && before(within(card).getByTestId('provisional-mark'), end)).toBe(true);
    expect(end).toContainElement(note);
    expect(before(within(end).getByRole('button', { name: /^About this card: / }), note)).toBe(true);
    expect(before(note, within(card).getByTestId('repeat-reasons'))).toBe(true);
  });

  it('loss events: "Not coded" is the Event Hub\'s warning badge, as on the Overview', async () => {
    open(`/pla-analytics/losses?${WINDOW}&breakdown=loss-events`);
    const card = await screen.findByTestId('loss-events-card');
    const badge = (await within(card).findAllByText('Not coded'))[0];
    expect(badge.closest('[data-tone]')).toHaveAttribute('data-tone', 'warning');
  });

  it('one value per cell: the reason code is its own column that never wraps, the name its own cell', async () => {
    open(`/pla-analytics/losses?${WINDOW}`);
    const table = await screen.findByTestId('loss-table');
    expect(await within(table).findByRole('columnheader', { name: 'Code' })).toBeInTheDocument();
    expect(within(table).getByText('MECH-GEARBOX').closest('td')).toHaveClass('whitespace-nowrap');
    expect(within(table).getAllByTestId('loss-group')[0]).toHaveTextContent(/^Gearbox failure$/);
  });

  it('3.1 · below 640 px each loss event is a stacked two-line row: start · type · duration, then reason and RCA', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: 390 >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    open(`/pla-analytics/losses?${WINDOW}&breakdown=loss-events`);
    const card = await screen.findByTestId('loss-events-card');
    await within(card).findAllByTestId('loss-event-stacked');
    expect(within(card).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Loss event']);
    const first = within(card).getAllByTestId('loss-event-stacked')[0];
    expect(within(first).getByTestId('loss-event-line-1')).toHaveTextContent('5 Oct 09:30 · Downtime · Ongoing 45 min');
    expect(within(first).getByTestId('loss-event-line-2')).toHaveTextContent('Not coded');
    expect(within(first).getByRole('link', { name: /^Start investigation/ })).toBeInTheDocument();
  });

  it('3.1 · the stacked row keeps the RCA on its own line, with no separator left alone and no bare dash (batch B1 check)', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: 390 >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    open(`/pla-analytics/losses?${WINDOW}&breakdown=loss-events`);
    const card = await screen.findByTestId('loss-events-card');
    const first = (await within(card).findAllByTestId('loss-event-stacked'))[0];
    const line2 = within(first).getByTestId('loss-event-line-2');
    const action = within(first).getByTestId('loss-event-action');
    expect(line2).not.toContainElement(within(first).getByRole('link', { name: /^Start investigation/ }));
    expect(action).toContainElement(within(first).getByRole('link', { name: /^Start investigation/ }));
    expect(line2.textContent?.trim()).not.toMatch(/[·—]$/);
    expect(line2).not.toHaveClass('flex');
    // the dot sticks to the part before it, so a line never starts with "·"
    expect(within(first).getByTestId('loss-event-line-1').textContent).not.toMatch(/ ·/);
  });
});
