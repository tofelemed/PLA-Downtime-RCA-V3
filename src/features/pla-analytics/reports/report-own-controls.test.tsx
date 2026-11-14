import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { stubV2Fetch } from '@/test/v2-fetch';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';
import type { AnalyticsScope } from '../model/analytics-scope';

const world = vi.hoisted(() => ({ months: [] as string[] }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewAnalysis: true, canViewOperations: true, canViewMoney: true }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, unitName: (id: string) => id }) }));
vi.mock('@/features/pla-analytics/hooks/use-production-day-start', () => ({ useProductionDayStart: () => ({ dayStart: '06:00', loading: false }) }));
vi.mock('@/features/downtime-analysis/model/use-shift-options', () => ({ useShiftOptions: () => [{ value: 'A', label: 'A' }, { value: 'B', label: 'B' }] }));
vi.mock('@/api/v2/queries/month-close', () => ({
  useMonthClose: (month: string) => {
    world.months.push(month);
    const key = month === 'current' ? '1405-08' : month;
    return { data: { monthKey: key, calendar: 'persian', nextMonthKey: '1405-09', previousMonthKey: '1405-07', deadlines: { timezone: 'Asia/Tehran' } }, isLoading: false, isError: false, error: null };
  },
}));

/** The report body reads the report's own controls from the URL, as each report does. */
vi.mock('./report-view-body', async () => {
  const own = await import('./use-report-own-params');
  function Probe({ scope, dayStart }: { scope: AnalyticsScope; dayStart: string }) {
    const chronic = own.useChronicGroup();
    const month = own.useStatementMonth();
    const handover = own.useHandoverChoice(scope, dayStart);
    return <output data-testid="probe">{`${chronic.groupBy}|${month.month}|${handover.localDate}|${handover.shiftName}`}</output>;
  }
  return { ReportViewBody: Probe };
});

const { ReportsV2Page } = await import('./reports-page');

function Location() {
  const location = useLocation();
  const type = useNavigationType();
  return <output data-testid="location" data-type={type}>{location.search}</output>;
}

const WINDOW = 'from=2026-11-01T02:30:00.000Z&to=2026-11-13T02:30:00.000Z&window=dates';
const open = (search: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/reports?${WINDOW}&${search}`]}>
        <Routes>
          <Route path="/reports" element={<><ReportsV2Page /><Location /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const params = () => new URLSearchParams(screen.getByTestId('location').textContent ?? '');
const probe = () => (screen.getByTestId('probe').textContent ?? '').split('|');
const line2 = () => within(screen.getByRole('group', { name: 'Report scope' })).getByRole('group', { name: 'Report' });

beforeEach(() => {
  world.months = [];
  stubV2Fetch(() => undefined);
});
afterEach(() => vi.unstubAllGlobals());

describe('page 40 Reports: each report’s own controls in the band and the URL (ruling 4, T5)', () => {
  it('Chronic vs sporadic: "Group by" reads "By reason" on line 2; "By asset" writes ?groupBy=asset in place', () => {
    open('view=chronic');
    const group = within(line2()).getByRole('combobox', { name: 'Group by' });
    expect(group).toHaveDisplayValue('By reason');
    expect(probe()[0]).toBe('reason');
    fireEvent.change(group, { target: { value: 'asset' } });
    expect(params().get('groupBy')).toBe('asset');
    expect(screen.getByTestId('location')).toHaveAttribute('data-type', 'REPLACE');
    expect(probe()[0]).toBe('asset');
    expect(params().get('view')).toBe('chronic');
  });

  it('Shift handover: "Plant date" and "Shift" on line 2, no window; defaults to the window’s last production day and the first shift', () => {
    open('view=shift');
    expect(within(line2()).getByRole('textbox', { name: 'Plant date' })).toBeInTheDocument();
    expect(within(line2()).getByRole('combobox', { name: 'Shift' })).toHaveDisplayValue('A');
    expect(screen.queryByTestId('pla-window-group')).toBeNull();
    expect(probe().slice(2)).toEqual(['2026-11-12', 'A']);
  });

  it('Shift handover: ?date= and ?shift= are read; choosing a shift writes ?shift= in place', () => {
    open('view=shift&date=2026-11-10&shift=B');
    expect(probe().slice(2)).toEqual(['2026-11-10', 'B']);
    fireEvent.change(within(line2()).getByRole('combobox', { name: 'Shift' }), { target: { value: 'A' } });
    expect(params().get('shift')).toBe('A');
    expect(params().get('date')).toBe('2026-11-10');
    expect(screen.getByTestId('location')).toHaveAttribute('data-type', 'REPLACE');
  });

  it('Monthly statement: the month field with ‹ newer and › older on line 2, no window; ?month= is read and written in place', () => {
    const { unmount } = open('view=monthly');
    expect(within(line2()).getByTestId('month-nav')).toBeInTheDocument();
    expect(screen.queryByTestId('pla-window-group')).toBeNull();
    expect(probe()[1]).toBe('current');
    unmount();
    open('view=monthly&month=1405-06');
    expect(world.months).toContain('1405-06');
    expect(probe()[1]).toBe('1405-06');
    fireEvent.click(within(line2()).getByRole('button', { name: /^Older month/ }));
    expect(params().get('month')).toBe('1405-07');
    expect(screen.getByTestId('location')).toHaveAttribute('data-type', 'REPLACE');
  });

  it('an unreadable ?month= or ?groupBy= keeps the old defaults', () => {
    open('view=monthly&month=soon&groupBy=line');
    expect(probe().slice(0, 2)).toEqual(['reason', 'current']);
  });

  it('a report without own controls adds none to the band', () => {
    open('view=daily');
    expect(within(line2()).queryByRole('combobox', { name: 'Group by' })).toBeNull();
    expect(within(line2()).queryByRole('textbox', { name: 'Plant date' })).toBeNull();
    expect(within(line2()).queryByTestId('month-nav')).toBeNull();
  });

  it('on a phone the summary names the shift report’s date and shift, not the window', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    open('view=shift&date=2026-11-10&shift=B');
    expect(screen.getByTestId('band-summary')).toHaveTextContent(/All units · Approved only · 10 Nov · B · Shift handover$/);
  });
});
