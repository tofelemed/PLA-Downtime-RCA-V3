import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ProductionRowView } from '@/api/v2/types/ops-reports';
vi.mock('@/features/pla-analytics/reports/use-declared-capacity', () => ({ useDeclaredCapacity: () => ({ declared: false, loading: false }) }));

const row: ProductionRowView = {
  key: 'total',
  productId: 'p1',
  productCode: 'HD5218',
  productName: 'Film',
  uom: 't',
  capacity: '3000',
  target: '3000',
  actual: '2550',
  gross: '2600',
  good: '2550',
  prime: '2500',
  wideSpec: '50',
  downgrade: '30',
  transitionOffGrade: '20',
  scrap: '0',
  rework: '0',
  unclassified: null,
  recovered: '0',
  offGrade: '50',
  primeYield: '0.96153846',
  planAttainment: '0.85',
  slices: 3,
  completeSlices: 2,
};

const response = {
  data: { groupBy: 'total', rows: [row], calculationRunIds: ['r1'] },
  isProvisional: false,
  coverage: { from: '', to: '', ratio: 1 },
};
const world = vi.hoisted(() => ({ response: undefined as unknown }));

vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC' }) }));
vi.mock('@/api/v2/queries/ops-reports', () => ({
  useProductionByProduct: () => ({ data: world.response ?? response, isLoading: false, isError: false, error: null, refetch: () => undefined }),
}));

const { ProductionTable } = await import('./production-table');
const { ProductionRows } = await import('./production-rows');

const NO_QUALITY: ProductionRowView = { ...row, prime: null, wideSpec: null, offGrade: null, primeYield: null };
const { viewportMatcher } = await import('@/features/rca/pages/page18-test-render');

const SCOPE = { unitIds: ['u1'], from: '2026-10-17T02:30:00.000Z', to: '2026-10-18T02:30:00.000Z', approvedOnly: true } as Parameters<typeof ProductionTable>[0]['scope'];

describe('ProductionTable (R1)', () => {
  it('shows the server figures per product and marks the row whose actuals are incomplete (page 40 ruling 14)', () => {
    render(<ProductionTable scope={SCOPE} title="Chosen days" testId="t" />);
    expect(screen.getByTestId('production-row')).toHaveTextContent('HD5218 · Film');
    expect(screen.getByText('85 %')).toBeInTheDocument();
    expect(screen.getByTestId('production-incomplete')).toHaveTextContent('Actuals incomplete');
    expect(screen.getByTestId('production-incomplete')).toHaveAttribute('data-tone', 'warning');
    expect(screen.queryByText(/Actuals are incomplete for/)).toBeNull();
  });

  it('reads tonnes in the app’s quantity digits, at most one, trailing zeros dropped (UI review 40.5)', () => {
    render(<ProductionTable scope={SCOPE} title="Chosen days" testId="t" />);
    expect(screen.getByText('2,550')).toBeInTheDocument();
    expect(screen.getAllByText('3,000').length).toBeGreaterThan(0);
    expect(screen.queryByText('2,550.00')).toBeNull();
  });

  it('a product without quality figures reads "Not recorded" in each cell, never a bare dash (UI review 40.6)', () => {
    render(<ProductionRows rows={[NO_QUALITY]} caption="Month to date" />);
    expect(screen.getAllByText('Not recorded')).toHaveLength(4);
    expect(screen.queryByText('—')).toBeNull();
  });

  it('below 640 px the four absent quality parts give way to one "Quality not recorded" (UI review 40.6)', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    render(<ProductionRows rows={[NO_QUALITY, row]} caption="Month to date" />);
    const [absent, recorded] = screen.getAllByTestId('report-stacked');
    expect(absent).toHaveTextContent('Quality not recorded');
    expect(absent).not.toHaveTextContent(/Prime|Wide spec|Off-grade/);
    expect(recorded).toHaveTextContent('Prime 2,500');
    expect(recorded).not.toHaveTextContent('Quality not recorded');
    vi.unstubAllGlobals();
  });

  it('approved only with periods left out: "No approved period on these dates yet." instead of the card’s own words (UI review 40.3)', () => {
    world.response = { ...response, data: { ...response.data, rows: [] }, dataQuality: { missingCount: 180, provisionalCount: 0, notes: [] } };
    render(<ProductionTable scope={SCOPE} title="Chosen days" testId="t" />);
    expect(screen.getByText('No approved period on these dates yet.')).toBeInTheDocument();
    expect(screen.queryByText('No production periods start on these dates.')).toBeNull();
    world.response = undefined;
  });

  it('with every period approved an empty card keeps its own words (UI review 40.3)', () => {
    world.response = { ...response, data: { ...response.data, rows: [] }, dataQuality: { missingCount: 0, provisionalCount: 0, notes: [] } };
    render(<ProductionTable scope={SCOPE} title="Chosen days" testId="t" />);
    expect(screen.getByText('No production periods start on these dates.')).toBeInTheDocument();
    world.response = undefined;
  });
});
