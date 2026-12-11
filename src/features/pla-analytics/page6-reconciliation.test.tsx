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
const fixture = vi.hoisted(() => ({ overdue: [] as Overdue[], overdueCount: 0, quantities: [] as Array<{ uom: string | null; measured: string; estimated: string }>, list: [] as unknown[], nextCursor: null as string | null }));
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
  if (url.pathname.endsWith('/reconciliation-status')) {
    return {
      asOf: TO, calculationRunIds: ['run-1'], periods: 43, waitingForData: 0, rejectionEscalated: 0, escalated: [],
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
const nextLink = () => within(screen.getByTestId('pla-foot-strip')).queryByRole('link', { name: /^Next: / });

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
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: null }, { periodId: 'p2', planId: 'plan-a', workflowState: 'stale', revision: 2, residualState: 'unaccounted' }], overdueCount: 2, quantities: [{ uom: 't', measured: '1826.4', estimated: '41.2' }], list: [listRow('l1', 'plan-a'), listRow('l2', null)], nextCursor: null });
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
    await screen.findByTestId('reconciliation-status');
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
    expect(href(nextLink() as HTMLElement)).not.toContain('periods=');
    expect(href(nextLink() as HTMLElement)).toContain('inspection=quality');
    unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality&periods=draft`);
    await screen.findByTestId('quality-coverage');
    const status = href(views().getByRole('link', { name: 'Reconciliation status' }));
    expect(status).not.toContain('inspection');
    expect(status).not.toContain('periods=');
  });

  it('3 · status card: title for screen readers, the period count on the first row, no incomplete note', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-reconciliation');
    await within(card).findByTestId('reconciliation-status');
    expect(within(card).getByRole('heading', { level: 2, name: 'Reconciliation status and age' })).toHaveClass('sr-only');
    expect(within(card).getByText('Workflow (43 periods)')).toBeVisible();
    expect(within(card).queryByTestId('snapshot-incomplete')).toBeNull();
    expect(within(card).getAllByTestId('provisional-mark')).toHaveLength(1);
  });

  it('4 · count chips: links only for non-zero workflow and Unaccounted counts, names kept', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const status = await screen.findByTestId('reconciliation-status');
    expect(within(status).getAllByTestId('workflow-count-link').map((link) => link.getAttribute('data-key'))).toEqual(['none', 'draft', 'approved']);
    expect(within(status).getAllByTestId('residual-count-link').map((link) => link.getAttribute('data-key'))).toEqual(['balanced', 'not_computable']);
    for (const chip of within(status).getAllByTestId('age-count')) expect(chip.closest('a')).toBeNull();
    for (const chip of within(status).getAllByTestId('held-count')) expect(chip.closest('a')).toBeNull();
    expect(within(status).getByRole('link', { name: 'List the 37 periods: Draft' })).toBeInTheDocument();
    expect(within(status).getByRole('link', { name: 'List the 1 period: Not calculated' })).toBeInTheDocument();
    await userEvent.click(within(status).getByRole('link', { name: 'List the 37 periods: Draft' }));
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

  it('6 · overdue rows: the period opens its page; no link column; badges for state and Unaccounted', async () => {
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: 'plan-a' }, { periodId: 'p2', planId: 'plan-a', workflowState: 'stale', revision: 2, residualState: 'unaccounted' }] });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-overdue');
    await within(card).findAllByTestId('overdue-link');
    // identity and lateness read together (UI review 6.7)
    expect(within(card).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Period', 'Age', 'State', 'Unaccounted']);
    const link = within(card).getAllByTestId('overdue-link').find((a) => a.getAttribute('data-period-id') === 'p2') as HTMLElement;
    expect(link).toHaveAttribute('href', '/plans/plan-a/periods/p2');
    const [draftRow, staleRow] = within(card).getAllByRole('row').slice(1);
    const draft = within(draftRow).getByText('Draft');
    expect(draft).toHaveAttribute('data-tone', 'neutral');
    expect(draftRow).not.toHaveTextContent('revision');
    // the count says "Not computable"; the rows it opens say it too, not "—" (UI review 6.5)
    const unknown = within(draftRow).getByText('Not computable');
    expect(unknown).toHaveAttribute('data-tone', 'neutral');
    const stale = within(staleRow).getByText('In review (inputs changed)');
    expect(stale).toHaveAttribute('data-tone', 'warning');
    expect(stale.querySelector('svg')).not.toBeNull();
    expect(staleRow).toHaveTextContent('· revision 2');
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
    expect(notes[0]).toHaveTextContent(/No approved plan covers these periods · Plans$/);
    expect(notes[0].closest('table')).toBeNull();
    expect(within(card).queryByText('no plan')).toBeNull();
    // owner 8 Dec 2026: each period links to its own page /periods/:id
    expect(within(card).queryAllByTestId('overdue-link').map((link) => link.getAttribute('href'))).toEqual(['/periods/p1', '/periods/p2', '/periods/p3']);
    all.unmount();
    client.clear();
    Object.assign(fixture, { overdue: [{ periodId: 'p1', planId: null }, { periodId: 'p2', planId: 'plan-a' }] });
    const mixed = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const rowsOf = (await within(await screen.findByTestId('pla-overdue')).findAllByRole('row')).slice(1);
    expect(within(rowsOf[0]).getByTestId('no-plan')).toHaveTextContent('No approved plan covers this period');
    expect(within(rowsOf[1]).queryByTestId('no-plan')).toBeNull();
    mixed.unmount();
    client.clear();
    actAs('operator');
    Object.assign(fixture, { overdue: rows(2) });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const note = await within(await screen.findByTestId('pla-overdue')).findByTestId('no-plan');
    expect(note).toHaveTextContent(/^No approved plan covers these periods$/);
  });

  it('the overdue and period lists keep a readable width, so Age sits near Period on a wide screen (batch B1 check)', async () => {
    Object.assign(fixture, { overdue: rows(3), overdueCount: 3 });
    const overdue = open(`/pla-analytics/reconciliation?${WINDOW}`);
    const card = await screen.findByTestId('pla-overdue');
    await within(card).findAllByTestId('overdue-period');
    expect(within(card).getByRole('table').closest('.max-w-4xl')).not.toBeNull();
    overdue.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    await screen.findAllByTestId('period-list-row');
    expect(within(screen.getByTestId('pla-period-list')).getByRole('table').closest('.max-w-4xl')).not.toBeNull();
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

  it('6.4 and 6.6 · linked counts are underlined, tall enough to tap on a phone; ages in short units', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    const status = await screen.findByTestId('reconciliation-status');
    for (const link of within(status).getAllByTestId('workflow-count-link')) expect(link).toHaveClass('underline', 'min-h-8', 'sm:min-h-0');
    expect(within(status).getAllByTestId('age-count').map((chip) => chip.textContent)).toEqual(['Not ended yet: 0', '3–7 d: 4', 'Over 7 d: 34']);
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

  it('10 · help per card: sections and basis', async () => {
    Object.assign(fixture, { overdue: rows(50), overdueCount: 120 });
    open(`/pla-analytics/reconciliation?${WINDOW}`);
    await screen.findByTestId('reconciliation-status');
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Reconciliation status and age' }));
    // the card title is hidden: the dialog names what the reader sees, in sentence case (batch B1 check)
    const status = await screen.findByRole('dialog', { name: 'About the reconciliation status' });
    expect(within(status).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'When figures are missing', 'Data basis']);
    for (const words of ['current revision', 'plan-ledger', '43 periods', 'Age, Held up']) expect(status).toHaveTextContent(words);
    expect(status).toHaveTextContent(/no list/i);
    expect(within(status).getByRole('heading', { level: 3, name: 'Data basis' }).closest('section')).toHaveTextContent(/98 % of periods calculated/);
    expect(status.textContent).not.toMatch(/ISO 22400/);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Overdue (120, the 50 oldest)' }));
    const overdue = await screen.findByRole('dialog', { name: 'About Overdue' });
    for (const words of ['12 h', '24 h', 'waiting for data is not counted', 'SLA policy version 3', '50 oldest']) expect(overdue).toHaveTextContent(words);
    expect(overdue.textContent).not.toMatch(/ISO 22400/);
  });

  it('11 · actuals quality: title for screen readers, rows, unit in the label, note says approved', async () => {
    Object.assign(fixture, { quantities: [{ uom: 't', measured: '1826.4', estimated: '41.2' }, { uom: 'm³', measured: '12', estimated: '0' }, { uom: null, measured: '3', estimated: '1' }] });
    const first = open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    const card = await screen.findByTestId('pla-quality');
    const figures = await within(card).findByTestId('quality-coverage');
    expect(within(card).getByRole('heading', { level: 2, name: 'Actuals quality coverage' })).toHaveClass('sr-only');
    for (const words of ['Periods (43)', 'Without actuals: 3', 'Quality state (40 product parts)', 'Lowest coverage', 'Output (t)', 'Output (m³)', 'Output (unit unknown)']) expect(within(figures).getByText(words)).toBeInTheDocument();
    expect(within(figures).getByText('Lowest coverage').parentElement).toHaveTextContent('62 %');
    const output = within(figures).getByText('Output (t)').parentElement as HTMLElement;
    expect(output).toHaveTextContent('Measured 1,826.40 · Estimated 41.20');
    expect(output.textContent).not.toMatch(/\d t/);
    expect(within(figures).getAllByTestId('quality-state').map((chip) => chip.getAttribute('data-key'))).toEqual(['complete', 'partial', 'missing', 'conflict']);
    expect(within(figures).getAllByTestId('coverage-band')).toHaveLength(5);
    first.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality&approved=1`);
    expect(await screen.findByTestId('snapshot-incomplete')).toHaveTextContent('Totals are incomplete: 98 % of periods approved (1 period not approved yet).');
  });

  it('12 · actuals quality drills to every period\'s Actuals & quality', async () => {
    open(`/pla-analytics/reconciliation?${WINDOW}&units=u1&inspection=quality`);
    const card = await screen.findByTestId('pla-quality');
    await within(card).findByTestId('quality-coverage');
    const drill = within(card).getByRole('link', { name: 'Periods' });
    const target = new URL(href(drill), 'http://x');
    expect(target.pathname).toBe('/pla-analytics/reconciliation');
    expect(target.searchParams.get('periods')).toBe('quality');
    expect([target.searchParams.get('from'), target.searchParams.get('to'), target.searchParams.get('units')]).toEqual([FROM, TO, 'u1']);
    await userEvent.click(within(card).getByRole('button', { name: 'About this card: Actuals quality coverage' }));
    expect(await screen.findByRole('dialog', { name: 'About actuals quality coverage' })).toHaveTextContent('not the share of periods calculated');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(drill);
    const list = await screen.findByTestId('pla-period-list');
    expect(within(list).getByRole('heading', { level: 2 })).toHaveTextContent('Periods · Actuals & quality');
    expect((await within(list).findAllByTestId('period-list-link')).map(href)).toEqual(['/plans/plan-a/periods/l1/actuals', '/periods/l2/actuals']);
  });

  it('13 · period list: help instead of ⓘ, back link kept, Show more kept', async () => {
    Object.assign(fixture, { list: Array.from({ length: 20 }, (_, i) => listRow(`l${i}`, 'plan-a')), nextCursor: 'c1' });
    open(`/pla-analytics/reconciliation?${WINDOW}&periods=draft`);
    const list = await screen.findByTestId('pla-period-list');
    expect(within(list).getByRole('button', { name: 'About this card: Periods · Draft' })).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: 'About Periods · Draft' })).toBeNull();
    expect(href(within(list).getByTestId('period-list-back'))).not.toContain('periods=');
    expect(await within(list).findByRole('button', { name: /Show more/ })).toBeInTheDocument();
    expect(within(list).getAllByTestId('period-list-row')[0]).toHaveTextContent(/^9 Nov A · 06:00$/);
  });

  it('14 · the foot strip steps the views, then the next tab of the role', async () => {
    const first = open(`/pla-analytics/reconciliation?${WINDOW}`);
    await screen.findByTestId('reconciliation-status');
    expect(nextLink()).toHaveTextContent('Next: Actuals quality coverage →');
    first.unmount();
    const money = open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    await screen.findByTestId('pla-quality');
    expect(nextLink()).toHaveTextContent('Next: Loss valuation →');
    expect(href(nextLink() as HTMLElement)).toMatch(/^\/pla-analytics\/valuation/);
    money.unmount();
    actAs('operator');
    mode.isDeclared = true;
    const declared = open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    await screen.findByTestId('pla-quality');
    expect(nextLink()).toBeNull();
    declared.unmount();
    mode.isDeclared = false;
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    await screen.findByTestId('pla-quality');
    expect(nextLink()).toHaveTextContent('Next: Capacity gap →');
  });

  it('15 · operator: same cards and drills, no exit link', async () => {
    actAs('operator');
    Object.assign(fixture, { overdue: [{ periodId: 'p2', planId: 'plan-a' }], overdueCount: 1 });
    const status = open(`/pla-analytics/reconciliation?${WINDOW}`);
    await screen.findByTestId('reconciliation-status');
    expect(screen.queryByRole('link', { name: 'Reports & exports' })).toBeNull();
    expect(screen.getAllByTestId('workflow-count-link').length).toBeGreaterThan(0);
    expect(await screen.findByTestId('overdue-link')).toHaveAttribute('href', '/plans/plan-a/periods/p2');
    status.unmount();
    open(`/pla-analytics/reconciliation?${WINDOW}&inspection=quality`);
    const card = await screen.findByTestId('pla-quality');
    expect(within(card).getByRole('link', { name: 'Periods' })).toBeInTheDocument();
  });
});
