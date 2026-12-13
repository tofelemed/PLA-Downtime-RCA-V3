import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { RcaPortfolioRowView, RcaPortfolioView } from '@/api/v2/types/rca-portfolio';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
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

/** RC-b (1 investigation, an overdue action, 3 recurrences), RC-a (no overdue action, −3900 s downtime, no claim); page 2: the no-code row. */
const FIRST = [
  row('b', { cases: { ...row('b').cases, total: 1 } }),
  row('a', {
    causeCode: { id: 'a', code: 'RC-a', name: 'Cause a', active: false },
    actions: { total: 2, open: 0, overdue: 0, done: 2, cancelled: 0 },
    effectiveness: { effective: 0, notEffective: 1, insufficientEvidence: 1, pending: 0 },
    claimedAvoided: [],
    claimsInOtherCurrencies: 0,
    realized: [{ metric: 'downtime_seconds', difference: '-3900', cases: 1 }],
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

const renderPage = (path = '/reliability/portfolio') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <PortfolioPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const loaded = async (path?: string) => {
  renderPage(path);
  return screen.findByTestId('portfolio');
};
const card = () => screen.getByRole('region', { name: 'Loss, cause, action and outcome' });
const bodyRows = () => screen.getAllByRole('row').filter((tr) => tr.closest('tbody'));
const showMore = async () => {
  fireEvent.click(screen.getByTestId('portfolio-more'));
  await waitFor(() => expect(screen.queryByTestId('portfolio-more')).toBeNull());
};

beforeEach(() => {
  actAs('SuperAdmin', 'u-1');
  reply = portfolioReply;
  calls = stubV2Fetch((call) => reply(call));
});
afterEach(() => vi.unstubAllGlobals());

describe('page 23: frame and band (rulings 23.1, 23.12)', () => {
  it('frame: eyebrow, title, Cause portfolio current; no foot strip, the window opened in the help', async () => {
    await loaded();
    expect(screen.getByText('Asset reliability')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Cause portfolio' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Reliability analysis pages' })).getByRole('link', { name: 'Cause portfolio' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByTestId('reliability-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Loss, cause, action and outcome' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(/Investigations opened 15 Aug – 1[23] Nov 2026/);
  });

  it('band: one line — Units, the window opened and the cause kind, named by their options', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    expect(within(band).getByRole('combobox', { name: 'Units' })).toBeInTheDocument();
    const window = within(band).getByRole('combobox', { name: 'Investigations opened' }) as HTMLSelectElement;
    expect(Array.from(window.options).map((option) => option.textContent)).toEqual(['Last 30 days', 'Last 90 days', 'Last 180 days', 'Last 365 days']);
    expect(window).toHaveValue('90');
    const kind = within(band).getByRole('combobox', { name: 'Group by' }) as HTMLSelectElement;
    expect(Array.from(kind.options).map((option) => option.textContent)).toEqual(['Root causes', 'Direct causes', 'Contributing causes']);
    expect(within(band).queryByRole('group', { name: 'Filters' })).toBeNull();
    for (const label of Array.from(band.querySelectorAll('label'))) expect(label).toHaveClass('sr-only');
    fireEvent.change(kind, { target: { value: 'direct' } });
    await waitFor(() => expect(calls.some((call) => call.url.searchParams.get('causeKind') === 'direct')).toBe(true));
  });

  it('filter race: the window and the grouping chosen before the router shows the first (a transition) both reach the request', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    const before = calls.length;
    act(() => {
      fireEvent.change(within(band).getByRole('combobox', { name: 'Investigations opened' }), { target: { value: '30' } });
      fireEvent.change(within(band).getByRole('combobox', { name: 'Group by' }), { target: { value: 'direct' } });
    });
    await waitFor(() => expect(within(band).getByRole('combobox', { name: 'Group by' })).toHaveValue('direct'));
    expect(within(band).getByRole('combobox', { name: 'Investigations opened' })).toHaveValue('30');
    await waitFor(() => expect(calls.slice(before).some((call) => call.url.searchParams.get('causeKind') === 'direct')).toBe(true));
  });

  it('filter race review: 30 days, a grouping, then 90 days again in one transition shows 90 days', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    const window = within(band).getByRole('combobox', { name: 'Investigations opened' });
    act(() => {
      fireEvent.change(window, { target: { value: '30' } });
      fireEvent.change(within(band).getByRole('combobox', { name: 'Group by' }), { target: { value: 'direct' } });
      fireEvent.change(window, { target: { value: '90' } });
    });
    await waitFor(() => expect(within(band).getByRole('combobox', { name: 'Group by' })).toHaveValue('direct'));
    expect(within(band).getByRole('combobox', { name: 'Investigations opened' })).toHaveValue('90');
  });
});

describe('page 23: card, columns and drills (rulings 23.2–23.5, 23.11, Ask 23-1)', () => {
  it('heading for screen readers, one help button, no count pill even after the last page; the help holds the note', async () => {
    await loaded();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Loss, cause, action and outcome' })).toHaveClass('sr-only');
    await showMore();
    expect(screen.queryByTestId('portfolio-count')).toBeNull();
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Loss, cause, action and outcome']);
    fireEvent.click(helps[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('portfolio-note').textContent).toBe(NOTE);
    for (const words of ['count the actions', '“fewer” or “less” means better than the baseline, “more” means worse', 'carries neither the window, the unit nor the cause kind', 'Value basis: Contribution margin']) expect(dialog).toHaveTextContent(words);
  });

  it('columns: the unit of money in the headings, bare amounts, no Investigations list', async () => {
    await loaded();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      '#', 'Cause', 'Investigations', 'Approved loss (USD)', 'Actions', 'Effectiveness', 'Claimed avoided (USD)', 'Realized difference',
    ]);
    const first = bodyRows()[0];
    expect(within(first).getByTestId('portfolio-approved').textContent).toBe('1,501');
    expect(within(first).getByTestId('portfolio-claimed').textContent?.startsWith('900')).toBe(true);
    expect(within(first).getByTestId('portfolio-claimed')).not.toHaveTextContent('USD');
    expect(within(first).getByTestId('portfolio-claimed')).toHaveTextContent('+1 in another currency');
    expect(within(first).getAllByRole('cell')[1].textContent).toBe('Cause b · RC-b');
    expect(within(bodyRows()[1]).getByTestId('portfolio-retired')).toHaveAttribute('data-tone', 'neutral');
  });

  it('the count is the link; each status count opens that status', async () => {
    await loaded();
    const drill = screen.getAllByTestId('portfolio-drill')[0];
    expect(drill.textContent).toBe('1 investigation');
    expect(drill).toHaveAttribute('href', '/rca?causeCodeId=b');
    expect(drill).toHaveAttribute('data-code', 'RC-b');
    expect(drill.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(bodyRows()[0]).getByRole('link', { name: '1 Closed' })).toHaveAttribute('href', '/rca?causeCodeId=b&status=Closed');
    expect(screen.queryByText(/All investigations of/)).toBeNull();
  });

  it('the no-code row names what is missing; its counts are plain', async () => {
    await loaded();
    await showMore();
    const last = bodyRows()[2];
    expect(last).toHaveTextContent('No root-cause code');
    expect(last).toHaveTextContent('No list for investigations without a code: the newest are below');
    expect(within(last).queryByTestId('portfolio-drill')).toBeNull();
    expect(within(last).queryByRole('link', { name: '1 Draft' })).toBeNull();
    expect(screen.queryByText(/Uncoded \(no catalogue cause/)).toBeNull();
    expect(screen.queryByText('See the investigations listed')).toBeNull();
  });

  it('with Direct causes the no-code row reads "No direct-cause code"', async () => {
    await loaded('/reliability/portfolio?causeKind=direct');
    await showMore();
    expect(bodyRows()[2]).toHaveTextContent('No direct-cause code');
  });

  it('newest investigations: a closed disclosure with the case, its actions and its loss lines', async () => {
    await loaded();
    const cases = within(bodyRows()[0]).getByTestId('portfolio-cases');
    const details = cases.querySelector('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(within(details).getByText('Newest investigations').tagName).toBe('SUMMARY');
    details.open = true;
    expect(within(details).getByTestId('portfolio-case-link')).toHaveTextContent('Trip b');
    expect(within(details).getByRole('link', { name: 'Actions of Trip b' })).toHaveAttribute('href', '/rca/case-b/actions');
    expect(within(details).getByRole('link', { name: 'Loss lines and events of Trip b' })).toHaveAttribute('href', '/rca/case-b/links');
  });
});

describe('page 23: actions, verdicts, claims, realised (rulings 23.6–23.10)', () => {
  it('actions (screenshot check F2): only the non-zero counts; overdue a warning badge; no action at all reads "None"', async () => {
    await loaded();
    const [first, second] = screen.getAllByTestId('portfolio-actions');
    const badge = within(first).getByText('1 overdue').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(first).toHaveTextContent('4 actions');
    expect(first).toHaveTextContent('2 open · 1 done · 1 cancelled');
    expect(second).toHaveTextContent('2 actions');
    expect(within(second).getByText('2 actions')).toHaveClass('whitespace-nowrap');
    expect(second).toHaveTextContent('2 done');
    expect(second.textContent).not.toMatch(/\b0 (open|cancelled|overdue)/);
    expect(second.querySelector('[data-tone]')).toBeNull();
    await showMore();
    expect(screen.getAllByTestId('portfolio-actions')[2].textContent).toBe('None');
  });

  it('effectiveness (F2): the app’s verdict words, only the non-zero counts; all zero reads "None"', async () => {
    await loaded();
    const [first, second] = screen.getAllByTestId('portfolio-verdicts');
    expect(first.textContent).toBe('1 Effective · 2 Not verified yet');
    expect(second.textContent).toBe('1 Not effective · 1 Not enough evidence yet');
    const verdicts = screen.getAllByTestId('portfolio-verdicts').map((cell) => cell.textContent).join(' ');
    expect(verdicts).not.toMatch(/insufficient evidence|pending|\b0 /);
    await showMore();
    expect(screen.getAllByTestId('portfolio-verdicts')[2].textContent).toBe('None');
  });

  it('realised (F3b): the word carries the direction against what the baseline expected, no minus; durations; claims', async () => {
    await loaded();
    const realized = screen.getAllByTestId('portfolio-realized');
    expect(realized[0]).toHaveTextContent('3 fewer recurrences than expected · 1 investigation');
    expect(realized[0]).not.toHaveTextContent('(1 investigations)');
    expect(realized[1]).toHaveTextContent('1 h 05 min more downtime than expected · 1 investigation');
    expect(realized[1]).not.toHaveTextContent(' s downtime');
    for (const cell of realized) expect(cell.textContent).not.toMatch(/[−-]/);
    expect(within(bodyRows()[1]).getByTestId('portfolio-claimed')).toHaveTextContent('No claim');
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
    for (const words of ['#1 · Cause b · RC-b', '1 investigation · 1 Closed · 1 Monitoring', 'Approved loss 1,501 USD', '4 actions · 2 open · 1 done · 1 cancelled', '1 overdue', '1 Effective · 2 Not verified yet', 'Claimed 900 USD', 'Realized 3 fewer recurrences than expected · 1 investigation']) {
      expect(rows[0]).toHaveTextContent(words);
    }
    expect(rows[1]).toHaveTextContent('2 actions · 2 done');
    expect(rows[1].textContent).not.toMatch(/\b0 (open|cancelled|overdue|Effective|Not)/);
    expect(rows[1]).toHaveTextContent('Realized 1 h 05 min more downtime than expected · 1 investigation');
    expect(rows[1].textContent).not.toContain('−');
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
