import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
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
const { ReportChrome } = await import('@/features/pla-analytics/components/report-chrome');

const SCOPE = { unitIds: ['u1'], from: '2026-10-01T00:00:00.000Z', to: '2026-10-08T00:00:00.000Z', approvedOnly: true, windowLabel: 'Last 7 days' } as unknown as Parameters<typeof ChronicSporadicReport>[0]['scope'];
/** Where a row click led. */
function Where() {
  const location = useLocation();
  return <span data-testid="where">{`${location.pathname}${location.search}`}</span>;
}
const open = (search = '') =>
  render(
    <MemoryRouter initialEntries={[`/reports${search}`]}>
      <ReportChrome approvedOnly ownEmpty>
        <ChronicSporadicReport scope={SCOPE} />
      </ReportChrome>
      <Where />
    </MemoryRouter>,
  );
const where = () => new URL(screen.getByTestId('where').textContent ?? '', 'http://x');

describe('ChronicSporadicReport (R7)', () => {
  it('reads its grouping from the band (?groupBy=, page 40 ruling 4) and asks for it', () => {
    open('?groupBy=asset');
    expect(asked.groupBy.at(-1)).toBe('asset');
    expect(screen.queryByRole('combobox', { name: 'Group by' })).toBeNull();
  });

  it('a reason row opens its stops with the revision; "Not coded" opens the stops to code; no link in a cell (ruling 15, owner P01)', () => {
    data.rows.push({ key: null, label: null, stops: '3', seconds: '600', meanSeconds: '200', quadrant: 'minor' });
    open();
    const card = screen.getByTestId('chronic-sporadic');
    expect(within(card).queryByRole('link', { name: 'FEED Feeder trips' })).toBeNull();
    fireEvent.click(screen.getByText('FEED Feeder trips'));
    expect(where().searchParams.get('reasons')).toBe('r1');
    expect(where().searchParams.get('approved')).toBe('1');
    fireEvent.click(screen.getByText('Not coded'));
    expect(where().searchParams.get('coding')).toBe('uncoded');
    data.rows.pop();
  });

  it('names each cause’s pattern; the medians it is cut at sit in the card’s "?" formula; a cut list is the card’s "!" (owner P01)', async () => {
    open();
    expect(screen.getByText('Chronic')).toBeInTheDocument();
    expect(screen.getByText('Sporadic')).toBeInTheDocument();
    expect(screen.queryByTestId('chronic-medians')).toBeNull();
    expect(screen.getByTestId('chronic-truncated')).toHaveAccessibleName('Showing the 100 causes with the most downtime.');
    expect(screen.queryByText('Showing the 100 causes with the most downtime.')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Chronic and sporadic losses' }));
    expect(await screen.findByTestId('chronic-medians')).toHaveTextContent(/^Medians: 21(\.0)? stops · mean stop/);
  });
});
