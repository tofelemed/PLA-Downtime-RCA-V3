import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import { PLA_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => ({ u1: 'Extruder 1', u2: 'Extruder 2' })[id] ?? id, reasonName: (id: string) => id }),
}));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: false, anyDeclared: false, isDay: false, isLoading: false }) }));

type Policy = 'operational' | 'reconciled';
const NO_REASONS = [null, null, null, null];
const fixture = vi.hoisted(() => ({
  ratio: 0.98,
  missing: 3,
  groups: ['u1', 'u2'] as string[],
  noPlan: false,
  provisional: { operational: true, reconciled: true } as Record<string, boolean>,
  /** per policy, in the order availability, performance, quality, oee: a reason makes the figure missing */
  reasons: { operational: [null, null, null, null], reconciled: [null, null, null, null] } as Record<string, Array<string | null>>,
}));
const { PlaAnalyticsPage } = await import('../pla-analytics-page');
const FROM = '2026-10-12T20:30:00.000Z';
const TO = '2026-11-11T20:30:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&units=u1,u2`;
const COMPONENTS = ['availability', 'performance', 'quality', 'oee'];
const VALUES: Readonly<Record<string, string>> = { availability: '0.85', performance: '0.8', quality: '0.913', oee: '0.621' };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

function metricsOf(policy: Policy) {
  return COMPONENTS.map((component, index) => {
    const reason = fixture.reasons[policy][index];
    const metric = policy === 'reconciled' ? `reconciled_${component}` : component;
    return { metric, value: reason ? null : VALUES[component], numerator: '1', denominator: '1', unit: 'ratio', quality: reason ? 'unavailable' : 'ok', reason, rows: 1, missing: 0 };
  });
}

function oeeEnvelope(url: URL) {
  const policy = (url.searchParams.get('policy') ?? 'operational') as Policy;
  const metrics = metricsOf(policy);
  const groups = fixture.groups.map((key) => ({ key, label: null, metrics, noApprovedPlan: fixture.noPlan }));
  const data = { calculationRunIds: Array.from({ length: 42 }, (_, i) => `run-${i}`), label: policy === 'reconciled' ? 'Reconciled PLA OEE' : 'Operational OEE (ISO 22400)', policy, groupBy: 'unit', groups, total: metrics };
  return { data, asOf: '2026-11-11T19:31:00.000Z', calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: fixture.ratio }, dataQuality: { missingCount: fixture.missing, provisionalCount: 1 }, isProvisional: fixture.provisional[policy] };
}

const card = (policy: Policy) => screen.findByTestId(`pla-oee-${policy}`);
const tilesOf = (element: HTMLElement, policy: Policy) => within(element).getAllByTestId(new RegExp(`^oee-${policy}-(oee|availability|performance|quality)$`));
const query = (link: HTMLElement) => new URLSearchParams((link.getAttribute('href') ?? '').split('?')[1]);

describe('Page 5 — OEE (D12, rulings 1–15)', () => {
  let client: QueryClient;
  let calls: URL[];
  const open = (search = WINDOW) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[`/pla-analytics/oee?${search}`]}>
          <Routes>{PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}</Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  beforeEach(() => {
    Object.assign(fixture, { ratio: 0.98, missing: 3, groups: ['u1', 'u2'], noPlan: false, provisional: { operational: true, reconciled: true }, reasons: { operational: [...NO_REASONS], reconciled: [...NO_REASONS] } });
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      calls.push(url);
      if (url.pathname.endsWith('/reports/oee')) return json(oeeEnvelope(url));
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('one help button per card, none on tiles; the dialog has the card’s own parts, no runs or coverage added', async () => {
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    const reconciled = await card('reconciled');
    // each heading names its basis, so the two cards read apart at a glance (UI review 5.4, pla-sme M7)
    expect(within(operational).getByRole('heading', { level: 2 })).toHaveTextContent(/^OEE · scheduled time$/);
    expect(within(reconciled).getByRole('heading', { level: 2 })).toHaveTextContent(/^Reconciled PLA OEE · capacity ledger$/);
    expect(within(operational).getAllByRole('button', { name: /^About / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: OEE · scheduled time']);
    expect(within(reconciled).getAllByRole('button', { name: /^About / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Reconciled PLA OEE · capacity ledger']);
    for (const tile of tilesOf(operational, 'operational')) expect(within(tile).queryByRole('button')).toBeNull();
    await userEvent.click(within(operational).getByRole('button', { name: 'About this card: OEE · scheduled time' }));
    const dialog = await screen.findByRole('dialog', { name: 'About OEE' });
    // the eyebrow "OEE" would repeat the dialog title (UI review 5.5)
    expect(within(dialog).queryByText('OEE', { selector: 'p' })).toBeNull();
    // owner P01 D4: the card adds no "What it shows" and no runs, policy or coverage to the card's own parts
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['How the figures fit together', 'Figures', 'Where the figures lead', 'Data basis', 'When figures are missing']);
    const basis = within(dialog).getByRole('heading', { level: 3, name: 'Data basis' }).closest('section') as HTMLElement;
    expect(basis).toHaveTextContent('Approved revision, else the open draft (provisional)');
    for (const fact of ['42 calculation runs', 'OEE policy v2', 'as of 11 Nov 23:01']) expect(basis).not.toHaveTextContent(fact);
    expect(dialog).toHaveTextContent('With these figures: OEE 62.1 % · Availability 85 % · Performance 80 % · Quality 91.3 %');
    expect(document.body.textContent).not.toMatch(/ISO 22400|Operational/);
  });

  it('one incomplete note above both cards; "approved" with Approved only', async () => {
    const { unmount } = open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    const notes = screen.getAllByRole('status').filter((element) => element.textContent?.includes('Totals are incomplete'));
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveTextContent('Totals are incomplete: 98 % of periods calculated (3 periods not calculated yet).');
    expect(operational).not.toContainElement(notes[0]);
    expect(screen.getByTestId('pla-oee-reconciled')).not.toContainElement(notes[0]);
    expect(screen.queryByText(/Incomplete data/)).toBeNull();
    expect(document.querySelector('summary')).toBeNull();
    unmount();
    open(`${WINDOW}&approved=1`);
    expect(await screen.findByTestId('snapshot-incomplete')).toHaveTextContent('Totals are incomplete: 98 % of periods approved (3 periods not approved yet).');
    expect(screen.getAllByTestId('snapshot-incomplete')).toHaveLength(1);
  });

  it('no note when coverage is complete', async () => {
    Object.assign(fixture, { ratio: 1, missing: 0 });
    open();
    await within(await card('operational')).findByTestId('oee-operational-units');
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
  });

  it('tile drills keep the scope, on both cards; OEE has none', async () => {
    open();
    for (const policy of ['operational', 'reconciled'] as const) {
      const element = await card(policy);
      await within(element).findByTestId(`oee-${policy}-units`);
      const availability = within(within(element).getByTestId(`oee-${policy}-availability`)).getByRole('link', { name: 'Loss events' });
      expect(availability.getAttribute('href')).toMatch(/^\/pla-analytics\/losses\?/);
      expect(query(availability).get('breakdown')).toBe('loss-events');
      expect(query(availability).get('oee')).toBe('availability');
      expect([query(availability).get('from'), query(availability).get('to'), query(availability).get('units')]).toEqual([FROM, TO, 'u1,u2']);
      expect(query(within(within(element).getByTestId(`oee-${policy}-performance`)).getByRole('link', { name: 'Loss events' })).get('oee')).toBe('performance');
      const quality = within(within(element).getByTestId(`oee-${policy}-quality`)).getByRole('link', { name: 'Dispositions' });
      expect(quality.getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?/);
      expect(query(quality).get('periods')).toBe('quality');
      expect(within(within(element).getByTestId(`oee-${policy}-oee`)).queryByRole('link')).toBeNull();
    }
  });

  it('unit names open that unit\'s loss events', async () => {
    open();
    const table = await within(await card('operational')).findByTestId('oee-operational-units');
    const unit = within(table).getByRole('link', { name: 'Extruder 1' });
    expect(query(unit).get('breakdown')).toBe('loss-events');
    expect(query(unit).get('units')).toBe('u1');
    expect(within(table).getAllByRole('caption', { hidden: true }).map((caption) => caption.textContent)).toEqual(['OEE by unit']);
    // UI review 5.1 (X5 e): a metric never breaks inside its value ("79.9 %" on one line)
    const metricCells = within(table).getAllByRole('cell').filter((cell) => cell.classList.contains('text-right'));
    expect(metricCells.length).toBeGreaterThan(0);
    for (const cell of metricCells) expect(cell).toHaveClass('whitespace-nowrap');
  });

  it('one unit row: no table, tiles stay; a no-plan note moves under the tiles', async () => {
    Object.assign(fixture, { groups: ['u1'] });
    const { unmount } = open(`from=${FROM}&to=${TO}&units=u1`);
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-oee');
    expect(within(operational).queryByTestId('oee-operational-units')).toBeNull();
    expect(tilesOf(operational, 'operational')).toHaveLength(4);
    expect(within(operational).queryByTestId('no-plan')).toBeNull();
    unmount();
    client.clear();
    Object.assign(fixture, { noPlan: true });
    open(`from=${FROM}&to=${TO}&units=u1`);
    const again = await card('operational');
    const note = await within(again).findByTestId('no-plan');
    expect(note).toHaveTextContent(/No approved plan or declared target covers this period · Plans$/);
    const tiles = tilesOf(again, 'operational');
    expect(Boolean(tiles[3].compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(within(again).getAllByTestId('no-plan')).toHaveLength(1);
  });

  it('empty window: one message per card, no tiles', async () => {
    Object.assign(fixture, { groups: [], reasons: { operational: ['no_data', 'no_data', 'no_data', 'no_data'], reconciled: ['no_data', 'no_data', 'no_data', 'no_data'] } });
    open();
    for (const policy of ['operational', 'reconciled'] as const) {
      const element = await card(policy);
      expect(await within(element).findByText('No calculated period in this window.')).toBeInTheDocument();
      expect(within(element).queryAllByTestId(new RegExp(`^oee-${policy}-(oee|availability|performance|quality)$`))).toHaveLength(0);
    }
    expect(screen.queryByText('No groups in this scope.')).toBeNull();
    expect(screen.queryByText(/No data for these dates/)).toBeNull();
  });

  it('a reason shared by the four tiles is said once under them', async () => {
    fixture.reasons.reconciled = ['loss_basis_incomplete', 'loss_basis_incomplete', 'loss_basis_incomplete', 'loss_basis_incomplete'];
    open();
    const reconciled = await card('reconciled');
    await within(reconciled).findByTestId('oee-reconciled-units');
    expect(within(reconciled).getAllByText('Not available: loss basis incomplete.')).toHaveLength(1);
    for (const tile of tilesOf(reconciled, 'reconciled')) {
      expect(within(tile).getByTestId('oee-tile-value').textContent).toBe('—');
      expect(within(tile).getByText('Not available')).toBeInTheDocument();
      expect(tile).not.toHaveTextContent('loss basis incomplete');
    }
    expect(within(await card('operational')).queryByTestId('oee-shared-reason')).toBeNull();
  });

  it('differing reasons are in the tile captions', async () => {
    fixture.reasons.operational = ['input_missing', null, null, 'no_scheduled_time'];
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    expect(within(within(operational).getByTestId('oee-operational-availability')).getByText('Not available: inputs missing')).toBeInTheDocument();
    expect(within(within(operational).getByTestId('oee-operational-oee')).getByText('Not available: no scheduled time')).toBeInTheDocument();
    expect(within(within(operational).getByTestId('oee-operational-quality')).getByTestId('oee-tile-value')).toHaveTextContent('91.3 %');
    expect(within(operational).queryByTestId('oee-shared-reason')).toBeNull();
  });

  it('Provisional per card from its own response; none with Approved only', async () => {
    fixture.provisional = { operational: true, reconciled: false };
    const { unmount } = open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    expect(within(operational).getAllByTestId('provisional-mark')).toHaveLength(1);
    expect(within(await card('reconciled')).queryByTestId('provisional-mark')).toBeNull();
    unmount();
    open(`${WINDOW}&approved=1`);
    await within(await card('operational')).findByTestId('oee-operational-units');
    expect(screen.queryByTestId('provisional-mark')).toBeNull();
  });

  it('operator sees the same cards and drills, no exit link', async () => {
    actAs('operator');
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    expect(within(operational).getAllByRole('link', { name: 'Loss events' })).toHaveLength(2);
    expect(within(await card('reconciled')).getByRole('link', { name: 'Dispositions' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reports & exports' })).toBeNull();
    expect(calls.filter((url) => url.pathname.endsWith('/reports/oee')).map((url) => url.searchParams.get('policy')).sort()).toEqual(['operational', 'reconciled']);
  });
});
