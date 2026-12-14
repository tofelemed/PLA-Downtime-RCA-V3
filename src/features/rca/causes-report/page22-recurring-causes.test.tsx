import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { RcaCauseReportView } from '@/api/v2/types/rca-cause-report';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
const plant = vi.hoisted(() => ({ selection: null as null | { unit?: { id: string } } }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: plant.selection }) }));

interface MockPoint { name: string; figure: string }
/** Recharts drawn as one button per bar (jsdom has no layout), each calling the bar's onClick with its point. */
vi.mock('recharts', async () => {
  const { Children, cloneElement, isValidElement } = await import('react');
  const Pass = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
  const Empty = () => null;
  return {
    ResponsiveContainer: Pass,
    BarChart: ({ data, children }: { data: MockPoint[]; children?: ReactNode }) => (
      <div>{Children.map(children, (child) => (isValidElement(child) ? cloneElement(child as ReactElement<{ data?: MockPoint[] }>, { data }) : child))}</div>
    ),
    Bar: ({ data = [], onClick }: { data?: MockPoint[]; onClick: (point: { payload: MockPoint }) => void }) => (
      <div data-testid="cause-bar-list">
        {data.map((point) => (
          <button key={point.name} type="button" data-testid="cause-bar" data-figure={point.figure} onClick={() => onClick({ payload: point })}>
            {point.name}
          </button>
        ))}
      </div>
    ),
    CartesianGrid: Empty,
    XAxis: Empty,
    YAxis: Empty,
    Tooltip: Empty,
  };
});

const { CauseReportPage } = await import('./cause-report-page');

const value = (currency: string, amount: string | null) => ({
  currency, amount, valuedLines: amount === null ? 0 : 2, unvaluedLines: amount === null ? 2 : 0, status: amount === null ? 'unvalued' : 'valued',
}) as const;

/** Page 22 fixture: MIS-01 2 investigations · 3 causes · 1,500.50 USD; LUB-02 retired · 5 · 5 · not valued; OPS-03 · 1 · 1 · no approved loss. */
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

let report: RcaCauseReportView;
let reply: (call: V2Call) => Response | undefined;
let calls: V2Call[];

function RcaList() {
  const location = useLocation();
  return <p data-testid="rca-list">{location.search}</p>;
}

const renderPage = (path = '/reliability/causes') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/reliability/causes" element={<CauseReportPage />} />
          <Route path="/rca" element={<RcaList />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const loaded = async (path?: string) => {
  renderPage(path);
  return screen.findByTestId('cause-report');
};
const card = () => screen.getByRole('region', { name: 'Top recurring causes' });
const choices = () => within(screen.getByRole('banner')).getByRole('group', { name: 'Recurring cause choices' });
const reportCalls = () => calls.filter((call) => call.url.pathname.endsWith('/reports/rca-causes'));
const bodyRows = () => screen.getAllByRole('row').filter((row) => row.closest('tbody'));

beforeEach(() => {
  actAs('SuperAdmin', 'u-1');
  plant.selection = null;
  report = REPORT;
  reply = (call) => {
    if (call.url.pathname.endsWith('/reports/rca-causes')) return jsonResponse(200, report);
    if (call.url.pathname.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'EXT1', name: 'Extruder1' }]));
    return undefined;
  };
  calls = stubV2Fetch((call) => reply(call));
});
afterEach(() => vi.unstubAllGlobals());

describe('page 22: header choices and rank toggle (owner 14 Dec 2026, as Bad actors; rulings 22.1, 22.2)', () => {
  it('header: eyebrow "Reliability", the title, the cause kind top right named by its options; no band, no tab row, no foot strip', async () => {
    await loaded();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Reliability')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Recurring causes' })).toBeInTheDocument();
    const kind = within(choices()).getByRole('combobox', { name: 'Cause kind' }) as HTMLSelectElement;
    expect(Array.from(kind.options).map((option) => option.textContent)).toEqual(['All cause kinds', 'Root causes', 'Direct causes', 'Contributing causes']);
    for (const label of Array.from(choices().querySelectorAll('label'))) expect(label).toHaveClass('sr-only');
    expect(screen.queryByRole('group', { name: 'Reliability scope' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Units' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Reliability analysis pages' })).toBeNull();
    expect(screen.queryByTestId('reliability-foot-strip')).toBeNull();
    fireEvent.change(kind, { target: { value: 'contributing' } });
    await waitFor(() => expect(reportCalls().some((call) => call.url.searchParams.get('kind') === 'contributing')).toBe(true));
  });

  it('the header unit drives the request (owner P03 D3); without one every unit; an old unitId in the address is not read', async () => {
    const view = renderPage('/reliability/causes?unitId=11111111-1111-4111-8111-111111111111');
    await screen.findByTestId('cause-report');
    expect(reportCalls().every((call) => !call.url.searchParams.has('unitId'))).toBe(true);
    view.unmount();
    plant.selection = { unit: { id: 'u-ext' } };
    await loaded();
    expect(reportCalls().some((call) => call.url.searchParams.get('unitId') === 'u-ext')).toBe(true);
  });

  it('filter race: the cause kind and the rank chosen before the router shows the first (a transition) both reach the request', async () => {
    await loaded();
    act(() => {
      fireEvent.change(within(choices()).getByRole('combobox', { name: 'Cause kind' }), { target: { value: 'contributing' } });
      fireEvent.click(within(within(card()).getByRole('group', { name: 'Rank by' })).getByRole('radio', { name: 'Approved loss' }));
    });
    const both = (call: V2Call) => call.url.searchParams.get('kind') === 'contributing' && call.url.searchParams.get('sort') === 'approvedLoss';
    await waitFor(() => expect(reportCalls().some(both)).toBe(true));
  });

  it('filter race review: a cause kind, the rank, then every cause kind again in one transition asks for every kind', async () => {
    await loaded();
    const kind = within(choices()).getByRole('combobox', { name: 'Cause kind' });
    act(() => {
      fireEvent.change(kind, { target: { value: 'contributing' } });
      fireEvent.click(within(within(card()).getByRole('group', { name: 'Rank by' })).getByRole('radio', { name: 'Approved loss' }));
      fireEvent.change(kind, { target: { value: 'all' } });
    });
    const back = (call: V2Call) => !call.url.searchParams.has('kind') && call.url.searchParams.get('sort') === 'approvedLoss';
    await waitFor(() => expect(reportCalls().some(back)).toBe(true));
  });

  it('card head: the rank toggle Investigations (checked) · Approved loss → sort=approvedLoss, and the scope line', async () => {
    await loaded();
    const toggle = within(card()).getByRole('group', { name: 'Rank by' });
    expect(within(toggle).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['Investigations', 'Approved loss']);
    expect(within(toggle).getByRole('radio', { name: 'Investigations' })).toHaveAttribute('aria-checked', 'true');
    expect(within(card()).getByTestId('cause-report-scope')).toHaveTextContent('Every investigation to date');
    fireEvent.click(within(toggle).getByRole('radio', { name: 'Approved loss' }));
    await waitFor(() => expect(reportCalls().some((call) => call.url.searchParams.get('sort') === 'approvedLoss')).toBe(true));
  });

  it('a role without money: no toggle, no Approved loss column, no "!"; an approved-loss ranking in the address asks by investigations', async () => {
    actAs('operator');
    await loaded('/reliability/causes?sort=approvedLoss');
    expect(screen.queryByRole('group', { name: 'Rank by' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Approved loss/ })).toBeNull();
    expect(screen.queryByTestId('cause-report-notices')).toBeNull();
    expect(reportCalls().every((call) => call.url.searchParams.get('sort') === 'cases')).toBe(true);
  });
});

describe('page 22: card, columns, bars, drill (owner 14–15 Dec 2026; rulings 22.3–22.8, S7–S9)', () => {
  it('heading for screen readers, one "?" with the ranking rule and the data basis, one "!" for the unvalued loss', async () => {
    await loaded();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Top recurring causes' })).toHaveClass('sr-only');
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Top recurring causes']);
    expect(within(card()).getByTestId('cause-report-notices')).toHaveAccessibleName(/Approved loss is incomplete/);
    fireEvent.click(helps[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About recurring causes' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('cause-report-note')).toHaveTextContent('Investigations of your units naming each code of the cause library; the top 20 by number of investigations.');
    for (const words of ['Every investigation to date counts', 'rows are never added', 'orders the 20 codes named most often', 'not ranked', 'carries neither the unit nor the cause kind', 'Value basis: Contribution margin']) expect(dialog).toHaveTextContent(words);
    expect(within(dialog).getByTestId('cause-report-basis')).toHaveTextContent('Approved plan lines of the latest approved revision of each period.');
  });

  it('columns: # · Code · Cause (name, neutral Retired) · Investigations · Causes recorded · Approved loss (USD); one value per cell', async () => {
    await loaded();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['#', 'Code', 'Cause', 'Investigations', 'Causes recorded', 'Approved loss (USD)']);
    const rows = bodyRows();
    expect(within(rows[0]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1', 'MIS-01', 'Coupling misalignment', '2', '3', '1,501']);
    expect(within(rows[1]).getByTestId('cause-report-retired')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.getAllByTestId('cause-report-loss')[1]).toHaveTextContent('Not valued');
    expect(rows[2]).toHaveTextContent('No approved loss');
  });

  it('the whole row opens the investigations naming the code; the name is the keyboard path', async () => {
    await loaded();
    const name = screen.getAllByTestId('cause-report-cause')[0];
    expect(name).toHaveAttribute('href', '/rca?causeCodeId=cc-1');
    expect(name).toHaveAccessibleName('Coupling misalignment · MIS-01: open the investigations naming it');
    fireEvent.click(bodyRows()[1]);
    expect(await screen.findByTestId('rca-list')).toHaveTextContent('?causeCodeId=cc-2');
  });

  it('bars above the table: the server figure of the chosen ranking, in the server order; a bar opens what its row opens', async () => {
    await loaded();
    expect(screen.getByTestId('cause-report-bars')).toBeInTheDocument();
    const bars = await screen.findAllByTestId('cause-bar');
    expect(bars.map((bar) => [bar.textContent, bar.dataset.figure])).toEqual([['Coupling misalignment', '2'], ['Lubrication starvation', '5'], ['Start-up procedure', '1']]);
    fireEvent.click(bars[0]);
    expect(await screen.findByTestId('rca-list')).toHaveTextContent('?causeCodeId=cc-1');
  });

  it('ranked by approved loss the bars draw the USD amount; a cause without a valued amount has no bar', async () => {
    await loaded('/reliability/causes?sort=approvedLoss');
    const bars = await screen.findAllByTestId('cause-bar');
    expect(bars.map((bar) => [bar.textContent, bar.dataset.figure])).toEqual([['Coupling misalignment', '1500.5']]);
  });

  it('no total: no row starting "Total", and 8 investigations or 9 causes in all never show', async () => {
    await loaded();
    expect(screen.getAllByRole('row').some((row) => row.textContent?.startsWith('Total'))).toBe(false);
    expect(screen.queryByText(/\b(8|9)\b/)).toBeNull();
  });
});

describe('page 22: phones and states (rulings 22.11, 22.13)', () => {
  it('below 640 px each row is one stacked cell, every fact kept', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    renderPage();
    const rows = await screen.findAllByTestId('cause-report-stacked');
    expect(rows).toHaveLength(3);
    for (const words of ['#1 · MIS-01 · Coupling misalignment', '2 investigations · 3 causes recorded', 'Approved loss 1,501 USD']) expect(rows[0]).toHaveTextContent(words);
    expect(within(rows[0]).getByTestId('cause-report-cause')).toHaveAttribute('href', '/rca?causeCodeId=cc-1');
    expect(rows[1]).toHaveTextContent('Retired');
  });

  it('empty: its own text, no table and no bars; error: the message and Retry only', async () => {
    report = { items: [], view: null, basis: null, asOf: '2026-10-19T00:00:00Z' };
    const view = renderPage();
    expect(await screen.findByText('No investigation in this selection names a cause code of the library yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByTestId('cause-report-bars')).toBeNull();
    view.unmount();
    reply = (call) => (call.url.pathname.endsWith('/reports/rca-causes') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText(/names a cause code of the library yet/)).toBeNull();
  });
});
