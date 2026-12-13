import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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
const plant = vi.hoisted(() => ({ units: [{ id: 'u1' }] as Array<{ id: string }> }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: plant.units, unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
const mode = vi.hoisted(() => ({ isDeclared: false }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: mode.isDeclared, anyDeclared: mode.isDeclared, isDay: mode.isDeclared, isLoading: false }) }));

interface Overdue {
  periodId: string;
  unitId?: string;
  unitName?: string;
  planId: string | null;
  localDate?: string;
  utcStart?: string;
  workflowState?: string;
  revision?: number | null;
  residualState?: string | null;
}
const fixture = vi.hoisted(() => ({ overdue: [] as Overdue[], overdueCount: 0, uncovered: 0, escalated: 0, quantities: [] as Array<{ uom: string | null; measured: string; estimated: string }>, list: [] as unknown[], nextCursor: null as string | null }));
const { PlaAnalyticsPage } = await import('./pla-analytics-page');
const FROM = '2026-10-11T02:30:00.000Z';
const TO = '2026-11-10T02:30:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&window=Last 30 days`;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const envelope = (data: unknown) => ({ data, asOf: TO, calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: 0.98 }, dataQuality: { missingCount: 1, provisionalCount: 1 }, isProvisional: true });
const counts = <T extends string>(entries: Array<[T, number]>, key = 'state') => entries.map(([state, periods]) => ({ [key]: state, periods }));

const row = (over: Overdue) => ({
  unitId: 'u1', unitName: 'HDPE Extruder 1', localDate: '2026-10-18', shiftName: 'A', utcStart: '2026-10-18T02:30:00.000Z', utcEnd: '2026-10-18T10:30:00.000Z',
  workflowState: 'draft', revision: 1, residualState: null, ageSeconds: 1_980_000, sla: null, ...over,
});
const rows = (n: number, planId: string | null = null) => Array.from({ length: n }, (_, i) => ({ periodId: `p${i + 1}`, planId }));
const listRow = (periodId: string, planId: string | null) => ({ periodId, planId, unitId: 'u1', utcStart: '2026-11-09T02:30:00.000Z', utcEnd: '2026-11-09T10:30:00.000Z', localDate: '2026-11-09', shiftName: 'A', workflowState: 'draft', plan: planId ? { residualState: 'balanced' } : null });

function reportData(url: URL): object {
  if (url.pathname.endsWith('/loss-statement')) return { total: { unaccounted: '-12.5', uom: 't' }, incomplete: null, items: [], nextCursor: null };
  if (url.pathname.endsWith('/reconciliation-status')) {
    return {
      asOf: TO, calculationRunIds: ['run-1'], periods: 43, uncoveredPeriods: fixture.uncovered, waitingForData: 2, rejectionEscalated: fixture.escalated, escalated: [],
      workflow: counts([['none', 1], ['draft', 37], ['in_review', 0], ['stale', 0], ['approved', 5]]),
      residual: counts([['balanced', 6], ['within_tolerance', 0], ['unaccounted', 0], ['over_accounted', 0], ['overproduction', 0], ['conflict', 0], ['not_computable', 37]]),
      ages: [{ key: 'not_ended', label: 'Not ended yet', periods: 0 }, { key: '72h_7d', label: '3–7 days', periods: 4 }, { key: 'gt_7d', label: 'Over 7 days', periods: 34 }],
      overdueCount: fixture.overdueCount, overdue: fixture.overdue.map(row),
      sla: { version: 3, submitWithinHours: 12, approveWithinHours: 24, escalations: [], rejectionEscalationCount: 3 },
    };
  }
  return {
    calculationRunIds: ['run-1'], periods: 43, slices: 40, periodsWithoutActuals: 3, lowestCoverage: '0.62', quantities: fixture.quantities,
    qualityStates: [{ state: 'complete', slices: 31 }, { state: 'partial', slices: 7 }, { state: 'missing', slices: 1 }, { state: 'conflict', slices: 1 }],
    coverage: [{ key: 'full', label: '100 %', slices: 30 }, { key: 'high', label: '90–99 %', slices: 6 }, { key: 'partial', label: '50–89 %', slices: 3 }, { key: 'low', label: 'Under 50 %', slices: 0 }, { key: 'unknown', label: 'Not recorded', slices: 1 }],
  };
}

const href = (link: HTMLElement) => link.getAttribute('href') ?? '';
/** The count cells of the rows that open their periods (the whole row is the target, owner P01). */
const activeKeys = (scope: HTMLElement, testId: string) => within(scope).getAllByTestId(testId).filter((cell) => cell.closest('tr')?.getAttribute('tabindex') === '0').map((cell) => cell.getAttribute('data-key'));
const kpiValue = (scope: HTMLElement, testId: string) => within(within(scope).getByTestId(testId)).getByTestId('kpi-card-value');
describe('Page 6 — Reconciliation & data quality (D12, rulings 1–22)', () => {
  let client: QueryClient;
  const open = (path: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>{PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}</Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  const views = () => within(screen.getByRole('navigation', { name: 'Reconciliation & data quality views' }));
  beforeEach(() => {
    plant.units = [{ id: 'u1' }];
    mode.isDeclared = false;
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: null }, { periodId: 'p2', planId: 'plan-a', workflowState: 'stale', revision: 2, residualState: 'unaccounted' }], overdueCount: 2, uncovered: 0, escalated: 0, quantities: [{ uom: 't', measured: '1826.4', estimated: '41.2' }], list: [listRow('l1', 'plan-a'), listRow('l2', null)], nextCursor: null });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname.includes('/reports/')) return json(envelope(reportData(url)));
      if (url.pathname.endsWith('/period-summaries')) return json({ items: fixture.list, nextCursor: fixture.nextCursor, asOf: TO, scope: { tenantId: 'tenant-a' } });
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('1 · the two inspections are a row of views, ?inspection= kept, no "Inspect" select', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    // the first test of the file also loads the lazy page
    await screen.findByTestId('reconciliation-status', {}, { timeout: 5000 });
    const links = views().getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Reconciliation status', 'Actuals quality coverage']);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(href(links[0])).not.toContain('inspection');
    expect(href(links[1])).toContain('inspection=quality');
    expect(screen.queryByLabelText('Inspect')).toBeNull();
  });

  it('2 · switching views closes an open period list', async () => {
    const { unmount } = open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    await screen.findByTestId('pla-period-list');
    expect(href(views().getByRole('link', { name: 'Actuals quality coverage' }))).not.toContain('periods=');
    unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality&periods=draft`);
    await screen.findByTestId('quality-coverage');
    const status = href(views().getByRole('link', { name: 'Reconciliation status' }));
    expect(status).not.toContain('inspection');
    expect(status).not.toContain('periods=');
  });

  it('3 · KPI row (owner P01): label, icon and value, the meaning on hover; cards with rows open them, the others say why not', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const kpis = await screen.findByTestId('reconciliation-kpis');
    expect(within(kpis).getAllByTestId('kpi-card-value')).toHaveLength(5);
    expect(kpiValue(kpis, 'reconciliation-kpi-periods')).toHaveTextContent(/^43$/);
    expect(kpiValue(kpis, 'reconciliation-kpi-approved')).toHaveTextContent(/^5$/);
    expect(kpiValue(kpis, 'reconciliation-kpi-overdue')).toHaveTextContent(/^2$/);
    expect(kpiValue(kpis, 'reconciliation-kpi-waiting')).toHaveTextContent(/^2$/);
    // pla-sme invariant 5: the statement's Unaccounted loss, signed, as sent
    await waitFor(() => expect(kpiValue(kpis, 'reconciliation-kpi-unaccounted')).toHaveTextContent(/[-−]12\.5 t/));
    const unaccounted = new URL(href(within(kpis).getByTestId('reconciliation-kpi-unaccounted')), 'http://x');
    expect([unaccounted.pathname, unaccounted.searchParams.get('series'), unaccounted.searchParams.get('from')]).toEqual(['/pla-analytics/trends', 'residual', FROM]);
    expect(href(within(kpis).getByTestId('reconciliation-kpi-approved'))).toContain('periods=approved');
    expect(href(within(kpis).getByTestId('reconciliation-kpi-overdue'))).toMatch(/#overdue$/);
    for (const id of ['reconciliation-kpi-periods', 'reconciliation-kpi-waiting']) {
      expect(within(kpis).getByTestId(id).tagName).toBe('DIV');
      expect(within(kpis).getByTestId(id)).toHaveTextContent(/No list of its own/);
    }
    const card = screen.getByTestId('pla-reconciliation');
    expect(within(card).getByRole('heading', { level: 2, name: 'Reconciliation status and age' })).toHaveClass('sr-only');
    expect(within(card).queryByTestId('snapshot-incomplete')).toBeNull();
    expect(within(card).getAllByTestId('provisional-mark')).toHaveLength(1);
    expect(within(card).queryByTestId('card-notices')).toBeNull();
  });

  it('3b · the periods no plan covers and the escalations are the status card\'s one "!"', async () => {
    Object.assign(fixture, { uncovered: 12, escalated: 1 });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-reconciliation');
    const glyph = await within(card).findByTestId('card-notices');
    expect(glyph).toHaveAccessibleName('12 periods without an approved plan or declared target are not counted 1 period escalated after repeated rejections');
    expect(card).not.toHaveTextContent('not counted');
  });

  it('4 · count tables: the whole row opens the periods of a non-zero workflow or balance state; zeros and ages stay plain', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const status = await screen.findByTestId('reconciliation-status');
    const headers = within(status).getAllByRole('table').map((table) => within(table).getAllByRole('columnheader').map((header) => header.textContent));
    expect(headers).toEqual([['Workflow', 'Periods'], ['Plan-ledger balance', 'Periods'], ['Age (not approved)', 'Periods']]);
    expect(activeKeys(status, 'workflow-count')).toEqual(['none', 'draft', 'approved']);
    expect(activeKeys(status, 'residual-count')).toEqual(['balanced', 'not_computable']);
    expect(activeKeys(status, 'age-count')).toEqual([]);
    expect(within(status).queryAllByRole('link')).toHaveLength(0);
    expect(within(status).getByText('Draft')).toHaveAttribute('data-tone', 'neutral');
    expect(within(status).getByText('List the 1 period: Not calculated.')).toBeInTheDocument();
    await userEvent.click(within(status).getByText('List the 37 periods: Draft.').closest('tr') as HTMLElement);
    expect(await screen.findByRole('heading', { level: 2, name: 'Periods · Draft' })).toBeInTheDocument();
  });

  it('5 · overdue is its own card; count and truncation in its title', async () => {
    Object.assign(fixture, { overdue: rows(38), overdueCount: 38 });
    const first = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const heading = await screen.findByRole('heading', { level: 2, name: 'Overdue (38)' });
    const card = heading.closest('section') as HTMLElement;
    expect(card).toHaveAttribute('data-testid', 'pla-overdue');
    expect(card.parentElement?.closest('section')).toBeNull();
    expect(within(card).getByRole('button', { name: 'About this card: Overdue (38)' })).toBeInTheDocument();
    first.unmount();
    client.clear();
    Object.assign(fixture, { overdue: rows(50), overdueCount: 120 });
    const cut = open(`/pla-analytics/reconciliation?${WINDOW}`);
    expect(await screen.findByRole('heading', { level: 2, name: 'Overdue (120, the 50 oldest)' })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Listing the');
    cut.unmount();
    client.clear();
    Object.assign(fixture, { overdue: [], overdueCount: 0 });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    expect(await screen.findByText('Nothing overdue.')).toBeInTheDocument();
    expect(within(screen.getByTestId('pla-overdue')).queryByRole('table')).toBeNull();
  });

  it('6 · overdue rows: the whole row opens the period page, no link in a cell; badges for state and Unaccounted (owner P01)', async () => {
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: 'plan-a' }, { periodId: 'p2', planId: 'plan-a', workflowState: 'stale', revision: 2, residualState: 'unaccounted' }] });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-overdue');
    await within(card).findAllByTestId('overdue-period');
    // identity and lateness read together (UI review 6.7)
    expect(within(card).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Period', 'Age', 'State', 'Revision', 'Unaccounted']);
    expect(within(within(card).getByRole('table')).queryAllByRole('link')).toHaveLength(0);
    const period = within(card).getAllByTestId('overdue-period').find((cell) => cell.getAttribute('data-period-id') === 'p2') as HTMLElement;
    expect(period).toHaveAttribute('data-href', '/plans/plan-a/periods/p2');
    const [draftRow, staleRow] = within(card).getAllByRole('row').slice(1);
    const draft = within(draftRow).getByText('Draft');
    expect(draft).toHaveAttribute('data-tone', 'neutral');
    // one value per cell (owner 13 Dec): the revision has its own column while some row is past the first
    expect(within(draftRow).getAllByRole('cell')[3]).toHaveTextContent(/^1$/);
    // the count says "Not computable"; the rows it opens say it too, not "—" (UI review 6.5)
    const unknown = within(draftRow).getByText('Not computable');
    expect(unknown).toHaveAttribute('data-tone', 'neutral');
    const stale = within(staleRow).getByText('In review (inputs changed)');
    expect(stale).toHaveAttribute('data-tone', 'warning');
    expect(stale.querySelector('svg')).not.toBeNull();
    expect(within(staleRow).getAllByRole('cell')[3]).toHaveTextContent(/^2$/);
    expect(staleRow).not.toHaveTextContent('revision');
    const residual = within(staleRow).getByText('Unaccounted');
    expect(residual).toHaveAttribute('data-tone', 'danger');
    expect(residual.querySelector('svg')).not.toBeNull();
  });

  it('7 · no plan said once when no row has a plan, per row otherwise', async () => {
    Object.assign(fixture, { overdue: rows(3) });
    const all = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-overdue');
    await within(card).findAllByTestId('overdue-period');
    const notes = within(card).getAllByTestId('no-plan');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveAccessibleName('No approved plan covers these periods');
    expect(notes[0].closest('table')).toBeNull();
    expect(within(card).queryByText('no plan')).toBeNull();
    // owner 8 Dec 2026: each period opens its own page /periods/:id
    expect(within(card).getAllByTestId('overdue-period').map((cell) => cell.getAttribute('data-href'))).toEqual(['/periods/p1', '/periods/p2', '/periods/p3']);
    all.unmount();
    client.clear();
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: null }, { periodId: 'p2', planId: 'plan-a' }] });
    const mixed = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const rowsOf = (await within(await screen.findByTestId('pla-overdue')).findAllByRole('row')).slice(1);
    expect(within(rowsOf[0]).getByTestId('no-plan')).toHaveAccessibleName('No approved plan covers this period');
    expect(within(rowsOf[1]).queryByTestId('no-plan')).toBeNull();
    mixed.unmount();
    client.clear();
    actAs('operator');
    Object.assign(fixture, { overdue: rows(2) });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const note = await within(await screen.findByTestId('pla-overdue')).findByTestId('no-plan');
    expect(note).toHaveAccessibleName('No approved plan covers these periods');
  });

  it('bento (owner 13 Dec): the counts beside the overdue list; the period list fills its card', async () => {
    Object.assign(fixture, { overdue: rows(3), overdueCount: 3 });
    const overdue = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-overdue');
    await within(card).findAllByTestId('overdue-period');
    const bento = screen.getByTestId('reconciliation-bento');
    expect(bento).toHaveClass('lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]');
    expect(bento).toContainElement(screen.getByTestId('pla-reconciliation'));
    expect(bento).toContainElement(card);
    expect(within(card).getByRole('table').closest('.max-w-4xl')).toBeNull();
    overdue.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    await screen.findAllByTestId('period-list-row');
    expect(within(screen.getByTestId('pla-period-list')).getByRole('table').closest('.max-w-4xl')).toBeNull();
  });

  it('8 · Unit column only with several units', async () => {
    const one = open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    await screen.findAllByTestId('period-list-row');
    expect(within(screen.getByTestId('pla-period-list')).queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    one.unmount();
    plant.units = [{ id: 'u1' }, { id: 'u2' }];
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: null }, { periodId: 'p2', planId: null, unitId: 'u2', unitName: 'EXT-Line2 with a long name' }] });
    const several = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-overdue');
    await within(card).findAllByTestId('overdue-period');
    expect(within(card).getAllByRole('columnheader')[0]).toHaveTextContent('Unit');
    // UI review 6.2: the unit keeps one line, cut with its full name in the title
    const unit = within(card).getByText('EXT-Line2 with a long name');
    expect(unit).toHaveClass('truncate');
    expect(unit).toHaveAttribute('title', 'EXT-Line2 with a long name');
    expect(unit.closest('td')).toHaveClass('whitespace-nowrap');
    several.unmount();
    client.clear();
    fixture.list = [listRow('l1', 'plan-a'), { ...listRow('l2', null), unitId: 'u2' }];
    open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    await screen.findAllByTestId('period-list-row');
    expect(within(screen.getByTestId('pla-period-list')).getAllByRole('columnheader')[0]).toHaveTextContent('Unit');
  });

  it('6.1 · every listed row on one unit of several: no Unit column, the unit named once in the title', async () => {
    plant.units = [{ id: 'u1' }, { id: 'u2' }];
    const overdue = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const heading = await screen.findByRole('heading', { level: 2, name: 'Overdue (2) · HDPE Extruder 1' });
    const card = heading.closest('section') as HTMLElement;
    await within(card).findAllByTestId('overdue-period');
    expect(within(card).queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    overdue.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    await screen.findAllByTestId('period-list-row');
    const list = screen.getByTestId('pla-period-list');
    expect(within(list).queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    expect(within(list).getByRole('heading', { level: 2 })).toHaveTextContent(/^Periods · Draft · u1$/);
    // a period with no plan: "Not computable" in Unaccounted, as the count says (UI review 6.5)
    expect(within(list).getAllByText('Not computable').length).toBeGreaterThan(0);
  });

  it('6.6 · ages in short units; the count rows are plain text, no underlined links', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const status = await screen.findByTestId('reconciliation-status');
    const ages = within(status).getByRole('table', { name: 'Age (not approved)' });
    expect(within(ages).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual(['Not ended yet', '3–7 d', 'Over 7 d']);
    expect(within(status).getAllByTestId('age-count').map((cell) => cell.textContent)).toEqual(['0', '4', '34']);
    for (const cell of within(status).getAllByTestId('workflow-count')) expect(cell.closest('[class*="underline"]')).toBeNull();
  });

  it('9 · periods read "18 Oct A · 06:00"; the year only across a year', async () => {
    const plain = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const periods = await within(await screen.findByTestId('pla-overdue')).findAllByTestId('overdue-period');
    expect(periods[0]).toHaveTextContent(/^18 Oct A · 06:00$/);
    plain.unmount();
    client.clear();
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: null, localDate: '2025-12-18', utcStart: '2025-12-18T02:30:00.000Z' }], overdueCount: 1 });
    open('/pla-analytics/reconciliation?from=2025-12-20T02:30:00.000Z&to=2026-01-10T02:30:00.000Z');
    const crossed = await within(await screen.findByTestId('pla-overdue')).findAllByTestId('overdue-period');
    expect(crossed[0]).toHaveTextContent(/^18 Dec 2025 A · 06:00$/);
  });

  it('10 · help per card: the formula and one rule (owner P01 D4)', async () => {
    Object.assign(fixture, { overdue: rows(50), overdueCount: 120 });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    await screen.findByTestId('reconciliation-status');
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Reconciliation status and age' }));
    // the card title is hidden: the dialog names what the reader sees, in sentence case (batch B1 check)
    const status = await screen.findByRole('dialog', { name: 'About the reconciliation status' });
    expect(within(status).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Formula', 'Rule']);
    for (const words of ['current revision', '43 periods']) expect(status).toHaveTextContent(words);
    expect(status.textContent).not.toMatch(/ISO 22400|Data basis|server/);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Overdue (120, the 50 oldest)' }));
    const overdue = await screen.findByRole('dialog', { name: 'About Overdue' });
    expect(within(overdue).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Formula', 'Rule']);
    for (const words of ['12 h', '24 h', 'waiting for data is not counted']) expect(overdue).toHaveTextContent(words);
    expect(overdue.textContent).not.toMatch(/ISO 22400/);
  });

  it('11 · actuals quality: KPI row, then one card of three tables; the unit is a column, the note says approved', async () => {
    Object.assign(fixture, { quantities: [{ uom: 't', measured: '1826.4', estimated: '41.2' }, { uom: 'm³', measured: '12', estimated: '0' }, { uom: null, measured: '3', estimated: '1' }] });
    const first = open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    const card = await screen.findByTestId('pla-quality');
    const figures = await within(card).findByTestId('quality-coverage');
    expect(within(card).getByRole('heading', { level: 2, name: 'Actuals quality coverage' })).toHaveClass('sr-only');
    const kpis = screen.getByTestId('quality-kpis');
    expect(['quality-kpi-periods', 'quality-kpi-without-actuals', 'quality-kpi-slices', 'quality-kpi-lowest'].map((id) => kpiValue(kpis, id).textContent)).toEqual(['43', '3', '40', '62 %']);
    const tables = within(figures).getAllByRole('table');
    expect(tables.map((table) => within(table).getAllByRole('columnheader').map((header) => header.textContent))).toEqual([['Quality state', 'Product parts'], ['Coverage', 'Product parts'], ['Output unit', 'Measured', 'Estimated']]);
    expect(within(figures).getAllByTestId('quality-output-uom').map((cell) => cell.textContent)).toEqual(['t', 'm³', 'unit unknown']);
    expect(within(within(tables[2]).getAllByRole('row')[1]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['t', '1,826.4', '41.2']);
    expect(within(figures).getAllByTestId('quality-state').map((chip) => chip.getAttribute('data-key'))).toEqual(['complete', 'partial', 'missing', 'conflict']);
    expect(within(figures).getAllByTestId('coverage-band')).toHaveLength(5);
    expect(within(figures).queryAllByRole('row').filter((row) => row.getAttribute('tabindex') === '0')).toHaveLength(0);
    first.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality&approved=1`);
    expect(await screen.findByTestId('snapshot-incomplete')).toHaveAccessibleName('Totals are incomplete: 98 % of periods approved (1 period not approved yet).');
  });

  it('12 · every quality KPI opens every period\'s Actuals & quality; the "?" is the formula and the rule', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}&units=u1&inspection=quality`);
    const card = await screen.findByTestId('pla-quality');
    await within(card).findByTestId('quality-coverage');
    const kpis = screen.getByTestId('quality-kpis');
    const drills = within(kpis).getAllByRole('link');
    expect(drills).toHaveLength(4);
    const target = new URL(href(drills[0]), 'http://x');
    expect(target.pathname).toBe('/pla-analytics/reconciliation');
    expect(target.searchParams.get('periods')).toBe('quality');
    expect([target.searchParams.get('from'), target.searchParams.get('to'), target.searchParams.get('units')]).toEqual([FROM, TO, 'u1']);
    expect(within(card).queryByRole('link')).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: 'About this card: Actuals quality coverage' }));
    const dialog = await screen.findByRole('dialog', { name: 'About actuals quality coverage' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Formula', 'Rule']);
    expect(dialog).toHaveTextContent('the same 40 product parts');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(drills[0]);
    const list = await screen.findByTestId('pla-period-list');
    expect(within(list).getByRole('heading', { level: 2 })).toHaveTextContent('Periods · Actuals & quality');
    expect((await within(list).findAllByTestId('period-list-row')).map((row) => row.getAttribute('data-href'))).toEqual(['/plans/plan-a/periods/l1/actuals', '/periods/l2/actuals']);
  });

  it('13 · period list: no "?", the back action in the filter row, Show more kept, whole rows open the period', async () => {
    Object.assign(fixture, { list: Array.from({ length: 20 }, (_, i) => listRow(`l${i}`, 'plan-a')), nextCursor: 'c1' });
    open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    const list = await screen.findByTestId('pla-period-list');
    expect(within(list).queryByRole('button', { name: /^About this card/ })).toBeNull();
    const back = await screen.findByTestId('period-list-back');
    expect(list).not.toContainElement(back);
    expect(href(back)).not.toContain('periods=');
    expect(await within(list).findByRole('button', { name: /Show more/ })).toBeInTheDocument();
    expect(within(list).getAllByTestId('period-list-row')[0]).toHaveTextContent(/^9 Nov A · 06:00$/);
    expect(within(within(list).getByRole('table')).queryAllByRole('link')).toHaveLength(0);
    expect(within(list).getAllByTestId('period-list-row')[0].closest('tr')).toHaveAttribute('tabindex', '0');
  });

  it('14 · no foot strip and no "Next" link on either view (owner 9 Dec 2026)', async () => {
    const first = open(`/pla-analytics/reconciliation?${WINDOW}`);
    await screen.findByTestId('reconciliation-status');
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    first.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    await screen.findByTestId('pla-quality');
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  it('15 · operator: same cards and drills, no exit link', async () => {
    actAs('operator');
    Object.assign(fixture, { overdue: [{ periodId: 'p2', planId: 'plan-a' }], overdueCount: 1 });
    const status = open(`/pla-analytics/reconciliation?${WINDOW}`);
    await screen.findByTestId('reconciliation-status');
    expect(screen.queryByRole('link', { name: 'Reports & exports' })).toBeNull();
    expect(activeKeys(await screen.findByTestId('reconciliation-status'), 'workflow-count').length).toBeGreaterThan(0);
    expect(await screen.findByTestId('overdue-period')).toHaveAttribute('data-href', '/plans/plan-a/periods/p2');
    status.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    const card = await screen.findByTestId('pla-quality');
    await within(card).findByTestId('quality-coverage');
    expect(screen.getByTestId('quality-kpi-periods').tagName).toBe('A');
  });
});
