import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
vi.mock('@/features/pla-analytics/reports/use-declared-capacity', () => ({ useDeclaredCapacity: () => ({ declared: false, loading: false }) }));

const ready = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: () => undefined });
const kpi = { metric: 'x', numerator: null, denominator: null, value: null, unit: 'ratio', quality: 'unavailable', reason: null, rows: 0, missing: 0 };
const envelope = (data: unknown) => ready({ data, isProvisional: true, coverage: { from: '', to: '', ratio: 0.5 } });
const lossWorld = vi.hoisted(() => ({ missing: 0, money: false, valueTree: null as unknown }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', unitName: (id: string) => id }) }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewMoney: lossWorld.money }) }));
vi.mock('./components/report-export-bar', () => ({ ReportExportBar: () => null }));
vi.mock('./daily/event-status-card', () => ({ EventStatusCard: () => null }));
vi.mock('./quality/prime-yield-trend', () => ({ PrimeYieldTrend: () => null }));
vi.mock('@/api/v2/queries/ops-reports', () => ({
  useCodingCompliance: () => envelope({ byCrew: [], byShift: [], calculationRunIds: [] }),
  useRateLoss: () => envelope({ months: [], total: { equivalentDowntime: kpi, performance: kpi }, calculationRunIds: [] }),
  usePlanAdherence: () => envelope({ rows: [], calculationRunIds: [] }),
}));
vi.mock('@/api/v2/queries/pla-analytics', () => ({
  useLossTree: (query: { metric?: string }) => ready({ data: query.metric !== 'qty' && lossWorld.valueTree ? lossWorld.valueTree : { groupBy: 'reason', metric: 'qty', groups: [], totals: [] }, isProvisional: false, coverage: { from: '', to: '', ratio: 0 }, dataQuality: { missingCount: lossWorld.missing, provisionalCount: 0, notes: [] } }),
}));

const { parseScope } = await import('@/features/pla-analytics/model/analytics-scope');
const { ReportChrome } = await import('@/features/pla-analytics/components/report-chrome');
const { CodingComplianceReport } = await import('./compliance/coding-compliance-report');
const { RateLossReport } = await import('./rate/rate-loss-report');
const { PlanAdherenceReport } = await import('./plan/plan-adherence-report');
const { LossBreakdownCards } = await import('./components/loss-breakdown-cards');

const SCOPE = parseScope(new URLSearchParams('from=2026-10-17T02:30:00.000Z&to=2026-10-18T02:30:00.000Z&approved=1'), 0);
const onReports = (node: ReactNode) => render(<MemoryRouter><ReportChrome>{node}</ReportChrome></MemoryRouter>);

/** The card's "?" opens its formula (owner P01 D4); nothing of it is on the card before. */
async function formulaBehindHelp(card: string, line: RegExp) {
  expect(screen.queryByText(line)).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: `About this card: ${card}` }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByRole('heading', { name: 'Formula' })).toBeInTheDocument();
  expect(dialog).toHaveTextContent(line);
  expect(dialog).not.toHaveTextContent(/What it shows|Data basis/);
}

describe('Operating reports: the formula behind the "?", no captions, no Provisional chip', () => {
  it('Coding compliance: "Coding delay = …" is behind the "?" of its card', async () => {
    onReports(<CodingComplianceReport scope={SCOPE} />);
    expect(screen.queryByText('Provisional')).toBeNull();
    await formulaBehindHelp('Coding by crew and shift', /Coding delay = First coding with a reason − Stop end/);
  });

  it('Rate loss: "Equivalent downtime = …" is behind the "?"', async () => {
    onReports(<RateLossReport scope={SCOPE} />);
    await formulaBehindHelp('Running below rate, by month', /Equivalent downtime = Output lost to slowdowns ÷ Reference rate/);
  });

  it('Plan adherence: "Volume adherence = …" is behind the "?"', async () => {
    onReports(<PlanAdherenceReport scope={SCOPE} />);
    await formulaBehindHelp('Plan adherence by grade', /Volume adherence = Σ min\(Actual, Plan\) per day ÷ Σ Plan/);
  });

  it('Loss breakdowns: no loss-lines caption and no "?" (a table of lines needs no formula)', () => {
    onReports(<LossBreakdownCards scope={SCOPE} groupBy="reason" title="Top 5 losses" testId="t" />);
    expect(screen.getByTestId('t-qty')).not.toHaveTextContent(/loss lines of each period|approved revisions only|Provisional/i);
    expect(screen.queryByRole('button', { name: /^About/ })).toBeNull();
  });

  it('Loss breakdowns, approved only with periods left out: "No approved period on these dates yet." (UI review 40.3)', () => {
    lossWorld.missing = 180;
    const { unmount } = render(<MemoryRouter><ReportChrome approvedOnly ownEmpty><LossBreakdownCards scope={SCOPE} groupBy="reason" title="Top 5 losses" testId="t" /></ReportChrome></MemoryRouter>);
    expect(screen.getByTestId('t-qty')).toHaveTextContent('No approved period on these dates yet.');
    expect(screen.queryByText('No loss lines on these dates.')).toBeNull();
    unmount();
    lossWorld.missing = 0;
    render(<MemoryRouter><ReportChrome approvedOnly ownEmpty><LossBreakdownCards scope={SCOPE} groupBy="reason" title="Top 5 losses" testId="t" /></ReportChrome></MemoryRouter>);
    expect(screen.getByTestId('t-qty')).toHaveTextContent('No loss lines on these dates.');
  });

  it('Loss breakdowns, value with no USD amount: the not-valued lines with their reasons, never a legacy IRR line or "No loss lines" (2.8 review fix 1)', () => {
    const line = (key: string, unit: string | null, amount: string | null) => ({ key, label: `${key} name`, unit, amount, share: null, cumulativeShare: null, lines: 1, status: amount === null ? 'unvalued' : 'valued', reasons: amount === null ? ['not_valued'] : [] });
    const total = (unit: string | null, amount: string | null) => ({ unit, amount, lines: 1, groups: 1, status: amount === null ? 'unvalued' : 'valued', reasons: amount === null ? ['not_valued'] : [] });
    lossWorld.money = true;
    lossWorld.valueTree = { groupBy: 'reason', metric: 'margin', groups: [line('R1', 'IRR', '900'), line('R2', null, null)], totals: [total('IRR', '900'), total(null, null)] };
    try {
      onReports(<LossBreakdownCards scope={SCOPE} groupBy="reason" title="Top 5 losses" testId="t" />);
      const card = screen.getByTestId('t-value');
      expect(card).toHaveTextContent('R2 name');
      expect(card).toHaveTextContent('Not valued (no valuation recorded)');
      expect(card).not.toHaveTextContent(/IRR|R1 name|No loss lines/);
    } finally {
      lossWorld.money = false;
      lossWorld.valueTree = null;
    }
  });

  it('Loss breakdowns, value with USD and not-valued lines: both tables, the second headed "Not valued" (P2 fix wave 1)', () => {
    const line = (key: string, unit: string | null, amount: string | null) => ({ key, label: `${key} name`, unit, amount, share: null, cumulativeShare: null, lines: 1, status: amount === null ? 'unvalued' : 'valued', reasons: amount === null ? ['not_valued'] : [] });
    const total = (unit: string | null, amount: string | null) => ({ unit, amount, lines: 1, groups: 1, status: amount === null ? 'unvalued' : 'valued', reasons: amount === null ? ['not_valued'] : [] });
    lossWorld.money = true;
    lossWorld.valueTree = { groupBy: 'reason', metric: 'margin', groups: [line('R1', 'USD', '900'), line('R2', null, null), line('R3', 'IRR', '5')], totals: [total('USD', '900'), total(null, null), total('IRR', '5')] };
    try {
      onReports(<LossBreakdownCards scope={SCOPE} groupBy="reason" title="Top 5 losses" testId="t" />);
      expect(screen.getByTestId('t-value-table')).toHaveTextContent('R1 name');
      const notValued = screen.getByTestId('t-value-table-not-valued');
      expect(notValued).toHaveTextContent('R2 name');
      expect(notValued).toHaveTextContent('Not valued (no valuation recorded)');
      const card = screen.getByTestId('t-value');
      expect(card).toHaveTextContent('Not valued');
      expect(card).not.toHaveTextContent(/IRR|R3 name/);
    } finally {
      lossWorld.money = false;
      lossWorld.valueTree = null;
    }
  });
});
