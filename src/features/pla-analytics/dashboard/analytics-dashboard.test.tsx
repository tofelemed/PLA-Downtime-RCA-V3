import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const heading = (name: string) => () => <h2>{name}</h2>;

vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { name: 'Plant A' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('./use-dashboard-scope', () => ({ useDashboardScope: () => ({ key: '7d', label: '7 days', scope: { windowLabel: '7 days' }, node: {}, orgOnly: false }) }));
vi.mock('./dashboard-header', () => ({ DashboardHeader: () => null }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', timezoneIsFallback: false, unitName: () => 'Unit' }) }));
vi.mock('./overview-kpis', () => ({ OverviewKpis: () => <div data-testid="overview-kpis" /> }));
vi.mock('./plan-panel', () => ({ PlanPanel: heading('Plan vs production') }));
vi.mock('./latest-events', () => ({ LatestEvents: heading('Latest loss events') }));

const { AnalyticsDashboard } = await import('./analytics-dashboard');

describe('AnalyticsDashboard', () => {
  it('is the slim overview (owner P01 D1): the KPI cards, then Plan vs production, then Latest loss events', () => {
    render(
      <MemoryRouter>
        <AnalyticsDashboard />
      </MemoryRouter>,
    );
    const root = screen.getByTestId('analytics-dashboard');
    expect(root.firstElementChild).toBe(screen.getByTestId('overview-kpis'));
    const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent);
    expect(headings).toEqual(['Plan vs production', 'Latest loss events']);
  });
});
