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
  it('by default the card says its incomplete data itself, as a "!" after the title with one hover line (owner P01 D4)', () => {
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response}>figures</AnalyticsCard>);
    const glyph = within(screen.getByTestId('card')).getByTestId('snapshot-incomplete');
    expect(glyph).toHaveAccessibleName('Totals are incomplete: 98 % of periods calculated (3 periods not calculated yet).');
    expect(within(screen.getByTestId('card')).getByTestId('card-title-aside')).toContainElement(glyph);
    expect(screen.getByTestId('card')).not.toHaveTextContent(/Totals are incomplete/);
  });

  it('the card’s own "!" glyphs follow the incomplete one, after the title', () => {
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response} titleAside={<span data-testid="own-glyph">!</span>}>figures</AnalyticsCard>);
    const aside = within(screen.getByTestId('card')).getByTestId('card-title-aside');
    expect(aside).toContainElement(screen.getByTestId('snapshot-incomplete'));
    expect(aside).toContainElement(screen.getByTestId('own-glyph'));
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
    expect(badge.previousElementSibling).toContainElement(heading);
    expect(badge.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();
    onPlaPage(<AnalyticsCard title="Loss value" testId="card" query={query} response={response}>figures</AnalyticsCard>);
    expect(screen.queryByTestId('own-badge')).toBeNull();
  });

  it('with titleHidden the Provisional badge stays at the start; the "!" then the actions close the head (owner 14 Dec 2026)', () => {
    onPlaPage(<AnalyticsCard title="Status counts" testId="card" query={query} response={response} titleHidden filters={<select aria-label="Figure" />} actions={<a href="/periods">Periods</a>}>figures</AnalyticsCard>);
    const card = screen.getByTestId('card');
    expect(within(card).getByTestId('card-head-start')).toContainElement(screen.getByTestId('provisional-mark'));
    expect(within(card).getByTestId('card-filters')).toContainElement(screen.getByRole('combobox', { name: 'Figure' }));
    const end = within(card).getByTestId('card-head-end');
    expect(end).toContainElement(screen.getByTestId('snapshot-incomplete'));
    expect(within(end).getByTestId('card-actions')).toContainElement(screen.getByRole('link', { name: 'Periods' }));
  });

  it('the "?" holds the card’s own help only: no "What it shows" from `info` and no data basis (owner P01 D4)', async () => {
    const help = { sections: [{ heading: 'Formula', lines: ['OEE = Availability × Performance × Quality'] }] };
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response} info="What" help={help}>figures</AnalyticsCard>);
    await userEvent.click(screen.getByRole('button', { name: 'About this card: OEE' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Formula']);
    expect(dialog).not.toHaveTextContent(/What it shows|Data basis|calculation runs/);
  });

  it('without help and in the report look, `info` shows no "?" at all', () => {
    onPlaPage(<AnalyticsCard title="OEE" testId="card" query={query} response={response} info="What">figures</AnalyticsCard>);
    expect(screen.queryByRole('button', { name: /About/ })).toBeNull();
  });
});
