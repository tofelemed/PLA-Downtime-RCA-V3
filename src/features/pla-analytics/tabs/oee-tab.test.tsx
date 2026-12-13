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
  readings: false,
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
  const readings = fixture.readings ? { declaredUnitIds: ['u1'], readingsLabel: 'from declared production' } : {};
  const data = { calculationRunIds: Array.from({ length: 42 }, (_, i) => `run-${i}`), label: policy === 'reconciled' ? 'Reconciled PLA OEE' : 'Operational OEE (ISO 22400)', policy, groupBy: 'unit', groups, total: metrics, ...readings };
  return { data, asOf: '2026-11-11T19:31:00.000Z', calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: fixture.ratio }, dataQuality: { missingCount: fixture.missing, provisionalCount: 1 }, isProvisional: fixture.provisional[policy] };
}

const card = (policy: Policy) => screen.findByTestId(`pla-oee-${policy}`);
const tilesOf = (element: HTMLElement, policy: Policy) => within(element).getAllByTestId(new RegExp(`^oee-${policy}-(oee|availability|performance|quality)$`));
const query = (link: HTMLElement) => new URLSearchParams((link.getAttribute('href') ?? '').split('?')[1]);
const valueOf = (tile: HTMLElement) => within(tile).getByTestId('kpi-card-value').textContent;
const hoverOf = (tile: HTMLElement) => within(tile).getByRole('tooltip', { hidden: true }).textContent;

describe('Page 5 — OEE (D12, rulings 1–15; owner 13 Dec 2026, round 3)', () => {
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
    Object.assign(fixture, { ratio: 0.98, missing: 3, groups: ['u1', 'u2'], noPlan: false, readings: false, provisional: { operational: true, reconciled: true }, reasons: { operational: [...NO_REASONS], reconciled: [...NO_REASONS] } });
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

  it('one help button per card with the formula only; the KPI cards have none', async () => {
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    const reconciled = await card('reconciled');
    // each heading names its basis, so the two cards read apart at a glance (UI review 5.4, pla-sme invariant 9)
    expect(within(operational).getByRole('heading', { level: 2 })).toHaveTextContent(/^OEE · scheduled time$/);
    expect(within(reconciled).getByRole('heading', { level: 2 })).toHaveTextContent(/^Reconciled PLA OEE · capacity ledger$/);
    expect(within(operational).getAllByRole('button', { name: /^About / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: OEE · scheduled time']);
    expect(within(reconciled).getAllByRole('button', { name: /^About / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Reconciled PLA OEE · capacity ledger']);
    for (const tile of tilesOf(operational, 'operational')) expect(within(tile).queryByRole('button')).toBeNull();
    await userEvent.click(within(operational).getByRole('button', { name: 'About this card: OEE · scheduled time' }));
    const dialog = await screen.findByRole('dialog', { name: 'About OEE' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Formula']);
    expect(dialog).toHaveTextContent('OEE = Availability × Performance × Quality');
    for (const fact of ['42 calculation runs', 'With these figures', 'Data basis', 'Loss events']) expect(dialog).not.toHaveTextContent(fact);
    expect(document.body.textContent).not.toMatch(/ISO 22400|Operational/);
  });

  it('KPI cards: label, icon and value; the meaning on hover; no text row under them', async () => {
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    const tiles = tilesOf(operational, 'operational');
    expect(tiles.map((tile) => within(tile).getByText(/^(OEE|Availability|Performance|Quality)$/).textContent)).toEqual(['OEE', 'Availability', 'Performance', 'Quality']);
    expect(tiles.map(valueOf)).toEqual(['62.1 %', '85 %', '80 %', '91.3 %']);
    expect(hoverOf(tiles[1])).toMatch(/^Run time over scheduled time/);
    expect(hoverOf(within(await card('reconciled')).getByTestId('oee-reconciled-oee'))).toBe('Good output over capacity, from the capacity ledger');
    expect(screen.queryByTestId('oee-readings-label')).toBeNull();
    expect(screen.queryByTestId('oee-shared-reason')).toBeNull();
  });

  it('each card has its own "!" with its incomplete totals, no note row above the cards; "approved" with Approved only', async () => {
    const { unmount } = open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    const glyphs = screen.getAllByTestId('snapshot-incomplete');
    expect(glyphs).toHaveLength(2);
    expect(operational).toContainElement(glyphs[0]);
    expect(screen.getByTestId('pla-oee-reconciled')).toContainElement(glyphs[1]);
    expect(glyphs[0]).toHaveAccessibleName('Totals are incomplete: 98 % of periods calculated (3 periods not calculated yet).');
    expect(screen.queryAllByRole('status').filter((element) => element.textContent?.includes('Totals are incomplete'))).toHaveLength(0);
    unmount();
    open(`${WINDOW}&approved=1`);
    expect((await screen.findAllByTestId('snapshot-incomplete'))[0]).toHaveAccessibleName('Totals are incomplete: 98 % of periods approved (3 periods not approved yet).');
  });

  it('no "!" when coverage is complete', async () => {
    Object.assign(fixture, { ratio: 1, missing: 0 });
    open();
    await within(await card('operational')).findByTestId('oee-operational-units');
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
  });

  it('every KPI card opens its rows with the scope: Availability and Performance their loss events, Quality the dispositions, OEE its trend', async () => {
    open();
    for (const policy of ['operational', 'reconciled'] as const) {
      const element = await card(policy);
      await within(element).findByTestId(`oee-${policy}-units`);
      const availability = within(element).getByTestId(`oee-${policy}-availability`);
      expect(availability.tagName).toBe('A');
      expect(availability.getAttribute('href')).toMatch(/^\/pla-analytics\/losses\?/);
      expect(query(availability).get('breakdown')).toBe('loss-events');
      expect(query(availability).get('oee')).toBe('availability');
      expect([query(availability).get('from'), query(availability).get('to'), query(availability).get('units')]).toEqual([FROM, TO, 'u1,u2']);
      expect(query(within(element).getByTestId(`oee-${policy}-performance`)).get('oee')).toBe('performance');
      const quality = within(element).getByTestId(`oee-${policy}-quality`);
      expect(quality.getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?/);
      expect(query(quality).get('periods')).toBe('quality');
      const oee = within(element).getByTestId(`oee-${policy}-oee`);
      expect(oee.getAttribute('href')).toMatch(/^\/pla-analytics\/trends\?/);
      // the default policy is left out of the link, as everywhere in the scope's URL
      expect(query(oee).get('policy')).toBe(policy === 'operational' ? null : policy);
    }
  });

  it('unit rows are clickable as a whole and open that unit\'s loss events', async () => {
    open();
    const table = await within(await card('operational')).findByTestId('oee-operational-units');
    const unit = within(table).getByRole('link', { name: 'Extruder 1' });
    expect(query(unit).get('breakdown')).toBe('loss-events');
    expect(query(unit).get('units')).toBe('u1');
    expect(unit).not.toHaveClass('underline');
    expect(unit.closest('tr')).toHaveClass('cursor-pointer');
    expect(within(table).getAllByRole('caption', { hidden: true }).map((caption) => caption.textContent)).toEqual(['OEE by unit']);
    // UI review 5.1 (X5 e): a metric never breaks inside its value ("79.9 %" on one line)
    const metricCells = within(table).getAllByRole('cell').filter((cell) => cell.classList.contains('text-right'));
    expect(metricCells.length).toBeGreaterThan(0);
    for (const cell of metricCells) expect(cell).toHaveClass('whitespace-nowrap');
  });

  it('one unit row: no table, KPI cards stay; its no-plan notice is a line of the card\'s "!"', async () => {
    Object.assign(fixture, { groups: ['u1'] });
    const { unmount } = open(`from=${FROM}&to=${TO}&units=u1`);
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-oee');
    expect(within(operational).queryByTestId('oee-operational-units')).toBeNull();
    expect(tilesOf(operational, 'operational')).toHaveLength(4);
    expect(within(operational).getByTestId('snapshot-incomplete')).not.toHaveAccessibleName(/No approved plan/);
    unmount();
    client.clear();
    Object.assign(fixture, { noPlan: true });
    open(`from=${FROM}&to=${TO}&units=u1`);
    const again = await card('operational');
    await within(again).findByTestId('oee-operational-oee');
    expect(within(again).getByTestId('card-notices')).toHaveAccessibleName(/^Totals are incomplete: .* No approved plan or declared target covers this period$/);
    expect(within(again).queryByText(/No approved plan/)).toBeNull();
  });

  it('empty window: one message per card, no KPI cards', async () => {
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

  it('a reason shared by the four figures is said once, in the card\'s "!"; each card reads "—" and "Not available" on hover', async () => {
    fixture.reasons.reconciled = ['loss_basis_incomplete', 'loss_basis_incomplete', 'loss_basis_incomplete', 'loss_basis_incomplete'];
    open();
    const reconciled = await card('reconciled');
    await within(reconciled).findByTestId('oee-reconciled-units');
    expect(within(reconciled).getByTestId('card-notices')).toHaveAccessibleName(/Not available: loss basis incomplete\.$/);
    for (const tile of tilesOf(reconciled, 'reconciled')) {
      expect(valueOf(tile)).toBe('—');
      expect(hoverOf(tile)).toMatch(/^Not available · /);
      expect(tile).not.toHaveTextContent('loss basis incomplete');
    }
    expect(within(await card('operational')).queryByTestId('card-notices')).toBeNull();
  });

  it('differing reasons are in each card\'s hover', async () => {
    fixture.reasons.operational = ['input_missing', null, null, 'no_scheduled_time'];
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    expect(hoverOf(within(operational).getByTestId('oee-operational-availability'))).toMatch(/^Not available: inputs missing · Run time/);
    expect(hoverOf(within(operational).getByTestId('oee-operational-oee'))).toMatch(/^Not available: no scheduled time · /);
    expect(valueOf(within(operational).getByTestId('oee-operational-quality'))).toBe('91.3 %');
    expect(within(operational).queryByTestId('card-notices')).toBeNull();
  });

  it('a declared unit in scope: "From declared production" badge on the OEE card only (pla-sme invariant 14)', async () => {
    fixture.readings = true;
    open();
    const operational = await card('operational');
    await within(operational).findByTestId('oee-operational-units');
    const badge = within(operational).getByTestId('oee-readings-label');
    expect(badge).toHaveTextContent(/^From declared production$/);
    expect(badge).toHaveAttribute('title', 'OEE from declared production for Extruder 1 (declares its losses; the losses stay declared).');
    expect(within(await card('reconciled')).queryByTestId('oee-readings-label')).toBeNull();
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
    expect(tilesOf(operational, 'operational').every((tile) => tile.tagName === 'A')).toBe(true);
    expect(within(await card('reconciled')).getByTestId('oee-reconciled-quality')).toHaveAttribute('href');
    expect(screen.queryByRole('link', { name: 'Reports & exports' })).toBeNull();
    expect(calls.filter((url) => url.pathname.endsWith('/reports/oee')).map((url) => url.searchParams.get('policy')).sort()).toEqual(['operational', 'reconciled']);
  });
});
