import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ChronicSporadicView } from '@/api/v2/types/ops-reports';

const data: ChronicSporadicView = {
  groupBy: 'reason',
  rows: [
    { key: 'r1', label: 'FEED Feeder trips', stops: '40', seconds: '4000', meanSeconds: '100', quadrant: 'chronic' },
    { key: 'r2', label: 'GBX Gearbox', stops: '2', seconds: '36000', meanSeconds: '18000', quadrant: 'sporadic' },
  ],
  truncated: true,
  medianStops: '21',
  medianMeanSeconds: '9050',
  calculationRunIds: [],
};

const asked = vi.hoisted(() => ({ groupBy: [] as string[] }));
vi.mock('../components/report-export-bar', () => ({ ReportExportBar: () => null }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC' }) }));
vi.mock('@/api/v2/queries/ops-reports', () => ({
  useChronicSporadic: (query: { groupBy: string }) => {
    asked.groupBy.push(query.groupBy);
    return { data: { data, isProvisional: false }, isLoading: false, isError: false, error: null, refetch: () => undefined };
  },
}));

const { ChronicSporadicReport } = await import('./chronic-sporadic-report');

const SCOPE = { unitIds: ['u1'], from: '2026-10-01T00:00:00.000Z', to: '2026-10-08T00:00:00.000Z', approvedOnly: true, windowLabel: 'Last 7 days' } as unknown as Parameters<typeof ChronicSporadicReport>[0]['scope'];
const open = (search = '') =>
  render(
    <MemoryRouter initialEntries={[`/reports${search}`]}>
      <ChronicSporadicReport scope={SCOPE} />
    </MemoryRouter>,
  );

describe('ChronicSporadicReport (R7)', () => {
  it('reads its grouping from the band (?groupBy=, page 40 ruling 4) and asks for it', () => {
    open('?groupBy=asset');
    expect(asked.groupBy.at(-1)).toBe('asset');
    expect(screen.queryByRole('combobox', { name: 'Group by' })).toBeNull();
  });

  it('a reason opens its stops with the revision; "Not coded" opens the stops to code (page 40 ruling 15)', () => {
    data.rows.push({ key: null, label: null, stops: '3', seconds: '600', meanSeconds: '200', quadrant: 'minor' });
    open();
    const reason = new URL(screen.getByRole('link', { name: 'FEED Feeder trips' }).getAttribute('href') ?? '', 'http://x');
    expect(reason.searchParams.get('reasons')).toBe('r1');
    expect(reason.searchParams.get('approved')).toBe('1');
    expect(screen.getByRole('link', { name: 'Not coded' }).getAttribute('href')).toContain('coding=uncoded');
    data.rows.pop();
  });

  it('names each cause’s pattern; the medians it is cut at sit behind the card’s ⓘ; the truncation line stays', async () => {
    open();
    expect(screen.getByText('Chronic')).toBeInTheDocument();
    expect(screen.getByText('Sporadic')).toBeInTheDocument();
    expect(screen.queryByTestId('chronic-medians')).toBeNull();
    expect(screen.getByText('Showing the 100 causes with the most downtime.')).toHaveClass('text-xs', 'text-muted-foreground');
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'About Chronic and sporadic losses' })).toHaveFocus();
    expect((await screen.findAllByTestId('chronic-medians'))[0]).toHaveTextContent('Cut at the medians');
  });
});
