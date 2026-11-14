import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const heading = (name: string) => () => <h2>{name}</h2>;

vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { name: 'Plant A' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('./use-dashboard-scope', () => ({ useDashboardScope: () => ({ key: '7d', setKey: vi.fn(), scope: { windowLabel: '7 days' }, node: {}, orgOnly: false }) }));
vi.mock('./dashboard-header', () => ({ DashboardHeader: () => null }));
vi.mock('./dashboard-band', () => ({ DashboardBand: () => null }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', timezoneIsFallback: false, unitName: () => 'Unit' }) }));
vi.mock('./reconciliation-tiles', () => ({ ReconciliationTiles: heading('Reconciliation') }));
vi.mock('./latest-events', () => ({ LatestEvents: heading('Latest loss events') }));
vi.mock('./oee-section', () => ({ OeeSection: heading('OEE') }));
vi.mock('./production-plan-section', () => ({ ProductionPlanSection: heading('Production vs plan') }));
vi.mock('./downtime-section', () => ({ DowntimeSection: heading('Downtime') }));
vi.mock('./reliability-section', () => ({ ReliabilitySection: heading('Asset reliability') }));

const { AnalyticsDashboard } = await import('./analytics-dashboard');

describe('AnalyticsDashboard', () => {
  it('renders each section once, Production vs plan first (page 39 ruling 4)', () => {
    render(
      <MemoryRouter>
        <AnalyticsDashboard />
      </MemoryRouter>,
    );
    const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);
    expect(headings).toEqual(['Production vs plan', 'OEE', 'Downtime', 'Asset reliability', 'Reconciliation', 'Latest loss events']);
  });
});
