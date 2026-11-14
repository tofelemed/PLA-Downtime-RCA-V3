import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { stubV2Fetch } from '@/test/v2-fetch';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';

const caps = vi.hoisted(() => ({ canViewAnalysis: true, canViewOperations: true, canViewMoney: true }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => caps }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, unitName: (id: string) => id }) }));
vi.mock('@/features/pla-analytics/hooks/use-production-day-start', () => ({ useProductionDayStart: () => ({ dayStart: '06:00', loading: false }) }));
vi.mock('./report-view-body', () => ({ ReportViewBody: ({ view }: { view: string }) => <div data-testid="shown-view">{view}</div> }));

const { ReportsV2Page } = await import('./reports-page');

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

const open = (search = '') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/reports${search}`]}>
        <Routes>
          <Route path="/reports" element={<><ReportsV2Page /><Location /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const optionsOf = (testId: string) => within(screen.getByTestId(testId)).getAllByRole('option').map((option) => option.textContent);
const params = () => new URLSearchParams(screen.getByTestId('location').textContent ?? '');

beforeEach(() => {
  Object.assign(caps, { canViewAnalysis: true, canViewOperations: true, canViewMoney: true });
  stubV2Fetch(() => undefined);
});
afterEach(() => vi.unstubAllGlobals());

describe('page 40 Reports: header and band (rulings 1–3)', () => {
  it('header: eyebrow "Overview" above h1 "Reports"', () => {
    open();
    expect(screen.getByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    expect(screen.getByText('Overview')).toBeInTheDocument();
  });

  it('band: units, window and revision on line 1; report type and report on line 2; no visible labels', () => {
    open();
    const band = screen.getByRole('group', { name: 'Report scope' });
    expect(within(band).getByTestId('report-units')).toBeInTheDocument();
    expect(within(band).getByTestId('report-revision')).toHaveDisplayValue('Approved only');
    const line2 = within(band).getByRole('group', { name: 'Report' });
    expect(within(line2).getByRole('combobox', { name: 'Report type' })).toHaveAttribute('data-testid', 'report-type');
    expect(within(line2).getByRole('combobox', { name: 'Report' })).toHaveAttribute('data-testid', 'report-view');
    for (const word of ['Report type', 'Revision', 'Period dates']) expect(within(band).queryByText(word, { selector: 'label:not(.sr-only)' })).toBeNull();
  });

  it('default view (Ask 2): Daily production under Production loss (PLA); named views keep their report', () => {
    const { unmount } = open();
    expect(screen.getByTestId('report-type')).toHaveValue('pla');
    expect(screen.getByTestId('report-view')).toHaveDisplayValue('Daily production');
    expect(screen.getByTestId('shown-view')).toHaveTextContent('daily');
    unmount();
    open('?view=production');
    expect(screen.getByTestId('report-view')).toHaveDisplayValue('OEE and downtime');
    expect(screen.getByTestId('shown-view')).toHaveTextContent('production');
  });

  it('changing the type opens its first report and writes ?view=, keeping the other params', () => {
    open('?units=u1&approved=0&view=production');
    fireEvent.change(screen.getByTestId('report-type'), { target: { value: 'pla' } });
    expect(params().get('view')).toBe('daily');
    expect(params().get('units')).toBe('u1');
    expect(params().get('approved')).toBe('0');
    expect(optionsOf('report-view')).toEqual(['Daily production', 'Monthly statement', 'Reconciliation', 'Loss value', 'Rate loss', 'Plan adherence', 'Quality and off-grade', 'Grade transitions']);
    fireEvent.change(screen.getByTestId('report-type'), { target: { value: 'management' } });
    expect(params().get('view')).toBe('scorecard');
    fireEvent.change(screen.getByTestId('report-view'), { target: { value: 'exports' } });
    expect(params().get('view')).toBe('exports');
  });

  it('old links keep their report; an unknown view falls back to Daily production', () => {
    const { unmount } = open('?view=rca');
    expect(screen.getByTestId('report-type')).toHaveValue('reliability');
    unmount();
    open('?view=nonsense');
    expect(screen.getByTestId('shown-view')).toHaveTextContent('daily');
  });

  it('the shift handover and the monthly statement read no window: line 1 drops it (ruling 4)', () => {
    const { unmount } = open('?view=daily');
    expect(screen.getByTestId('pla-window-group')).toBeInTheDocument();
    unmount();
    open('?view=shift');
    expect(screen.queryByTestId('pla-window-group')).toBeNull();
  });

  it('on a phone the band folds into one summary button ending with the report', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    open('?view=daily');
    expect(screen.getByTestId('band-summary')).toHaveTextContent(/All units · .* · Approved only · Daily production$/);
  });
});

describe('page 40 Reports: foot strip and operators (rulings 5, 23; Ask 3)', () => {
  it('the foot strip hands on to the next report of the type; the last report has none', () => {
    const { unmount } = open('?view=daily');
    expect(screen.getByRole('link', { name: 'Next: Monthly statement →' }).getAttribute('href')).toContain('view=monthly');
    unmount();
    open('?view=transitions');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('an operator opens on the Shift handover, the only report offered', () => {
    Object.assign(caps, { canViewAnalysis: false, canViewMoney: false });
    open();
    expect(screen.getByTestId('shown-view')).toHaveTextContent('shift');
    expect(optionsOf('report-type')).toEqual(['Downtime']);
    expect(optionsOf('report-view')).toEqual(['Shift handover']);
  });

  it('any other view tells an operator their roles include only the Shift handover, with its link', () => {
    Object.assign(caps, { canViewAnalysis: false, canViewMoney: false });
    open('?view=daily&units=u1');
    expect(screen.queryByTestId('shown-view')).toBeNull();
    const refusal = screen.getByTestId('reports-shift-only');
    expect(refusal).toHaveTextContent('Your roles in this plant include only the Shift handover.');
    const link = within(refusal).getByRole('link', { name: 'Shift handover' }).getAttribute('href') ?? '';
    expect(link).toContain('view=shift');
    expect(link).toContain('units=u1');
  });
});
