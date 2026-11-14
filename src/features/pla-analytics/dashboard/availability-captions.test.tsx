import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewAnalysis: true }) }));
vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', unitName: (id: string) => id }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: false, isLoading: false }) }));
const kpi = (metric: string, value: string) => ({ metric, value, reason: null, numerator: null, denominator: null });
const ENVELOPE = { isProvisional: false, coverage: { ratio: 1 }, dataQuality: { missingCount: 0, provisionalCount: 0 } };
vi.mock('@/api/v2/queries/reports', async (original) => ({
  ...await original<typeof import('@/api/v2/queries/reports')>(),
  useOeeReport: () => ({ data: { data: { label: 'Operational OEE (ISO 22400)', total: [kpi('oee', '0.924'), kpi('availability', '0.938'), kpi('performance', '0.99'), kpi('quality', '0.99')], groups: [] }, ...ENVELOPE }, isLoading: false, isError: false, error: null, refetch: () => undefined }),
}));
vi.mock('@/features/downtime-analysis/hooks/use-downtime-bundle', () => ({
  useDowntimeBundle: () => ({ data: { data: { summary: [kpi('scheduled_availability', '0.973')], views: [], calculationRunIds: [] }, ...ENVELOPE }, isLoading: false, isError: false, error: null, refetch: () => undefined }),
}));
vi.mock('../charts/oee-trend-chart', () => ({ OeeTrendChart: () => null }));

const { parseScope } = await import('../model/analytics-scope');
const { OeeSection } = await import('./oee-section');
const { DowntimeSection } = await import('./downtime-section');
const { OEE_AVAILABILITY_CAPTION, SCHEDULED_AVAILABILITY_CAPTION } = await import('./availability-captions');

const SCOPE = parseScope(new URLSearchParams('from=2026-10-12T00:00:00.000Z&to=2026-10-19T00:00:00.000Z'), 0);

async function helpText(card: string): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: `About this card: ${card}` }));
  return screen.findByRole('dialog');
}

describe('dashboard: two availabilities, each with its scope caption (QA PLA re-test)', () => {
  it('the OEE availability and the scheduled availability say what they are measured on, in their card helps', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <OeeSection scope={SCOPE} node={{}} />
          <DowntimeSection scope={SCOPE} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const oee = await helpText('OEE');
    expect(within(oee).getByText(OEE_AVAILABILITY_CAPTION)).toBeInTheDocument();
    await userEvent.click(within(oee).getAllByRole('button', { name: 'Close' })[0]);
    const downtime = await helpText('Downtime');
    expect(within(downtime).getByText(SCHEDULED_AVAILABILITY_CAPTION)).toBeInTheDocument();
  });
});
