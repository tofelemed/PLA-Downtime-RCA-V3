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
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [{ id: 'u1', name: 'HDPE Extruder 1' }, { id: 'u2', name: 'EXT-Line2' }], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));
vi.mock('@/features/plan-dashboard/components/waterfall-chart', () => ({ WaterfallChart: () => <div>Waterfall chart</div> }));
vi.mock('@/features/pla-analytics/hooks/use-production-day-start', () => ({ useProductionDayStart: () => ({ dayStart: '06:00', loading: false }) }));

const { PlaAnalyticsPage } = await import('./pla-analytics-page');
// whole production days on the plant clock (06:00 Asia/Tehran = 02:30 UTC): 1–7 Oct 2026
const FROM = '2026-10-01T02:30:00.000Z';
const TO = '2026-10-08T02:30:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&units=u1&approved=0`;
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
  const open = (path: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            {PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/scope-waterfall')) return json(waterfall);
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  it('1 · the header is the eyebrow and the title only', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const header = screen.getByRole('heading', { level: 1, name: 'Overview' }).closest('header') as HTMLElement;
    expect(within(header).getByText('Production loss analysis')).toBeInTheDocument();
    expect(within(header).queryByText(/Incomplete data/)).toBeNull();
    expect(within(header).queryByText('Details')).toBeNull();
    expect(within(header).queryByRole('button')).toBeNull();
  });

  it('X2 · on a phone the band is one summary button; its sheet holds every band control and the export', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: 390 >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const band = screen.getByRole('group', { name: 'Analytics scope' });
    await userEvent.click(within(band).getByRole('button', { name: 'Analytics scope: HDPE Extruder 1 · 1 – 7 Oct 2026 · Plan · Include drafts' }));
    const sheet = screen.getByRole('dialog', { name: 'Analytics scope' });
    for (const id of ['filter-units', 'pla-window', 'pla-approved']) expect(within(sheet).getByTestId(id)).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Export period summary \(CSV\)/ })).toBeInTheDocument();
  });

  it('X1 · the window preset, From and To are one group that wraps as a unit; the date fields fit their dates', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const group = screen.getByTestId('pla-window-group');
    expect(group).toHaveClass('flex', 'sm:flex-nowrap');
    expect(group).toContainElement(screen.getByTestId('pla-window'));
    const from = within(group).getByRole('textbox', { name: 'From' });
    expect(group).toContainElement(within(group).getByRole('textbox', { name: 'To' }));
    expect(from).toHaveClass('md:w-[7.5rem]');
  });

  it('3–5 · the band: units search field first, unlabelled controls, the export at the far end', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const band = screen.getByRole('group', { name: 'Analytics scope' });
    const units = within(band).getByRole('combobox', { name: 'Units' });
    expect(units).toHaveAttribute('placeholder', 'HDPE Extruder 1');
    for (const label of ['Window', 'Revision']) expect(within(band).getByText(label, { selector: 'label' })).toHaveClass('sr-only');
    const exportButton = within(band).getByRole('button', { name: /Export period summary \(CSV\)/ });
    expect(units.compareDocumentPosition(exportButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('9 · Revision reads "Approved only" / "Include drafts"; "Provisional" shows once, as the card\'s warning badge', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const revision = screen.getByLabelText('Revision');
    expect(within(revision).getAllByRole('option').map((option) => option.textContent)).toEqual(['Approved only', 'Include drafts']);
    expect(screen.getAllByText('Provisional')).toHaveLength(1);
    expect(screen.getByTestId('provisional-mark')).toHaveAttribute('data-tone', 'warning');
  });

  it('6 · one incomplete note in the card; the runs, policy and as-of time behind the title\'s "?"', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    expect(screen.getByTestId('waterfall-incomplete')).toHaveTextContent('Totals are incomplete: 98 % of periods calculated; 2 periods left out (capacity not applicable, no calculation run).');
    expect(screen.queryByTestId('waterfall-excluded')).toBeNull();
    expect(screen.queryByText(/Incomplete data/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Plan target' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /^About this card: Waterfall/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('term').map((t) => t.textContent).slice(0, 2)).toEqual(['Plan target', 'Actual good production']);
    expect(within(dialog).getByTestId('waterfall-details')).toHaveTextContent('2 calculation runs · Calculation policy v2 · as of 11 Nov 13:25');
  });

  it('1.4 · the help has the D10 parts, the live figures, every bar kind and the badge; no "Rates" on the plan ledger', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    await userEvent.click(screen.getByRole('button', { name: /^About this card: Waterfall/ }));
    const dialog = await screen.findByRole('dialog', { name: 'About the waterfall' });
    expect(within(dialog).getByText('Overview')).toBeInTheDocument();
    const headings = within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis']);
    const fit = within(dialog).getByText('How the figures fit together').parentElement as HTMLElement;
    for (const line of ['Plan target 1,392.00 t', '− Equipment downtime loss 121.00 t', '= Actual good production 1,252.00 t']) expect(fit).toHaveTextContent(line);
    const terms = within(dialog).getAllByRole('term').map((t) => t.textContent);
    expect(terms).toEqual(expect.arrayContaining(['Loss bars', 'Unaccounted', 'Over-accounted', 'Closes to actual']));
    expect(within(dialog).getByText('When figures are missing').parentElement).toHaveTextContent('Accounting statement counts whole periods');
    expect(dialog.textContent).not.toMatch(/Rates|OEE policy|slice|server/);
  });

  it('1.6 · the bars and drills use the statement loss names; the closing tile reads "Actual good production"', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    expect(screen.getByTestId('waterfall-total-closing')).toHaveTextContent('Actual good production');
    const values = screen.getByRole('table', { name: 'Waterfall bars' });
    expect(within(values).getByText('Equipment downtime loss')).toBeInTheDocument();
    expect(within(values).queryByText('Availability loss')).toBeNull();
    expect(within(screen.getByTestId('waterfall-drills')).getByText('Equipment downtime loss')).toBeInTheDocument();
  });

  it('7–8 · "Closes to actual" is a success badge with its glyph; each tile drills down to the statement rows', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const closes = screen.getByTestId('waterfall-closes');
    expect(closes).toHaveTextContent('Closes to actual');
    // UI review 1.10 (X4): both badges by the title; the help button alone at the header's end
    const card = screen.getByTestId('pla-waterfall');
    const heading = within(card).getByRole('heading', { level: 2 });
    expect(closes.parentElement).toBe(heading.parentElement);
    expect(within(card).getByTestId('provisional-mark').parentElement).toBe(heading.parentElement);
    expect((card.firstElementChild as HTMLElement).lastElementChild).toBe(within(card).getByRole('button', { name: /^About this card: / }));
    expect(closes).toHaveAttribute('data-tone', 'success');
    expect(closes.querySelector('svg')).not.toBeNull();
    const drills = screen.getAllByRole('link', { name: 'Per day' });
    expect(drills).toHaveLength(2);
    for (const drill of drills) expect(drill.getAttribute('href')).toMatch(/^\/pla-analytics\/statement\?.*units=u1/);
  });

  it('11 · the foot strip states the window once and links to the next page', async () => {
    open(`/pla-analytics?${WINDOW}`);
    await screen.findByTestId('waterfall');
    const foot = screen.getByTestId('pla-foot-strip');
    expect(foot).toHaveTextContent('1 – 7 Oct 2026');
    expect(within(foot).getByRole('link', { name: 'Next: Accounting statement →' }).getAttribute('href')).toMatch(/^\/pla-analytics\/statement\?.*units=u1/);
  });
});
