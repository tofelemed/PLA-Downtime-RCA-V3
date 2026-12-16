import { REPORT_TYPES } from '@/features/pla-analytics/reports/report-catalog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import { actAs } from '@/test/acting-user';
import { plantClockReply } from '@/test/plant-clock-view';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ units: [], unitsLoading: false }) }));
vi.mock('@/features/pla-analytics/reports/reports-header', () => ({ ReportsHeader: () => <h1>Reports</h1> }));
// the Reports filter row now carries the report picker (Reports cleanup, 24 Oct 2026): render only that slot
vi.mock('@/features/pla-analytics/reports/reports-filters', () => ({ ReportsFilters: ({ picker }: { picker: ReactNode }) => <>{picker}</> }));
vi.mock('@/features/pla-analytics/reports/production-report', () => ({ OeeByDay: () => null, DowntimeReasonCard: () => null }));

const { AuditPage } = await import('./audit-page');
const { ReportsV2Page } = await import('@/features/pla-analytics/reports/reports-page');
const FROM = '2026-10-01T00:00:00.000Z';
const TO = '2026-10-08T00:00:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}`;
const workItems = { total: 2, open: 1, overdue: 0, byStatus: [], byPriority: [], createdByDay: [] };
const activity = { timezone: 'Asia/Tehran', rcaCases: workItems, tasks: workItems, audit: { total: 3, byAction: [], byEntityType: [], byDay: [] } };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}

describe('Work summary under Audit Logs', () => {
  let calls: URL[];
  let client: QueryClient;
  const open = (path: string) => render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <Routes>
          <Route path="/audit" element={<AuditPage />} />
          <Route path="/reports" element={<ReportsV2Page />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const request = new URL(url);
      calls.push(request);
      // the Reports page waits for the server plant clock and its production days (Task 1.8b)
      const clock = plantClockReply(request);
      if (clock) return json(clock);
      if (request.pathname.endsWith('/reports/activity-summary')) return json({ data: activity, from: FROM, to: TO, asOf: TO });
      if (request.pathname.endsWith('/audit-logs/summary')) return json({ total: 3, byAction: [{ key: 'UPDATE', count: 3 }], byEntityType: [], byDay: [] });
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('defaults to audit entries and loads work summary only when selected', async () => {
    open(`/audit?${WINDOW}&action=UPDATE&q=extruder`);
    expect(screen.getByRole('link', { name: 'Entries' })).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(calls.some((url) => url.pathname.endsWith('/audit-logs'))).toBe(true));
    expect(calls.some((url) => url.pathname.endsWith('/activity-summary'))).toBe(false);
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Work summary' }));
    expect(await screen.findByText('Investigations')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeInTheDocument();
    expect(within(screen.getByTestId('report-audit-activity')).getByRole('heading', { name: 'Audit activity' })).toBeInTheDocument();
    expect(within(screen.getByTestId('work-kpi-audit-total')).getByTestId('kpi-card-value')).toHaveTextContent('3');
    expect(screen.queryByRole('combobox', { name: 'Action' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument();
    const request = calls.find((url) => url.pathname.endsWith('/activity-summary'));
    expect(request?.searchParams.get('from')).toBe(FROM);
    expect(request?.searchParams.get('to')).toBe(TO);
    expect(request?.searchParams.has('q')).toBe(false);
    expect(request?.searchParams.has('actions')).toBe(false);
    fireEvent.click(screen.getByRole('link', { name: 'Entries' }));
    expect(await screen.findByRole('searchbox', { name: 'Search actions, records and details' })).toHaveValue('extruder');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Action' })).toHaveTextContent('Changed'));
    expect(screen.getByTestId('location').textContent).toContain(`from=${encodeURIComponent(FROM)}`);
  });

  it('opens the summary directly without requesting audit entries', async () => {
    open(`/audit?view=work-summary&${WINDOW}`);
    expect(await screen.findByText('Investigations')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Work summary' })).toHaveAttribute('aria-current', 'page');
    expect(calls.some((url) => url.pathname.includes('/audit-logs'))).toBe(false);
  });

  it('redirects old report activity links, preserving dates and dropping report-only filters', async () => {
    open(`/reports?view=activity&${WINDOW}&units=u1&approved=1`);
    expect(await screen.findByText('Investigations')).toBeInTheDocument();
    const location = screen.getByTestId('location').textContent ?? '';
    expect(location).toMatch(/^\/audit\?view=work-summary/);
    expect(location).toContain(`from=${encodeURIComponent(FROM)}`);
    expect(location).toContain(`to=${encodeURIComponent(TO)}`);
    expect(location).not.toContain('units=');
    expect(location).not.toContain('approved=');
  });

  it('cleanup (25 Oct 2026) and page 63: no description or section captions; the band without labels; charts open on request', async () => {
    open(`/audit?${WINDOW}`);
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Action' })).toHaveTextContent('All actions'));
    expect(screen.queryByText(/Changes, work items and audit activity/)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Period' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Filters' })).toBeNull();
    expect(screen.queryByText(/Activity uses the selected period/)).toBeNull();
    ['Search actions, records and details', 'Action', 'Record'].forEach((name) => expect(screen.queryByText(name, { selector: 'label' })).toBeNull());
    expect(screen.getByRole('searchbox', { name: 'Search actions, records and details' })).toBeInTheDocument();
    // owner 14 Dec 2026: the window is the header's (the link's dates until cleared), no date fields on the page
    expect(within(screen.getByTestId('audit-filters')).queryByLabelText('From')).toBeNull();
    // owner 16 Dec 2026: one card — the total in the Entry list head, Show charts beside Export, the charts inside it
    const card = screen.getByTestId('audit-entries');
    expect(screen.queryByRole('button', { name: 'About this card: Activity' })).toBeNull();
    await waitFor(() => expect(within(card).getByTestId('audit-total')).toHaveTextContent('3 entries'));
    const toggle = within(card).getByRole('button', { name: 'Show charts' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(within(card).getByRole('button', { name: 'Hide charts' })).toHaveAttribute('aria-expanded', 'true');
    expect(within(card).getByTestId('audit-activity')).toBeInTheDocument();
    // page 63 Ask 63.2: the list waits for the period's actions, then asks for the changes
    expect(await within(screen.getByTestId('audit-entries')).findByText('Nothing was recorded for these filters.')).toBeInTheDocument();
  });

  it('work summary: KPI cards, no intro paragraph or total lines; no filter row; the cards link their lists (page 63, owner 16 Dec)', async () => {
    open(`/audit?view=work-summary&${WINDOW}`);
    expect(await screen.findByText('Investigations')).toBeInTheDocument();
    const kpis = screen.getByTestId('work-summary-kpis');
    expect(within(kpis).getAllByTestId('kpi-card-value').map((value) => value.textContent)).toEqual(['2', '1', '0', '2', '1', '0', '3']);
    expect(within(kpis).getAllByRole('link')).toHaveLength(1);
    expect(screen.getByTestId('work-kpi-audit-total')).toHaveAttribute('href', `/audit?from=${encodeURIComponent(FROM)}&to=${encodeURIComponent(TO)}`);
    expect(screen.queryByText(/still open ·/)).toBeNull();
    expect(screen.queryByText(/entries in this period/)).toBeNull();
    expect(screen.queryByText(/Records created on the chosen dates/)).toBeNull();
    expect(screen.getByRole('button', { name: 'About this card: Investigations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /RCA analysis/ })).toHaveAttribute('href', '/rca');
    expect(screen.getByRole('link', { name: 'Tasks' })).toHaveAttribute('href', '/tasks');
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Tasks' }));
    expect(await screen.findByRole('dialog', { name: 'About tasks' })).toHaveTextContent('Overdue: open after its due date');
    expect(within(screen.getByTestId('report-task-summary')).getAllByText('None')).toHaveLength(2);
    expect(screen.queryByLabelText('Search actions, records and details')).toBeNull();
    expect(screen.queryByTestId('audit-filters')).toBeNull();
  });

  it('removes Work summary from Reports while retaining the production reports (Reports opens on type cards, owner 13 Dec)', async () => {
    open(`/reports?${WINDOW}`);
    const landing = await screen.findByTestId('reports-landing');
    for (const type of ['pla', 'downtime', 'reliability', 'management']) expect(within(landing).getByTestId(`report-type-${type}`)).toBeInTheDocument();
    expect(within(landing).getByTestId('open-report-type-pla')).toHaveAttribute('href', expect.stringContaining('/reports/pla'));
    expect(within(landing).queryByText('Work summary')).toBeNull();
    const views = REPORT_TYPES.flatMap((type) => type.views);
    expect(views).toEqual(expect.arrayContaining(['daily', 'reconciliation', 'value', 'exports']));
    expect(views).not.toContain('work-summary');
  });

  it.each(['Operator', 'Engineer', 'viewer'])('keeps summary behind the audit access gate for %s', async (role) => {
    actAs(role);
    open(`/audit?view=work-summary&${WINDOW}`);
    expect(await screen.findByText('Your roles in this plant do not include Audit log.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Work summary' })).not.toBeInTheDocument();
    expect(calls.some((url) => url.pathname.endsWith('/activity-summary'))).toBe(false);
  });

  it.each(['TenantAdmin', 'Manager'])('allows existing audit readers (%s) to open the summary', async (role) => {
    actAs(role);
    open(`/audit?view=work-summary&${WINDOW}`);
    expect(await screen.findByText('Investigations')).toBeInTheDocument();
  });
});
