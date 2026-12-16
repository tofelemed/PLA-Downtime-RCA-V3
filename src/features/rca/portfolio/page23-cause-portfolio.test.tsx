import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { RcaPortfolioRowView, RcaPortfolioView } from '@/api/v2/types/rca-portfolio';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
const plant = vi.hoisted(() => ({ selection: null as null | { unit?: { id: string } } }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: plant.selection }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));

const { PortfolioPage } = await import('./portfolio-page');

const value = (currency: string, amount: string | null) =>
  ({ currency, amount, valuedLines: 2, unvaluedLines: 0, status: amount === null ? 'unvalued' : 'valued' }) as const;

const row = (key: string, overrides: Partial<RcaPortfolioRowView> = {}): RcaPortfolioRowView => ({
  key,
  causeCode: { id: key, code: `RC-${key}`, name: `Cause ${key}`, active: true },
  cases: { total: 2, byStatus: [{ status: 'Closed', count: 1 }, { status: 'Monitoring', count: 1 }], sample: [{ id: `case-${key}`, title: `Trip ${key}`, status: 'Closed' }] },
  approvedLoss: { lines: 3, values: [value('USD', '1500.5')] },
  actions: { total: 4, open: 2, overdue: 1, done: 1, cancelled: 1 },
  effectiveness: { effective: 1, notEffective: 0, insufficientEvidence: 0, pending: 2 },
  claimedAvoided: [{ currency: 'USD', amount: '900', actions: 1 }],
  claimsInOtherCurrencies: 1,
  realized: [{ metric: 'recurrences', difference: '3', cases: 1 }],
  ...overrides,
});

/** RC-b (1 investigation, an overdue action, 3 recurrences), RC-a (retired, an action with "Not enough evidence yet", no claim); page 2: the no-code row. */
const FIRST = [
  row('b', { cases: { ...row('b').cases, total: 1 } }),
  row('a', {
    causeCode: { id: 'a', code: 'RC-a', name: 'Cause a', active: false },
    actions: { total: 2, open: 0, overdue: 0, done: 2, cancelled: 0 },
    effectiveness: { effective: 0, notEffective: 1, insufficientEvidence: 1, pending: 0 },
    claimedAvoided: [],
    claimsInOtherCurrencies: 0,
    realized: [],
  }),
];
const UNCODED = row('uncoded', {
  causeCode: null,
  cases: { total: 1, byStatus: [{ status: 'Draft', count: 1 }], sample: [{ id: 'case-u', title: 'Cutter vibration', status: 'Draft' }] },
  approvedLoss: { lines: 0, values: [] },
  actions: { total: 0, open: 0, overdue: 0, done: 0, cancelled: 0 },
  effectiveness: { effective: 0, notEffective: 0, insufficientEvidence: 0, pending: 0 },
  claimedAvoided: [],
  claimsInOtherCurrencies: 0,
  realized: [],
});

const NOTE = 'Approved loss (ledger, approved revisions only), claimed avoided loss (action owners) and realised difference (verification against the baseline, in recurrences or downtime seconds) are separate figures with different bases; they are never added together. A case counts in every row of its codes.';

const page = (items: RcaPortfolioRowView[], nextCursor: string | null): RcaPortfolioView => ({
  items,
  nextCursor,
  window: { from: '2026-08-15T06:31:00.000Z', to: '2026-11-13T06:31:00.000Z' },
  causeKind: 'root',
  currency: 'USD',
  view: 'contribution_margin',
  basis: 'approved plan lines of the latest approved revision of each period',
  note: NOTE,
  asOf: '2026-11-13T06:30:00Z',
});

let reply: (call: V2Call) => Response | undefined;
let calls: V2Call[];

const portfolioReply = (call: V2Call) => {
  if (call.url.pathname.endsWith('/reports/rca-portfolio')) return jsonResponse(200, call.url.searchParams.get('cursor') === 'next' ? page([UNCODED], null) : page(FIRST, 'next'));
  if (call.url.pathname.endsWith('/units')) return jsonResponse(200, listPage([{ id: 'u1', code: 'EXT1', name: 'Extruder1' }]));
  return undefined;
};

function RcaList() {
  return <p data-testid="rca-list">{useLocation().search}</p>;
}

const renderPage = (path = '/reliability/portfolio') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/reliability/portfolio" element={<PortfolioPage />} />
          <Route path="/rca" element={<RcaList />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const loaded = async (path?: string) => {
  renderPage(path);
  return screen.findByTestId('portfolio');
};
const card = () => screen.getByRole('region', { name: 'Loss, cause, action and outcome' });
const bodyRows = () => screen.getAllByRole('row').filter((tr) => tr.closest('tbody'));
const portfolioCalls = () => calls.filter((call) => call.url.pathname.endsWith('/reports/rca-portfolio'));
const showMore = async () => {
  fireEvent.click(screen.getByTestId('portfolio-more'));
  await waitFor(() => expect(screen.queryByTestId('portfolio-more')).toBeNull());
};

beforeEach(() => {
  actAs('SuperAdmin', 'u-1');
  plant.selection = null;
  reply = portfolioReply;
  calls = stubV2Fetch((call) => reply(call));
});
afterEach(() => vi.unstubAllGlobals());

describe('page 23: header (owner 15 Dec 2026, as Bad actors)', () => {
  it('eyebrow "Reliability" and the menu name; no band, no tab row, no foot strip; the window opened in the help', async () => {
    await loaded();
    expect(screen.getByText('Reliability')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Cause portfolio' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Reliability analysis pages' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Reliability scope' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Units' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Investigations opened' })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Loss, cause, action and outcome' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(/Investigations opened 15 Aug – 1[23] Nov 2026/);
  });

  it('the cause kind top right, named by its options; a change reaches the request', async () => {
    await loaded();
    const kind = screen.getByRole('combobox', { name: 'Group by' }) as HTMLSelectElement;
    expect(Array.from(kind.options).map((option) => option.textContent)).toEqual(['Root causes', 'Direct causes', 'Contributing causes']);
    expect(card()).not.toContainElement(kind);
    fireEvent.change(kind, { target: { value: 'direct' } });
    await waitFor(() => expect(portfolioCalls().some((call) => call.url.searchParams.get('causeKind') === 'direct')).toBe(true));
  });

  it('the header window (30 days by default) and no unit: every unit of your scope', async () => {
    await loaded();
    const request = portfolioCalls()[0].url.searchParams;
    expect(Date.parse(request.get('to') ?? '') - Date.parse(request.get('from') ?? '')).toBe(720 * 3600 * 1000);
    expect(request.has('unitIds')).toBe(false);
  });

  it('the header unit drives the request (owner P03 D3)', async () => {
    plant.selection = { unit: { id: 'unit-7' } };
    await loaded();
    expect(portfolioCalls()[0].url.searchParams.getAll('unitIds')).toEqual(['unit-7']);
  });
});

describe('page 23: card, columns and drills (rulings 23.2–23.5, 23.11, Ask 23-1)', () => {
  it('heading for screen readers, one help with the rules only, Show more in the card head', async () => {
    await loaded();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Loss, cause, action and outcome' })).toHaveClass('sr-only');
    expect(within(card()).getByTestId('portfolio-more')).toHaveTextContent('Show more causes');
    await showMore();
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps).toHaveLength(1);
    fireEvent.click(helps[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('portfolio-note').textContent).toBe(NOTE);
    for (const words of ['Realized difference = observed − expected', 'Not verified yet = an action not cancelled', 'Not verifiable yet', 'Value basis: Contribution margin']) {
      expect(dialog).toHaveTextContent(words);
    }
    for (const gone of ['Where the rows lead', 'Recurring causes ranks', 'When figures are missing']) expect(dialog).not.toHaveTextContent(gone);
  });

  it('columns: one value per cell, code and name apart, the unit of money in the headings', async () => {
    await loaded();
    // long headings sit on two lines (owner 16 Dec 2026): their one-line name is the accessible name; the newest investigations moved to the drill
    expect(screen.getAllByRole('columnheader').map((th) => th.getAttribute('aria-label') ?? th.textContent)).toEqual([
      '#', 'Code', 'Cause', 'Investigations', 'Status', 'Approved loss (USD)', 'Actions', 'Overdue', 'Effectiveness', 'Claimed avoided (USD)', 'Realized difference',
    ]);
    const first = bodyRows()[0];
    const cells = within(first).getAllByRole('cell');
    expect(cells[1].textContent).toBe('RC-b');
    expect(cells[2].textContent).toBe('Cause b');
    expect(cells[3].textContent).toBe('1');
    expect(within(first).getByTestId('portfolio-approved').textContent).toBe('1,501');
    expect(within(first).getByTestId('portfolio-claimed').textContent?.startsWith('900')).toBe(true);
    expect(within(first).getByTestId('portfolio-claimed')).not.toHaveTextContent('USD');
    expect(within(first).getByTestId('portfolio-claimed')).toHaveTextContent('+1 in another currency');
    expect(within(bodyRows()[1]).getByTestId('portfolio-retired')).toHaveAttribute('data-tone', 'neutral');
  });

  it('the whole row opens the code’s investigations; the name is the keyboard path; the status is one value with its breakdown on hover', async () => {
    await loaded();
    const drill = screen.getAllByTestId('portfolio-drill')[0];
    expect(drill).toHaveAttribute('href', '/rca?causeCodeId=b');
    expect(drill).toHaveAttribute('data-code', 'RC-b');
    expect(drill).toHaveAttribute('title', 'Cause b: open its investigations');
    const status = within(bodyRows()[0]).getByTestId('portfolio-statuses');
    expect(status).toHaveTextContent(/^Mixed/);
    expect(status).toHaveAttribute('title', '1 Closed · 1 Monitoring');
    expect(within(bodyRows()[0]).queryByRole('link', { name: '1 Closed' })).toBeNull();
    fireEvent.click(within(bodyRows()[0]).getAllByRole('cell')[3]);
    expect(await screen.findByTestId('rca-list')).toHaveTextContent('?causeCodeId=b');
  });

  it('the no-code row names what is missing and opens its newest investigations in a dialog (no list can filter for it)', async () => {
    await loaded();
    await showMore();
    const last = bodyRows()[2];
    expect(last).toHaveTextContent('No root-cause code');
    expect(within(last).getByText('No root-cause code')).toHaveAttribute('title', expect.stringContaining('No list for investigations without a code'));
    expect(within(last).queryByTestId('portfolio-drill')).toBeNull();
    expect(within(last).queryByRole('link', { name: '1 Draft' })).toBeNull();
    fireEvent.click(within(last).getAllByRole('cell')[3]);
    expect(screen.queryByTestId('rca-list')).toBeNull();
    const dialog = await screen.findByTestId('portfolio-sample-dialog');
    expect(dialog).toHaveTextContent('No root-cause code');
    expect(within(dialog).getAllByTestId('portfolio-case-link').length).toBeGreaterThan(0);
  });

  it('with Direct causes the no-code row reads "No direct-cause code"', async () => {
    await loaded('/reliability/portfolio?causeKind=direct');
    await showMore();
    expect(bodyRows()[2]).toHaveTextContent('No direct-cause code');
  });

  it('newest investigations: no disclosure in the cells; the no-code row’s dialog holds the case, its actions and its loss lines', async () => {
    await loaded();
    expect(within(bodyRows()[0]).queryByTestId('portfolio-sample')).toBeNull();
    await showMore();
    fireEvent.click(within(bodyRows()[2]).getByTestId('portfolio-no-code'));
    const dialog = await screen.findByTestId('portfolio-sample-dialog');
    const link = within(dialog).getAllByTestId('portfolio-case-link')[0];
    const title = link.textContent ?? '';
    expect(within(dialog).getByRole('link', { name: `Actions of ${title}` })).toHaveAttribute('href', expect.stringMatching(/\/actions$/));
    expect(within(dialog).getByRole('link', { name: `Loss lines and events of ${title}` })).toHaveAttribute('href', expect.stringMatching(/\/links$/));
  });
});

describe('page 23: actions, verdicts, claims, realised (rulings 23.6–23.10, owner P03 D14)', () => {
  it('actions: the count, its non-zero states on hover; overdue a warning badge in its own column; no action reads "None"', async () => {
    await loaded();
    const [first, second] = screen.getAllByTestId('portfolio-actions');
    expect(first.textContent).toBe('4 actions: 2 open · 1 done · 1 cancelled');
    expect(first).toHaveAttribute('title', '2 open · 1 done · 1 cancelled');
    expect(second).toHaveAttribute('title', '2 done');
    const badge = within(bodyRows()[0]).getByText('1 overdue').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(within(bodyRows()[1]).queryByText(/overdue/)).toBeNull();
    await showMore();
    expect(screen.getAllByTestId('portfolio-actions')[2].textContent).toBe('None');
  });

  it('no Overdue column when no action is overdue (no constant columns)', async () => {
    const calm = FIRST.map((r) => ({ ...r, actions: { ...r.actions, overdue: 0 } }));
    reply = (call) => (call.url.pathname.endsWith('/reports/rca-portfolio') ? jsonResponse(200, page(calm, null)) : undefined);
    await loaded();
    expect(screen.queryByRole('columnheader', { name: 'Overdue' })).toBeNull();
  });

  it('effectiveness (F2): the app’s verdict words, only the non-zero counts; all zero reads "None"', async () => {
    await loaded();
    const [first, second] = screen.getAllByTestId('portfolio-verdicts');
    // one value per cell (owner 16 Dec 2026): several kinds read "Mixed", the counts on hover and for screen readers
    expect(first).toHaveAttribute('title', '1 Effective · 2 Not verified yet');
    expect(first.textContent).toBe('Mixed: 1 Effective · 2 Not verified yet');
    expect(second).toHaveAttribute('title', '1 Not effective · 1 Not enough evidence yet');
    expect(screen.getAllByTestId('portfolio-verdicts').map((cell) => cell.textContent).join(' ')).not.toMatch(/insufficient evidence|pending|\b0 /);
    await showMore();
    expect(screen.getAllByTestId('portfolio-verdicts')[2].textContent).toBe('None');
  });

  it('realised (F3b, D14): the word carries the direction; "Not verifiable yet" while an action reads "Not enough evidence yet"; claims', async () => {
    await loaded();
    const realized = within(bodyRows()[0]).getByTestId('portfolio-realized');
    expect(realized).toHaveTextContent('3 fewer recurrences than expected · 1 investigation');
    expect(realized.textContent).not.toMatch(/[−-]/);
    const second = bodyRows()[1];
    expect(within(second).queryByTestId('portfolio-realized')).toBeNull();
    const notVerifiable = within(second).getByTestId('portfolio-not-verifiable');
    expect(notVerifiable).toHaveTextContent('Not verifiable yet');
    expect(notVerifiable).toHaveAttribute('title', expect.stringContaining('1 action reads “Not enough evidence yet”'));
    expect(second).not.toHaveTextContent('more downtime than expected');
    expect(within(second).getByTestId('portfolio-claimed')).toHaveTextContent('No claim');
    await showMore();
    expect(bodyRows()[2]).toHaveTextContent('Not evaluated');
  });

  it('a role without money: no money columns', async () => {
    actAs('operator');
    await loaded();
    expect(screen.queryByRole('columnheader', { name: /Claimed avoided|Approved loss/ })).toBeNull();
    expect(screen.queryByTestId('portfolio-claimed')).toBeNull();
  });
});

describe('page 23: phones and states (rulings 23.13, 23.15)', () => {
  it('below 640 px each row is one stacked cell, every fact kept', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    renderPage();
    const rows = await screen.findAllByTestId('portfolio-stacked');
    for (const words of ['#1 · RC-b · Cause b', '1 investigation · 1 Closed · 1 Monitoring', 'Approved loss 1,501 USD', '4 actions · 2 open · 1 done · 1 cancelled', '1 overdue', '1 Effective · 2 Not verified yet', 'Claimed 900 USD', 'Realized 3 fewer recurrences than expected · 1 investigation']) {
      expect(rows[0]).toHaveTextContent(words);
    }
    expect(rows[1]).toHaveTextContent('2 actions · 2 done');
    expect(rows[1].textContent).not.toMatch(/\b0 (open|cancelled|overdue|Effective|Not)/);
    expect(rows[1]).toHaveTextContent('Realized Not verifiable yet');
  });

  it('empty: its own text and no table; error: the message and Retry only; Show more reads Loading… while it fetches', async () => {
    reply = (call) => (call.url.pathname.endsWith('/reports/rca-portfolio') ? jsonResponse(200, page([], null)) : undefined);
    const view = renderPage();
    expect(await screen.findByText('No investigation was opened in this window.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    view.unmount();
    reply = (call) => (call.url.pathname.endsWith('/reports/rca-portfolio') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    const failed = renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No investigation was opened in this window.')).toBeNull();
    failed.unmount();
    reply = (call) => (call.url.searchParams.get('cursor') === 'next' ? (new Promise<Response>(() => undefined) as unknown as Response) : portfolioReply(call));
    await loaded();
    fireEvent.click(screen.getByTestId('portfolio-more'));
    await waitFor(() => expect(screen.getByTestId('portfolio-more')).toHaveTextContent('Loading…'));
  });
});
