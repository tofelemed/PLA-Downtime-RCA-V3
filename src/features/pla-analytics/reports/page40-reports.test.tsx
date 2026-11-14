import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ReportExportBar } from '@/features/ops-reports/components/report-export-bar';
import { ReportExportProvider, ReportExportSlot } from '@/features/ops-reports/components/report-export-slot';
import { DECLARED_NOT_AVAILABLE } from '../model/declared-access';

const world = vi.hoisted(() => ({ declared: false, oeeQueries: [] as unknown[], waterfall: [] as unknown[] }));
vi.mock('./use-declared-capacity', () => ({ useDeclaredCapacity: () => ({ declared: world.declared, loading: false }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', unitName: (id: string) => id }) }));
vi.mock('@/api/v2/queries/reports', async (original) => ({
  ...(await original<object>()),
  useOeeReport: (query: unknown) => {
    world.oeeQueries.push(query);
    return { data: undefined, isLoading: false, isError: false, error: null, refetch: () => undefined };
  },
}));
vi.mock('@/features/display-currency/use-display-currency', () => ({ useDisplayCurrency: () => ({ currency: 'USD' }) }));
vi.mock('@/api/v2/queries/report-exports', () => ({ useCreateReportExport: () => ({ submit: vi.fn(), isPending: false }), downloadReportExport: vi.fn() }));
vi.mock('@/features/pla-analytics/tabs/waterfall-tab', () => ({ WaterfallTab: ({ scope }: { scope: { ledger: string } }) => <div data-testid="waterfall" data-ledger={scope.ledger} /> }));

const { OeeByDay } = await import('./production-report');
const { DailyOeeCard } = await import('@/features/ops-reports/daily/daily-oee-card');
const { ProductionRows } = await import('@/features/ops-reports/daily/production-rows');
const { CapacityUnavailableNote } = await import('./declared-capacity');

const SCOPE = { unitIds: ['u1'], from: '2026-10-14T02:30:00.000Z', to: '2026-11-12T02:30:00.000Z', approvedOnly: true, windowLabel: 'Last 30 days' } as Parameters<typeof OeeByDay>[0]['scope'];
const wrap = (children: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>,
  );

afterEach(() => {
  world.declared = false;
  world.oeeQueries = [];
});

describe('page 40 Reports: capacity figures on a declared plant (owner D22, Ask 1, ruling 21)', () => {
  it('OEE by day and the daily OEE card show page 5 line and ask for no OEE', () => {
    world.declared = true;
    wrap(
      <>
        <OeeByDay scope={SCOPE} />
        <DailyOeeCard scope={SCOPE} />
      </>,
    );
    expect(screen.getAllByText(DECLARED_NOT_AVAILABLE)).toHaveLength(2);
    expect(world.oeeQueries.every((query) => query === null)).toBe(true);
  });

  it('a computed plant asks for the OEE as before', () => {
    wrap(<OeeByDay scope={SCOPE} />);
    expect(world.oeeQueries.some((query) => query !== null)).toBe(true);
    expect(screen.queryByText(DECLARED_NOT_AVAILABLE)).toBeNull();
  });

  it('the production table loses its Capacity column; the line sits once under it', () => {
    const row = { productId: 'p1', productCode: 'HD5218', productName: 'Film', uom: 't', target: null, actual: '10', planAttainment: null, prime: '9', wideSpec: '0', offGrade: '1', primeYield: '0.9', capacity: '20', slices: 1, completeSlices: 1 };
    wrap(
      <>
        <ProductionRows rows={[row] as never} caption="Production by product" withoutCapacity />
        <CapacityUnavailableNote columns="Capacity" />
      </>,
    );
    expect(screen.queryByRole('columnheader', { name: 'Capacity' })).toBeNull();
    expect(screen.getByTestId('capacity-unavailable')).toHaveTextContent(`Capacity · ${DECLARED_NOT_AVAILABLE}`);
    expect(screen.getAllByText('No plan').length).toBe(2);
  });
});

describe('page 40 Reports: the export at the band end (ruling 17)', () => {
  it('a report publishes its export; the band draws PDF and Excel; the body draws none', () => {
    wrap(
      <ReportExportProvider>
        <div data-testid="band-end">
          <ReportExportSlot />
        </div>
        <div data-testid="report-body">
          <ReportExportBar kind="daily" query={{ from: SCOPE.from }} timezone="Asia/Tehran" />
        </div>
      </ReportExportProvider>,
    );
    const end = screen.getByTestId('band-end');
    expect(within(end).getByTestId('report-export-pdf')).toHaveTextContent('PDF');
    expect(within(end).getByTestId('report-export-xlsx')).toHaveTextContent('Excel');
    expect(within(screen.getByTestId('report-body')).queryByRole('button')).toBeNull();
  });

  it('the shift handover exports PDF only', () => {
    wrap(
      <ReportExportProvider>
        <ReportExportSlot />
        <ReportExportBar kind="shift" query={{ localDate: '2026-11-12' }} formats={['pdf']} timezone="Asia/Tehran" />
      </ReportExportProvider>,
    );
    expect(screen.getByTestId('report-export-pdf')).toBeInTheDocument();
    expect(screen.queryByTestId('report-export-xlsx')).toBeNull();
  });
});
