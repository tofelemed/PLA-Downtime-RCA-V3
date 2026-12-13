import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { stubV2Fetch } from '@/test/v2-fetch';

const caps = vi.hoisted(() => ({ canViewAnalysis: true, canViewOperations: true, canViewMoney: true }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => caps }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, unitName: (id: string) => id }) }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, loading: false }) }));
vi.mock('./report-view-body', () => ({ ReportViewBody: ({ view }: { view: string }) => <div data-testid="shown-view">{view}</div> }));

const { ReportsV2Page } = await import('./reports-page');

function Location() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

const open = (path = '/reports') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/reports" element={<><ReportsV2Page /><Location /></>} />
          <Route path="/reports/:type" element={<><ReportsV2Page /><Location /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const optionsOf = (testId: string) => within(screen.getByTestId(testId)).getAllByRole('option').map((option) => option.textContent);
const location = () => new URL(screen.getByTestId('location').textContent ?? '', 'http://x');

beforeEach(() => {
  Object.assign(caps, { canViewAnalysis: true, canViewOperations: true, canViewMoney: true });
  stubV2Fetch(() => undefined);
});
afterEach(() => vi.unstubAllGlobals());

describe('Reports landing (owner 13 Dec 2026)', () => {
  it('four report type cards, each opening its own page, under the title Reports (owner 13 Dec)', () => {
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Reports' })).not.toHaveClass('sr-only');
    for (const [key, label] of [['pla', 'Production loss (PLA)'], ['downtime', 'Downtime'], ['reliability', 'Reliability & RCA'], ['management', 'Management']]) {
      const card = screen.getByTestId(`report-type-${key}`);
      expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent(label);
      expect(within(card).getByTestId(`open-report-type-${key}`)).toHaveAttribute('href', `/reports/${key}`);
    }
    expect(within(screen.getByTestId('report-type-pla')).getByRole('link', { name: 'Loss value' })).toHaveAttribute('href', '/reports/pla?view=value');
  });

  it('an operator sees the Downtime card alone, with the Shift handover', () => {
    Object.assign(caps, { canViewAnalysis: false, canViewMoney: false });
    open();
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Downtime']);
    expect(screen.getByRole('link', { name: 'Shift handover' })).toHaveAttribute('href', '/reports/downtime?view=shift');
  });

  it('an older link naming a report opens it on its type page, the other parameters kept', () => {
    open('/reports?view=production&units=u1&approved=0');
    expect(location().pathname).toBe('/reports/downtime');
    expect(location().searchParams.get('view')).toBe('production');
    expect(location().searchParams.get('units')).toBe('u1');
    expect(screen.getByTestId('shown-view')).toHaveTextContent('production');
  });
});

describe('Report type page (owner 13 Dec 2026)', () => {
  it('header: "Reports" as the parent link, the type as the title', () => {
    open('/reports/pla');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/reports');
    expect(screen.getByRole('heading', { level: 1, name: 'Production loss (PLA)' })).toBeInTheDocument();
    expect(screen.queryByText('Overview')).toBeNull();
  });

  it('filters: units, the type’s reports and approved only; no dates (the header’s custom range), no report type select, no window presets', () => {
    open('/reports/pla');
    const row = screen.getByRole('group', { name: 'Report filters' });
    expect(within(row).getByTestId('report-units')).toBeInTheDocument();
    expect(within(row).getByTestId('report-revision')).toHaveDisplayValue('Approved only');
    expect(optionsOf('report-view')).toEqual(['Daily production', 'Monthly statement', 'Reconciliation', 'Loss value', 'Rate loss', 'Plan adherence', 'Quality and off-grade', 'Grade transitions']);
    expect(within(row).queryByTestId('report-from')).toBeNull();
    expect(within(row).queryByTestId('report-to')).toBeNull();
    expect(within(row).queryByTestId('report-range')).toBeNull();
    expect(screen.queryByTestId('report-type')).toBeNull();
    expect(screen.queryByTestId('pla-window-group')).toBeNull();
    expect(screen.getByTestId('shown-view')).toHaveTextContent('daily');
  });

  it('choosing a report writes ?view=, keeping the other parameters', () => {
    open('/reports/management?units=u1&approved=0');
    expect(screen.getByTestId('shown-view')).toHaveTextContent('scorecard');
    fireEvent.change(screen.getByTestId('report-view'), { target: { value: 'exports' } });
    expect(location().searchParams.get('view')).toBe('exports');
    expect(location().searchParams.get('units')).toBe('u1');
    expect(location().searchParams.get('approved')).toBe('0');
  });

  it('a view of another type falls back to the type’s first report', () => {
    open('/reports/reliability?view=daily');
    expect(screen.getByTestId('shown-view')).toHaveTextContent('reliability');
  });

  it('the shift handover and the monthly statement read no date range (ruling 4): no "Clear dates ×" even with a link’s dates', () => {
    const { unmount } = open('/reports/downtime?view=shift&window=dates&from=2026-10-01&to=2026-10-08');
    expect(screen.queryByTestId('report-custom-clear')).toBeNull();
    unmount();
    open('/reports/pla?view=monthly&window=dates&from=2026-10-01&to=2026-10-08');
    expect(screen.queryByTestId('report-custom-clear')).toBeNull();
  });

  it('the header window applies until a link brings its own dates; "Clear dates ×" drops them', () => {
    const { unmount } = open('/reports/pla');
    expect(screen.queryByTestId('report-custom-clear')).toBeNull();
    expect(location().searchParams.get('from')).toBeNull();
    unmount();
    open('/reports/pla?window=dates&from=2026-10-01&to=2026-10-08&units=u1');
    expect(screen.getByTestId('report-custom-clear')).toHaveTextContent('Clear dates');
    fireEvent.click(screen.getByTestId('report-custom-clear'));
    expect(location().searchParams.get('from')).toBeNull();
    expect(location().searchParams.get('window')).toBeNull();
    expect(location().searchParams.get('units')).toBe('u1');
  });

  it('a type the reader may not open goes back to the cards; an unknown type too', () => {
    Object.assign(caps, { canViewAnalysis: false, canViewMoney: false });
    const { unmount } = open('/reports/pla');
    expect(location().pathname).toBe('/reports');
    unmount();
    Object.assign(caps, { canViewAnalysis: true });
    open('/reports/nonsense');
    expect(location().pathname).toBe('/reports');
  });

  it('no report has a foot strip or a "Next" link (owner 9 Dec 2026)', () => {
    open('/reports/pla?view=transitions');
    expect(screen.queryByTestId('reports-foot')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });
});
