import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { RcaCauseReportView } from '@/api/v2/types/rca-cause-report';
import { actAs } from '@/test/acting-user';
import { barFigureOf, causeCasesHref, causeReportQuery, filtersFromParams, KIND_LABELS, noticeLinesOf, paramsFromFilters, SORT_LABELS } from './cause-report-model';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CauseReportPage } = await import('./cause-report-page');

const UNIT = '11111111-1111-4111-8111-111111111111';
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const value = (currency: string, amount: string | null) => ({
  currency, amount, valuedLines: amount === null ? 0 : 2, unvaluedLines: amount === null ? 2 : 0, status: amount === null ? 'unvalued' : 'valued',
}) as const;

// the server's order: fewer cases first on purpose, so a client re-sort by cases would be visible
const REPORT: RcaCauseReportView = {
  view: 'contribution_margin',
  basis: 'approved plan lines of the latest approved revision of each period',
  asOf: '2026-10-19T00:00:00Z',
  items: [
    { causeCodeId: 'cc-1', code: 'MIS-01', name: 'Coupling misalignment', active: true, cases: 2, causes: 3, approvedLoss: { lines: 2, values: [value('USD', '1500.5'), value('IRR', '63000000')] } },
    { causeCodeId: 'cc-2', code: 'LUB-02', name: 'Lubrication starvation', active: false, cases: 5, causes: 5, approvedLoss: { lines: 2, values: [value('USD', null), value('IRR', null)] } },
    { causeCodeId: 'cc-3', code: 'OPS-03', name: 'Start-up procedure', active: true, cases: 1, causes: 1, approvedLoss: { lines: 0, values: [] } },
  ],
};

describe('item 1.1 recurring-cause ranking', () => {
  let urls: URL[];
  let report: RcaCauseReportView;
  const renderAt = (path: string, node: ReactNode = <CauseReportPage />) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
      </QueryClientProvider>,
    );

  beforeEach(() => {
    actAs('SuperAdmin', 'u-1');
    vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
    urls = [];
    report = REPORT;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const parsed = new URL(url);
      urls.push(parsed);
      return json(parsed.pathname.endsWith('/reports/rca-causes') ? report : { items: [], nextCursor: null });
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('filters come from the URL with safe defaults; the unit is the header’s; the query names no currency (USD only, owner decision 9)', () => {
    expect(filtersFromParams(new URLSearchParams('kind=bogus&unitId=x&sort=y'))).toEqual({ kind: 'all', sort: 'cases' });
    const chosen = filtersFromParams(new URLSearchParams(`kind=root&unitId=${UNIT}&sort=approvedLoss`));
    expect(paramsFromFilters(chosen)).toEqual({ kind: 'root', sort: 'approvedLoss' });
    expect(causeReportQuery(chosen, UNIT)).toEqual({ kind: 'root', unitId: UNIT, sort: 'approvedLoss' });
    expect(causeReportQuery(filtersFromParams(new URLSearchParams()))).toEqual({ sort: 'cases' });
    expect(causeCasesHref('cc-1')).toBe('/rca?causeCodeId=cc-1');
  });

  it('page 22: the choice and toggle words; the bar figure is the chosen ranking’s server figure; the "!" only for money roles', () => {
    expect(KIND_LABELS.all).toBe('All cause kinds');
    expect(SORT_LABELS.cases).toBe('Investigations');
    expect(REPORT.items.map((item) => barFigureOf(item, 'cases'))).toEqual(['2', '5', '1']);
    expect(REPORT.items.map((item) => barFigureOf(item, 'approvedLoss'))).toEqual(['1500.5', null, null]);
    expect(noticeLinesOf(REPORT.items, true)).toHaveLength(1);
    expect(noticeLinesOf(REPORT.items, false)).toEqual([]);
    expect(noticeLinesOf([REPORT.items[0], REPORT.items[2]], true)).toEqual([]);
  });

  it('shows the rows in the server order with the server figures only, and drills to the cases', async () => {
    renderAt('/reliability/causes?kind=root');
    await screen.findByTestId('cause-report');
    const request = urls.find((url) => url.pathname.endsWith('/v2/reports/rca-causes'));
    expect(request?.searchParams.get('kind')).toBe('root');
    expect(request?.searchParams.has('currency')).toBe(false);
    const links = screen.getAllByTestId('cause-report-cause');
    expect(links.map((link) => link.dataset.code)).toEqual(['MIS-01', 'LUB-02', 'OPS-03']);
    expect(links[0]).toHaveAttribute('href', '/rca?causeCodeId=cc-1');
    const rows = screen.getAllByRole('row').filter((row) => row.closest('tbody'));
    expect(within(rows[1]).getByTestId('cause-report-retired')).toHaveTextContent('Retired');
    expect(within(rows[0]).queryByTestId('cause-report-retired')).toBeNull();
    const losses = screen.getAllByTestId('cause-report-loss');
    expect(losses[0]).toHaveTextContent('1,501');
    expect(losses[0]).not.toHaveTextContent('USD');
    expect(losses[0]).not.toHaveTextContent('IRR');
    expect(losses[1]).toHaveTextContent('Not valued');
    expect(rows[2]).toHaveTextContent('No approved loss');
    // no client total: 8 cases or 9 causes in all are never shown
    expect(screen.queryByText(/\b(8|9)\b/)).toBeNull();
  });

  it('the request names no currency (USD only, owner decision 9); ranking by approved loss is the server sort', async () => {
    renderAt('/reliability/causes?sort=approvedLoss');
    await screen.findByTestId('cause-report');
    expect(screen.getAllByTestId('cause-report-loss')[0]).toHaveTextContent('1,501');
    expect(screen.getByRole('columnheader', { name: 'Approved loss (USD)' })).toBeInTheDocument();
    const request = urls.find((url) => url.pathname.endsWith('/v2/reports/rca-causes'));
    expect(request?.searchParams.get('sort')).toBe('approvedLoss');
    expect(request?.searchParams.has('currency')).toBe(false);
    fireEvent.change(screen.getByLabelText('Cause kind'), { target: { value: 'contributing' } });
    await waitFor(() => expect(urls.some((url) => url.searchParams.get('kind') === 'contributing')).toBe(true));
  });

  it('says so when no investigation names a coded cause', async () => {
    report = { items: [], view: null, basis: null, asOf: '2026-10-19T00:00:00Z' };
    renderAt('/reliability/causes');
    expect(await screen.findByText(/names a cause code of the library yet/)).toBeInTheDocument();
    expect(screen.queryByTestId('cause-report-cause')).toBeNull();
  });

  it('cleanup (page 22): the header names its choice by its options; the notes are in the card help; the currency in the heading', async () => {
    renderAt('/reliability/causes');
    await screen.findByTestId('cause-report');
    expect(screen.queryByText(/The cause codes your investigations name most often/)).toBeNull();
    expect(screen.queryByText(/the top 20 by number of investigations/)).toBeNull();
    expect(screen.queryByText(/Value basis/)).toBeNull();
    expect(screen.queryByTestId('cause-report-count')).toBeNull();
    expect(screen.queryByTestId('cause-report-controls')).toBeNull();
    const choices = screen.getByRole('group', { name: 'Recurring cause choices' });
    expect(within(choices).getByRole('combobox', { name: 'Cause kind' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Units' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Approved loss (USD)' })).toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Top recurring causes' });
    fireEvent.click(within(card).getByRole('button', { name: 'About this card: Top recurring causes' }));
    expect((await screen.findByTestId('cause-report-note')).textContent).toMatch(/top 20 by number of investigations/);
    expect(screen.getByRole('dialog')).toHaveTextContent('Value basis: Contribution margin');
  });

  it('the empty ranking keeps its own message inside the card', async () => {
    report = { items: [], view: null, basis: null, asOf: '2026-10-19T00:00:00Z' };
    renderAt('/reliability/causes');
    await screen.findByText(/names a cause code of the library yet/);
    expect(screen.queryByText('No data for these dates')).toBeNull();
  });
});

