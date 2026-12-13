import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { RcaCauseReportView } from '@/api/v2/types/rca-cause-report';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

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

const renderPage = (path = '/reliability/causes') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <CauseReportPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const loaded = async (path?: string) => {
  renderPage(path);
  return screen.findByTestId('cause-report');
};
const card = () => screen.getByRole('region', { name: 'Top recurring causes' });
const reportCalls = () => calls.filter((call) => call.url.pathname.endsWith('/reports/rca-causes'));

beforeEach(() => {
  actAs('SuperAdmin', 'u-1');
  report = REPORT;
  reply = (call) => {
    if (call.url.pathname.endsWith('/reports/rca-causes')) return jsonResponse(200, report);
    if (call.url.pathname.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'EXT1', name: 'Extruder1' }]));
    return undefined;
  };
  calls = stubV2Fetch((call) => reply(call));
});
afterEach(() => vi.unstubAllGlobals());

describe('page 22: frame, band and rank toggle (rulings 22.1, 22.2, 22.9)', () => {
  it('frame: eyebrow, title, the tab row with Recurring causes current; no foot strip, the scope in the help', async () => {
    await loaded();
    expect(screen.getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Recurring causes' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Reliability analysis pages' });
    expect(within(nav).getByRole('link', { name: 'Recurring causes' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByTestId('reliability-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Top recurring causes' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Every investigation to date counts');
  });

  it('band: one line — the Units search field and the cause kind named by its options; labels for screen readers', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    expect(within(band).getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'All units');
    const kind = within(band).getByRole('combobox', { name: 'Cause kind' }) as HTMLSelectElement;
    expect(Array.from(kind.options).map((option) => option.textContent)).toEqual(['All cause kinds', 'Root causes', 'Direct causes', 'Contributing causes']);
    expect(within(band).queryByRole('group', { name: 'Filters' })).toBeNull();
    for (const label of Array.from(band.querySelectorAll('label'))) expect(label).toHaveClass('sr-only');
    expect(screen.queryByTestId('cause-report-controls')).toBeNull();
    fireEvent.change(kind, { target: { value: 'contributing' } });
    await waitFor(() => expect(reportCalls().some((call) => call.url.searchParams.get('kind') === 'contributing')).toBe(true));
  });

  it('filter race: the cause kind and the rank chosen before the router shows the first (a transition) both reach the request', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    act(() => {
      fireEvent.change(within(band).getByRole('combobox', { name: 'Cause kind' }), { target: { value: 'contributing' } });
      fireEvent.click(within(within(card()).getByRole('group', { name: 'Rank by' })).getByRole('radio', { name: 'Approved loss' }));
    });
    const both = (call: V2Call) => call.url.searchParams.get('kind') === 'contributing' && call.url.searchParams.get('sort') === 'approvedLoss';
    await waitFor(() => expect(reportCalls().some(both)).toBe(true));
  });

  it('filter race review: a cause kind, the rank, then every cause kind again in one transition asks for every kind', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    const kind = within(band).getByRole('combobox', { name: 'Cause kind' });
    act(() => {
      fireEvent.change(kind, { target: { value: 'contributing' } });
      fireEvent.click(within(within(card()).getByRole('group', { name: 'Rank by' })).getByRole('radio', { name: 'Approved loss' }));
      fireEvent.change(kind, { target: { value: 'all' } });
    });
    const back = (call: V2Call) => !call.url.searchParams.has('kind') && call.url.searchParams.get('sort') === 'approvedLoss';
    await waitFor(() => expect(reportCalls().some(back)).toBe(true));
  });

  it('rank toggle in the card head: Investigations (checked) · Approved loss → sort=approvedLoss', async () => {
    await loaded();
    const toggle = within(card()).getByRole('group', { name: 'Rank by' });
    expect(within(toggle).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['Investigations', 'Approved loss']);
    expect(within(toggle).getByRole('radio', { name: 'Investigations' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(within(toggle).getByRole('radio', { name: 'Approved loss' }));
    await waitFor(() => expect(reportCalls().some((call) => call.url.searchParams.get('sort') === 'approvedLoss')).toBe(true));
  });

  it('a role without money: no toggle and no Approved loss column', async () => {
    actAs('operator');
    await loaded();
    expect(screen.queryByRole('group', { name: 'Rank by' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /Approved loss/ })).toBeNull();
  });
});

describe('page 22: card, columns, drill (rulings 22.3–22.8, 22.12, S7–S9)', () => {
  it('heading for screen readers, one help button, no count pill; the help holds the old ⓘ and the ranking rules', async () => {
    await loaded();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Top recurring causes' })).toHaveClass('sr-only');
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Top recurring causes']);
    expect(screen.queryByTestId('cause-report-count')).toBeNull();
    fireEvent.click(helps[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About top recurring causes' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('cause-report-note')).toHaveTextContent('Investigations of your units naming each code of the cause library; the top 20 by number of investigations.');
    for (const words of ['rows are never added', 'orders the 20 codes named most often', 'not ranked', 'carries neither the unit nor the cause kind', 'Value basis: Contribution margin']) expect(dialog).toHaveTextContent(words);
    expect(within(dialog).getByTestId('cause-report-basis')).toHaveTextContent('Approved plan lines of the latest approved revision of each period.');
  });

  it('columns: # · Cause (Name · CODE, neutral Retired) · Investigations · Causes recorded · Approved loss (USD), bare amounts', async () => {
    await loaded();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['#', 'Cause', 'Investigations', 'Causes recorded', 'Approved loss (USD)']);
    const rows = screen.getAllByRole('row').slice(1);
    expect(within(rows[0]).getAllByRole('cell')[1].textContent).toBe('Coupling misalignment · MIS-01');
    expect(within(rows[1]).getByTestId('cause-report-retired')).toHaveAttribute('data-tone', 'neutral');
    const losses = screen.getAllByTestId('cause-report-loss');
    expect(losses[0].textContent).toBe('1,501');
    expect(losses[1]).toHaveTextContent('Not valued');
    expect(rows[2]).toHaveTextContent('No approved loss');
  });

  it('the count is the link to the investigations naming the code, with the exit glyph', async () => {
    await loaded();
    const link = screen.getAllByTestId('cause-report-cases')[0];
    expect(link.tagName).toBe('A');
    expect(link.textContent).toBe('2');
    expect(link).toHaveAttribute('href', '/rca?causeCodeId=cc-1');
    expect(link).toHaveAttribute('data-code', 'MIS-01');
    expect(link).toHaveAccessibleName('Open the investigations naming Coupling misalignment · MIS-01');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(screen.queryByText('Open investigations')).toBeNull();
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
    for (const words of ['#1 · Coupling misalignment · MIS-01', '2 investigations · 3 causes recorded', 'Approved loss 1,501 USD']) expect(rows[0]).toHaveTextContent(words);
    expect(within(rows[0]).getByTestId('cause-report-cases')).toHaveAttribute('href', '/rca?causeCodeId=cc-1');
    expect(rows[1]).toHaveTextContent('Retired');
  });

  it('empty: its own text and no table; error: the message and Retry only', async () => {
    report = { items: [], view: null, basis: null, asOf: '2026-10-19T00:00:00Z' };
    const view = renderPage();
    expect(await screen.findByText('No investigation in this selection names a cause code of the library yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    view.unmount();
    reply = (call) => (call.url.pathname.endsWith('/reports/rca-causes') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText(/names a cause code of the library yet/)).toBeNull();
  });
});
