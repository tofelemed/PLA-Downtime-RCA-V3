import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { ChangeProposalView, ReconciliationView } from '@/api/v2/types/reconciliation';
import type { RestatementView } from '@/api/v2/types/restatement';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { RestatementPanel } = await import('./restatement/restatement-panel');
const { RestatedValueNote } = await import('./restatement/restated-value-note');
const { ProposalValues } = await import('./workflow/proposal-values');

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const VIEW = {
  periodId: 'p1',
  revision: { revision: 2, supersedesId: 'rev-1', lifecycle: 'draft' },
} as unknown as ReconciliationView;

const DELTA: RestatementView = {
  periodId: 'p1', revision: 2, lifecycle: 'draft', afterClose: true, supersededRevision: 1, operationalEffectiveDate: '2026-10-08', posting: null,
  totals: [{ uom: 't', figures: { actual: { old: '100', new: '95', delta: '-5' } } }],
  actuals: [{ uom: 't', figures: { good: { old: '100', new: '95', delta: '-5' }, gross: { old: '100', new: '100', delta: '0' } } }],
  lines: [{ kind: 'quality', reasonCodeId: null, uom: 't', old: '0', new: '5', delta: '5' }],
};

describe('restatement delta and posting (SME R5)', () => {
  let posts: Array<{ url: URL; body: unknown }>;
  beforeEach(() => {
    posts = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      if (init.method === 'POST') {
        posts.push({ url: new URL(url), body: JSON.parse(String(init.body)) });
        return json(200, { ...DELTA, posting: { postingDate: '2026-11-03', treatment: 'correction', note: null, decidedBy: 'f1', decidedAt: '2026-11-03T08:00:00.000Z' } });
      }
      // the calendar opens on the plant's own week start
      if (new URL(url).pathname.endsWith('/tenants/tenant-a')) return json(200, { id: 'tenant-a', name: 'Plant A', calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday' });
      return json(200, DELTA);
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    actAs('SuperAdmin', 'user-1');
  });

  const wrap = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
        <RestatementPanel view={VIEW} />
      </QueryClientProvider>,
    );

  it('shows old vs new from the server; plant management cannot set the posting', async () => {
    actAs('manager_approver', 'm1');
    wrap();
    const table = await screen.findByTestId('restatement-delta');
    expect(table.textContent).toContain('Good production');
    expect(table.textContent).toContain('-5');
    expect(screen.getByTestId('restatement-panel').textContent).toContain('correction after month close');
    expect(screen.queryByTestId('posting-form')).toBeNull();
    // UI review 10.4: a framed card; owner P02: no help
    expect(screen.getByTestId('restatement-panel')).toHaveClass('rounded-xl', 'border', 'bg-card', 'p-4');
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('recapture fix: rows with no figure in either revision are left out and named once, as the card’s "!" (owner P02)', async () => {
    actAs('manager_approver', 'm1');
    const none = { old: null, new: null, delta: null };
    const blank: RestatementView = { ...DELTA, actuals: [{ uom: 't', figures: { good: { old: '100', new: '95', delta: '-5' }, gross: none, reject: none } }] };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, blank)));
    wrap();
    const table = await screen.findByTestId('restatement-delta');
    expect(within(table).getByRole('rowheader', { name: 'Good production (t)' })).toBeInTheDocument();
    expect(within(table).queryByRole('rowheader', { name: /Gross production|Rejected/ })).toBeNull();
    expect(screen.getByTestId('restatement-blank-figures')).toHaveAccessibleName('No figure in either revision: gross production, rejected.');
  });

  it('recapture fix: below 640 px each row stacks, each value named by its column; from 640 px a table row', async () => {
    actAs('manager_approver', 'm1');
    wrap();
    const table = await screen.findByTestId('restatement-delta');
    const row = within(table).getByRole('rowheader', { name: 'Good production (t)' }).closest('tr') as HTMLElement;
    expect(row).toHaveClass('grid', 'grid-cols-3', 'sm:table-row');
    expect(within(row).getAllByRole('cell').map((cell) => cell.getAttribute('data-label'))).toEqual(['Approved revision 1', 'Revision 2', 'Change']);
    // a column name that wraps to two lines must not lift its value off the row's line: values sit at the cell bottom
    for (const cell of within(row).getAllByRole('cell')) expect(cell).toHaveClass('flex', 'flex-col', 'justify-end', 'sm:table-cell');
    expect(table.querySelector('thead')).toHaveClass('sr-only', 'sm:not-sr-only');
    expect(screen.queryByTestId('restatement-blank-figures')).toBeNull();
  });

  it('finance sets the posting date and treatment', async () => {
    actAs('finance_approver', 'f1');
    wrap();
    // owner 13 Dec 2026: the posting date is picked from the calendar only, no typing
    const date = await screen.findByTestId('posting-date');
    expect(date).toHaveAccessibleName('Posting date: not chosen. Open calendar');
    expect(screen.queryByRole('textbox', { name: /Posting date/ })).toBeNull();
    const treatment = screen.getByText('Treatment', { selector: 'label' });
    // recapture fix: the date label is inline on the 20 px text line; the block label takes the same line height, so both labels share a line
    expect(treatment).toHaveClass('block', 'leading-5');
    expect(treatment.compareDocumentPosition(screen.getByTestId('posting-treatment')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // recapture fix: the select and the button take the 40 px field height of the date entry, so the two labels share a line
    expect(screen.getByTestId('posting-treatment')).toHaveClass('h-8');
    expect(screen.getByTestId('posting-save')).not.toHaveClass('h-9');
    await userEvent.click(date);
    const day = await waitFor(() => {
      const cell = document.querySelector<HTMLElement>('[data-date="2026-10-09"]');
      if (!cell) throw new Error('calendar not open');
      return cell;
    });
    await userEvent.click(day);
    await waitFor(() => expect(date).toHaveAccessibleName(/^Posting date: 2026-10-09/));
    // QA re-test: the treatment choices are sentence case
    expect([...screen.getByTestId('posting-treatment').querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Correction', 'Change in estimate', 'Other adjustment', 'No posting']);
    fireEvent.click(screen.getByTestId('posting-save'));
    expect(posts).toHaveLength(0);
    fireEvent.click(await screen.findByRole('button', { name: 'Save posting' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].url.pathname).toMatch(/\/v2\/production-periods\/p1\/revisions\/2\/posting$/);
    expect(posts[0].body).toEqual({ postingDate: '2026-10-09', treatment: 'correction' });
  });

  it('a decided posting is read-only and says who decided it and when', async () => {
    actAs('finance_approver', 'f1');
    const decided: RestatementView = {
      ...DELTA,
      posting: { postingDate: '2026-11-03', treatment: 'correction', note: null, decidedBy: 'f2', decidedByName: 'Kamran', decidedAt: '2026-11-03T08:00:00.000Z' },
    };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, decided)));
    wrap();
    const text = await screen.findByTestId('posting-decided');
    expect(text.textContent).toContain('decided by Kamran');
    expect(text.textContent).toContain('a correction');
    expect(screen.queryByTestId('posting-form')).toBeNull();
    expect(screen.queryByTestId('posting-save')).toBeNull();
  });

  it('a value-only restatement shows the loss value before and after (default view per side)', async () => {
    actAs('manager_approver', 'm1');
    const valueOnly: RestatementView = {
      ...DELTA,
      totals: [{ uom: 't', figures: { actual: { old: '189', new: '189', delta: '0' } } }],
      actuals: [],
      lines: [],
      values: {
        oldView: 'economic_impact',
        newView: 'contribution_margin',
        viewChanged: true,
        currencies: [
          { currency: 'USD', old: '5040', new: '5250', delta: '210' },
          { currency: 'IRR', old: '3024000000', new: '3150000000', delta: '126000000' },
        ],
      },
    };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, valueOnly)));
    wrap();
    const rows = await screen.findAllByTestId('restatement-value');
    expect(rows).toHaveLength(1);
    // UI review 10.15: the currency in the row label, bare figures in the cells
    const header = within(rows[0]).getByRole('rowheader');
    expect(header).toHaveTextContent('Loss value, economic impact (lost sales + incremental costs) → contribution margin (USD)');
    expect(header.textContent).toMatch(/\(USD\)$/);
    expect(within(rows[0]).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['5,040', '5,250', '210']);
    expect(within(rows[0]).getAllByRole('cell').some((cell) => cell.textContent?.includes('USD'))).toBe(false);
  });

  it('QA Value note: the Value section names a restated loss value and links to the restatement', async () => {
    const restated: RestatementView = { ...DELTA, values: { oldView: 'contribution_margin', newView: 'contribution_margin', viewChanged: false, currencies: [{ currency: 'USD', old: '5040', new: '5250', delta: '210' }] } };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, restated)));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <RestatedValueNote view={VIEW} reviewHref="/plans/pl/periods/p1/review" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const note = await screen.findByTestId('restated-value-note');
    expect(note).toHaveTextContent('Restated from approved revision 1: loss value was 5,040 USD, now 5,250 USD.');
    expect(screen.getByRole('link', { name: 'See the restatement in Review & close' })).toHaveAttribute('href', '/plans/pl/periods/p1/review#restatement');
  });

  it('QA Value note: nothing when the value did not change', async () => {
    const same: RestatementView = { ...DELTA, values: { oldView: 'contribution_margin', newView: 'contribution_margin', viewChanged: false, currencies: [{ currency: 'USD', old: '2250', new: '2250', delta: '0' }] } };
    vi.stubGlobal('fetch', vi.fn(async () => json(200, same)));
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter>
          <RestatedValueNote view={VIEW} reviewHref="/r" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled());
    expect(container.querySelector('[data-testid="restated-value-note"]')).toBeNull();
  });
});

describe('decided proposal values (2.8, USD only)', () => {
  it('a decided proposal whose stored JSON still holds IRR and USD shows one USD figure, never the IRR one', () => {
    const amounts = [
      { currency: 'IRR', amount: '5040000000', status: 'valued' },
      { currency: 'USD', amount: '8400', status: 'valued' },
    ];
    const decided = {
      id: 'cp-1', state: 'accepted', before: { revision: 1, values: { view: 'contribution_margin', policyVersion: 1, amounts } },
      after: null, valueAfter: { revision: 2, lifecycle: 'approved', values: { view: 'contribution_margin', policyVersion: 1, amounts } },
    } as unknown as ChangeProposalView;
    render(<ProposalValues p={decided} />);
    const values = screen.getByTestId('proposal-values');
    expect(within(values).getAllByText('8,400 USD')).toHaveLength(2);
    expect(values).not.toHaveTextContent(/IRR|5,040,000,000/);
  });
});
