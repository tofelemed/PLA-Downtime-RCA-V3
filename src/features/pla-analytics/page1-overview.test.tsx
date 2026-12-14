import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import { PLA_PAGES } from '@/features/analysis-navigation/analysis-pages';
import type { PlantDayRange } from '@/api/v2/types/plant-clock';
import { hdpeClockView, plantClockReply, tehranDayRange } from '@/test/plant-clock-view';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }), useOptionalPlantSelection: () => null }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [{ id: 'u1', name: 'HDPE Extruder 1' }, { id: 'u2', name: 'EXT-Line2' }], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));
vi.mock('@/features/plan-dashboard/components/waterfall-chart', () => ({ WaterfallChart: () => <div>Waterfall chart</div> }));

const { PlaAnalyticsPage } = await import('./pla-analytics-page');
const { GlobalWindowProvider } = await import('@/features/ux-kit/global-window');
const { HeaderWindow } = await import('@/features/shell/header-window');
// whole production days on the plant clock (06:00 Asia/Tehran = 02:30 UTC): 1–7 Oct 2026
const FROM = '2026-10-01T02:30:00.000Z';
const TO = '2026-10-08T02:30:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&units=u1&approved=0`;
/** Ranges the stubbed `/v2/plant-clock` answers for `fromDate|toDate` (else the HDPE 06:00 range); requests seen. */
let ranges = new Map<string, PlantDayRange>();
let requests: URL[] = [];
const serveClockRange = (range: Pick<PlantDayRange, 'fromDate' | 'toDate' | 'start' | 'end'>) =>
  ranges.set(`${range.fromDate}|${range.toDate}`, { ...tehranDayRange(range.fromDate, range.toDate), ...range });
const clockAnswer = (url: URL) => {
  const asked = ranges.get(`${url.searchParams.get('fromDate')}|${url.searchParams.get('toDate')}`);
  return asked ? hdpeClockView({ range: asked }) : plantClockReply(url);
};
const lastRequest = (path: string) => [...requests].reverse().find((url) => url.pathname.endsWith(path)) ?? new URL('http://none');
/** Picks a day from a date field's calendar (owner 13 Dec 2026: dates from a calendar only), paging to its month. */
const pickDay = async (testId: string, isoDate: string) => {
  await userEvent.click(screen.getByTestId(testId));
  const day = () => document.querySelector<HTMLElement>(`[data-date="${isoDate}"]`);
  for (let page = 0; page < 24 && !day(); page += 1) {
    const shown = document.querySelector('[data-date]')?.getAttribute('data-date') ?? '';
    await userEvent.click(screen.getByRole('button', { name: isoDate < shown ? 'Previous month' : 'Next month' }));
  }
  await userEvent.click(day() as HTMLElement);
};
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const bars = [
  { key: 'target', label: 'Plan target', kind: 'total', delta: null, start: '0', end: '1392' },
  { key: 'availability', label: 'Availability loss', kind: 'step', delta: '-121', start: '1392', end: '1271' },
  { key: 'actual', label: 'Actual (good)', kind: 'total', delta: null, start: '0', end: '1252' },
];
const waterfall = {
  data: { calculationRunIds: ['run-1', 'run-2'], ledger: 'plan', opening: '1392', closing: '1252', closes: true, uom: 't', bars, excluded: [{ periodId: 'p1', sliceId: null, reason: 'capacity_not_applicable' }, { periodId: 'p2', sliceId: null, reason: 'no_calculation_run' }] },
  asOf: '2026-11-11T09:55:00.000Z', calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' },
  coverage: { from: FROM, to: TO, ratio: 0.98 }, dataQuality: { missingCount: 1, provisionalCount: 3 }, isProvisional: true,
};

describe('Page 1 — PLA overview (owner approval D6, 11 Nov 2026)', () => {
  let client: QueryClient;
  const open = (path: string, withHeader = false) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <GlobalWindowProvider>
            {withHeader && <HeaderWindow />}
            <Routes>
              {PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}
            </Routes>
          </GlobalWindowProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    ranges = new Map();
    requests = [];
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      requests.push(url);
      const clock = url.pathname.endsWith('/plant-clock') ? clockAnswer(url) : null;
      if (clock) return json(clock);
      // the plant's own week start, which the date fields' calendar waits for
      if (url.pathname.endsWith('/tenants/tenant-a')) return json({ id: 'tenant-a', name: 'HDPE-TRAIN', weekStart: 'saturday', calendarSystem: 'gregorian', digits: 'latin' });
      if (url.pathname.endsWith('/scope-waterfall')) return json(waterfall);
      if (url.pathname.endsWith('/reports/loss-statement')) return json({ ...waterfall, data: { total: null, incomplete: null, items: [], nextCursor: null } });
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  it('1 · the header is the eyebrow, the title and the filters top right; no page tabs, no Expert control (owner 13 Dec 2026)', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const header = screen.getByRole('heading', { level: 1, name: 'Overview' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Production loss analysis')).toBeInTheDocument();
    expect(within(header).queryByText(/Incomplete data/)).toBeNull();
    expect(within(header).queryByText('Details')).toBeNull();
    const filters = within(header).getByTestId('analytics-filters');
    for (const button of within(header).queryAllByRole('button')) expect(filters).toContainElement(button);
    expect(screen.queryByRole('navigation', { name: 'Production loss analysis pages' })).toBeNull();
    expect(screen.queryByText(/Expert/)).toBeNull();
  });

  it('X2 · on a phone the filters stay in the header as they are; no summary sheet and no export', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: 390 >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const filters = screen.getByTestId('analytics-filters');
    for (const id of ['filter-units', 'pla-approved']) expect(within(filters).getByTestId(id)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /Export/ })).toBeNull();
  });

  it('X1 · the window is the header\'s (round 3): no preset select or date fields; a link\'s dates show "Clear dates ×", which puts the header window back', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const filters = screen.getByTestId('analytics-filters');
    expect(within(filters).queryByTestId('pla-window')).toBeNull();
    for (const id of ['report-from', 'report-to', 'report-range']) expect(within(filters).queryByTestId(id)).toBeNull();
    expect(within(filters).getByTestId('report-custom-clear')).toHaveTextContent('Clear dates');
    await userEvent.click(within(filters).getByTestId('report-custom-clear'));
    await waitFor(() => expect(screen.queryByTestId('report-custom-clear')).toBeNull());
    await waitFor(() => expect(lastRequest('/scope-waterfall').searchParams.get('from')).not.toBe(FROM));
  });

  it('3–5 · the filters: units search field first, then the ledger and the revision; labels for screen readers; no export', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const band = screen.getByRole('group', { name: 'Analytics scope' });
    const units = within(band).getByRole('combobox', { name: 'Units' });
    expect(units).toHaveAttribute('placeholder', 'HDPE Extruder 1');
    expect(within(band).getByText('Revision', { selector: 'label' })).toHaveClass('sr-only');
    const order = [units, within(band).getByTestId('ledger-plan'), within(band).getByTestId('pla-approved')];
    order.slice(1).forEach((next, index) => expect(order[index].compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(within(band).queryByRole('button', { name: /Export/ })).toBeNull();
  });

  it('9 · Revision reads "Approved only" / "Include drafts"; "Provisional" shows once, as the card\'s warning badge', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const revision = screen.getByLabelText('Revision');
    expect(within(revision).getAllByRole('option').map((option) => option.textContent)).toEqual(['Approved only', 'Include drafts']);
    expect(screen.getAllByText('Provisional')).toHaveLength(1);
    expect(screen.getByTestId('provisional-mark')).toHaveAttribute('data-tone', 'warning');
  });

  it('6 · incomplete totals are the card\'s one "!", a hover line; no note row and no runs or policy in the "?" (owner P01 D4)', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    expect(screen.getByTestId('waterfall-incomplete')).toHaveAccessibleName('Totals are incomplete: 98 % of periods calculated; 2 periods left out (capacity not applicable, no calculation run).');
    expect(screen.getByTestId('pla-waterfall')).not.toHaveTextContent('Totals are incomplete');
    expect(screen.queryByTestId('waterfall-excluded')).toBeNull();
    expect(screen.queryByText(/Incomplete data/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Plan target' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /^About this card: Waterfall/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByTestId('waterfall-details')).toBeNull();
    expect(dialog.textContent).not.toMatch(/calculation runs|Calculation policy/);
  });

  it('1.4 · the "?" is the identity with the live figures only; no "Rates" on the plan ledger (owner P01 D4)', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    await userEvent.click(screen.getByRole('button', { name: /^About this card: Waterfall/ }));
    const dialog = await screen.findByRole('dialog', { name: 'About the waterfall' });
    const headings = within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    // owner 13 Dec 2026: the "?" is trimmed to the formula; the close rule is the "Does not close" badge's hover
    expect(headings).toEqual(['Formula']);
    for (const line of ['Plan target 1,392 t', '− Equipment downtime loss 121 t', '= Actual good production 1,252 t']) expect(dialog).toHaveTextContent(line);
    expect(dialog.textContent).not.toMatch(/Does not close|Rates|OEE policy|slice|server|What it shows/);
  });

  it('1.6 · the values table uses the statement names and the cards\' words, in view, one value per cell; a row with records behind it opens them', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    expect(screen.getByTestId('waterfall-total-closing')).toHaveTextContent('Actual good production');
    const values = screen.getByRole('table', { name: 'Waterfall bars' });
    expect(values.closest('details')).toBeNull();
    expect(screen.queryByText('View waterfall values')).toBeNull();
    expect(within(values).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Step', 'Change (t)', 'Running total (t)']);
    const rows = within(values).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent))).toEqual([
      ['Plan target', '', '1,392'],
      ['Equipment downtime loss', '-121', '1,271'],
      ['Actual good production', '', '1,252'],
    ]);
    expect(within(values).queryByText(/Availability loss|Actual \(good\)/)).toBeNull();
    // owner 13 Dec 2026: no "Show what is behind a bar:" line; the bar and its row open the records behind it
    expect(screen.queryByText(/Show what is behind/)).toBeNull();
    expect(within(rows[1]).getByRole('link', { name: 'Equipment downtime loss' }).getAttribute('href')).toMatch(/oee=availability/);
    expect(rows[1]).toHaveClass('cursor-pointer');
    for (const total of [rows[0], rows[2]]) {
      expect(within(total).queryByRole('link')).toBeNull();
      expect(total).not.toHaveClass('cursor-pointer');
    }
  });

  it('7b · a waterfall that does not close says why on the badge\'s hover, not in the "?"', async () => {
    waterfall.data.closes = false;
    try {
      open(`/pla-analytics?${WINDOW}`);
      const closes = await screen.findByTestId('waterfall-closes');
      expect(closes).toHaveTextContent('Does not close');
      expect(closes).toHaveAttribute('data-tone', 'danger');
      expect(closes).toHaveAttribute('title', 'A figure is missing or inconsistent, and the bars need review.');
    } finally {
      waterfall.data.closes = true;
    }
  });

  it('7–8 · "Closes to actual" is a success badge with its glyph; each total card drills down to the statement rows', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const closes = screen.getByTestId('waterfall-closes');
    expect(closes).toHaveTextContent('Closes to actual');
    // UI review 1.10 (X4): both badges by the title; the help button at the head's right end (owner 14 Dec 2026)
    const card = screen.getByTestId('pla-waterfall');
    const titleRow = within(card).getByTestId('card-head-start');
    expect(titleRow).toContainElement(within(card).getByRole('heading', { level: 2 }));
    expect(closes.parentElement).toBe(titleRow);
    expect(within(card).getByTestId('provisional-mark').parentElement).toBe(titleRow);
    expect(within(card).getByTestId('card-head-end')).toContainElement(within(card).getByRole('button', { name: /^About this card: / }));
    expect(closes).toHaveAttribute('data-tone', 'success');
    expect(closes.querySelector('svg')).not.toBeNull();
    // owner P01: the whole KPI card is the drill, no "Per day" link inside it
    expect(screen.queryByRole('link', { name: 'Per day' })).toBeNull();
    for (const id of ['waterfall-total-opening', 'waterfall-total-closing', 'waterfall-kpi-shortfall']) expect(screen.getByTestId(id).getAttribute('href')).toMatch(/^\/pla-analytics\/statement\?.*units=u1/);
    // owner 13 Dec 2026: four KPIs on the plan ledger — the statement's shortfall and unaccounted loss join the two ends
    expect(within(screen.getByTestId('waterfall-kpis')).getAllByRole('link')).toHaveLength(4);
    expect(screen.getByTestId('waterfall-kpi-unaccounted').getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?/);
  });

  it('11 · no foot strip and no "Next" link: the window is the band\'s (owner 9 Dec 2026)', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  // Task 1.8b: a picked window is the server's (`GET /v2/plant-clock` range), never midnight or a browser boundary
  it('a header custom range of 1–14 Nov replaces the link\'s dates and sends the server window, never midnight or a browser-computed boundary', async () => {
    open(`/pla-analytics?${WINDOW}`, true);
    await screen.findByTestId('waterfall');
    serveClockRange({ fromDate: '2026-11-01', toDate: '2026-11-14', start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' });
    await userEvent.click(screen.getByTestId('header-custom-range'));
    await pickDay('header-custom-from', '2026-11-01');
    await pickDay('header-custom-to', '2026-11-14');
    await userEvent.click(screen.getByTestId('header-custom-apply'));
    await waitFor(() => expect(lastRequest('/v2/reports/scope-waterfall').search).toContain('from=2026-11-01T02%3A30%3A00.000Z&to=2026-11-15T02%3A30%3A00.000Z'));
    expect(lastRequest('/v2/plant-clock').searchParams.toString()).toBe('fromDate=2026-11-01&toDate=2026-11-14');
    expect(screen.queryByTestId('report-custom-clear')).toBeNull();
    const sent = requests.filter((url) => url.pathname.endsWith('/v2/reports/scope-waterfall')).map((url) => url.searchParams.get('from'));
    expect(sent).not.toContain('2026-10-31T20:30:00.000Z'); // plant midnight of 1 Nov
    expect(sent).not.toContain('2026-11-01T00:00:00.000Z'); // UTC midnight
  });
});
