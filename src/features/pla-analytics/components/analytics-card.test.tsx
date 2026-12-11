import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { AnalyticsCard } = await import('./analytics-card');
const { ReportChrome } = await import('./report-chrome');

const SNAPSHOT = { scopeLabel: 'u1 · Last 7 days', timezone: 'Asia/Tehran', timezoneIsFallback: false };
const query = { isLoading: false, isError: false, error: null, data: {}, refetch: () => undefined };
const response = {
  data: { calculationRunIds: ['run-1', 'run-2'] },
  asOf: '2026-11-11T19:31:00.000Z',
  calculationRunId: null,
  policyVersion: 'oee_policy@2',
  scope: { tenantId: 'tenant-a' },
  coverage: { from: '', to: '', ratio: 0.98 },
  dataQuality: { missingCount: 3, provisionalCount: 1 },
  isProvisional: true,
};
const onPlaPage = (node: ReactNode) =>
  render(
    <AnalysisSnapshotContext.Provider value={SNAPSHOT}>
      <ReportChrome approvedOnly={false} ownEmpty>
        {node}
      </ReportChrome>
    </AnalysisSnapshotContext.Provider>,
  );

describe('AnalyticsCard on the PLA pages (page 5 O2 and the Data basis)', () => {
  it('by default the card says its incomplete note itself', () => {
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response}>figures</AnalyticsCard>);
    expect(within(screen.getByTestId('card')).getByTestId('snapshot-incomplete')).toHaveTextContent('98 % of periods calculated (3 periods not calculated yet)');
  });

  it('sharedNote leaves the note to the page and keeps the card\'s own Provisional badge (page 5 rulings 3 and 4)', () => {
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response} sharedNote>figures</AnalyticsCard>);
    const card = screen.getByTestId('card');
    expect(within(card).queryByTestId('snapshot-incomplete')).toBeNull();
    expect(within(card).getAllByTestId('provisional-mark')).toHaveLength(1);
  });

  it('AnalyticsCard badge renders beside the title, before the Provisional mark (page 7 ruling 10); absent by default', () => {
    const { unmount } = onPlaPage(<AnalyticsCard title="Loss value" testId="card" query={query} response={response} badge={<span data-testid="own-badge">Not valued</span>}>figures</AnalyticsCard>);
    const heading = within(screen.getByTestId('card')).getByRole('heading', { level: 2 });
    const badge = screen.getByTestId('own-badge');
    const mark = screen.getByTestId('provisional-mark');
    expect(badge.parentElement).toBe(heading.parentElement);
    expect(badge.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    onPlaPage(<AnalyticsCard title="Loss value" testId="card" query={query} response={response}>figures</AnalyticsCard>);
    expect(screen.queryByTestId('own-badge')).toBeNull();
  });

  it('with titleHidden the Provisional badge opens the right-hand cluster of the header instead of standing alone at the left (UI review 6.3)', () => {
    onPlaPage(<AnalyticsCard title="Status counts" testId="card" query={query} response={response} titleHidden actions={<a href="/periods">Periods</a>}>figures</AnalyticsCard>);
    const actions = within(screen.getByTestId('card')).getByTestId('card-actions');
    expect(actions).toContainElement(screen.getByTestId('provisional-mark'));
    expect(actions).toContainElement(screen.getByRole('link', { name: 'Periods' }));
  });

  it('a help section named "Data basis" receives the runs, policy, coverage and as-of time in its place', async () => {
    const help = { sections: [{ heading: 'Figures', text: 'f' }, { heading: 'Data basis', text: 'Approved revision, else the open draft (provisional).' }, { heading: 'When figures are missing', text: 'm' }] };
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response} info="What" help={help}>figures</AnalyticsCard>);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: OEE' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['What it shows', 'Figures', 'Data basis', 'When figures are missing']);
    const basis = within(dialog).getByRole('heading', { level: 3, name: 'Data basis' }).closest('section') as HTMLElement;
    expect(basis).toHaveTextContent('Approved revision, else the open draft (provisional). 2 calculation runs · Calculation policy v2 · 98 % of periods calculated · as of 11 Nov 23:01.');
  });
});
