import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [], unitName: (id: string) => `Unit ${id}` }) }));

const OWNER: LossStatementView = {
  planned: '240',
  actual: '208',
  shortfall: '32',
  availability: '23',
  performance: '11',
  quality: '6',
  transitionWithinStandard: '0', transitionOverStandard: '0', transitionExcess: '0', idleNoDemand: '0',
  unaccountedClassified: '0',
  grossAttributed: '40',
  recovery: '8',
  recoveryVerified: true,
  netAccounted: '32',
  toleranceAdjustment: '0',
  unaccounted: '0',
  uom: 't',
  revisionState: 'provisional',
};

const row = (periodId: string, over: Partial<LossStatementRowView> = {}): LossStatementRowView => ({
  periodId,
  planId: 'plan-1',
  unitId: 'u1',
  unitName: 'HDPE Train',
  localDate: '2026-10-29',
  shiftName: null,
  grain: 'day',
  basis: 'declared',
  revisionState: 'provisional',
  statement: OWNER,
  ...over,
});

const ROWS = [row('p-28', { localDate: '2026-10-28' }), row('p-29')];
let asked: unknown[] = [];
let windowGrain: 'shift' | 'day' | 'mixed' | null = null;
let quality: { missingCount: number; provisionalCount: number; notes: string[] } = { missingCount: 0, provisionalCount: 1, notes: ['incomplete_periods'] };
vi.mock('@/api/v2/queries/loss-statement', () => ({
  useLossStatement: (query: unknown) => {
    asked.push(query);
    return {
      data: {
        pages: [
          {
            data: { total: OWNER, incomplete: 1, grain: windowGrain, items: ROWS, nextCursor: null },
            isProvisional: true,
            dataQuality: quality,
            coverage: { ratio: 0.98 },
            policyVersion: 'v2',
            asOf: '2026-11-11T19:31:00.000Z',
            calculationRunId: null,
          },
        ],
      },
      isLoading: false,
      isError: false,
      error: null,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    };
  },
  fetchAllStatementRows: vi.fn(),
}));

const { parseScope } = await import('../model/analytics-scope');
const { StatementPage } = await import('./statement-page');

const SEARCH = 'from=2026-10-28T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=dates&units=u1';

function renderPage(search = SEARCH) {
  const scope = parseScope(new URLSearchParams(search), 0);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/pla-analytics/statement?${search}`]}>
        <StatementPage scope={scope} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PLA Accounting statement page (Task 13; redesign D8, D10, D11)', () => {
  it('asks the server for the scope and shows the Total: four tiles, the loss kinds, gross − recovery = net, one badge and one help button', () => {
    asked = [];
    renderPage();
    expect(asked[0]).toMatchObject({ from: '2026-10-28T02:30:00.000Z', to: '2026-10-30T02:30:00.000Z', unitIds: ['u1'] });
    const total = within(screen.getByTestId('statement-total'));
    expect(total.getByRole('heading', { name: 'Total' })).toBeInTheDocument();
    expect(total.getAllByTestId(/^statement-total-(planned|actual|shortfall|unaccounted)$/).map((t) => t.dataset.testid)).toEqual([
      'statement-total-planned',
      'statement-total-actual',
      'statement-total-shortfall',
      'statement-total-unaccounted',
    ]);
    expect(total.getAllByTestId('statement-total-kind').map((r) => r.dataset.key)).toEqual(['availability', 'performance', 'quality']);
    expect(total.getAllByTestId('statement-total-ledger').map((r) => r.dataset.key)).toEqual(['grossAttributed', 'recovery', 'netAccounted']);
    expect(total.getAllByText('Provisional')).toHaveLength(1);
    expect(total.getByRole('button', { name: 'About this card: Total' })).toBeInTheDocument();
    expect(total.queryAllByRole('button', { name: /^About (?!this card)/ })).toHaveLength(0);
    expect(screen.getByTestId('statement-incomplete')).toHaveTextContent(
      'Totals are incomplete: 1 period not in the total (no approved revision in this selection, or no calculation, target or actuals yet).',
    );
  });

  it('every Total figure leads to its rows (owner D11-1): per-day rows, loss events by component, dispositions, reconciliation', () => {
    renderPage();
    const total = within(screen.getByTestId('statement-total'));
    const perDay = within(screen.getByTestId('statement-total-planned')).getByRole('link', { name: 'Per day' });
    expect(perDay.getAttribute('href')).toMatch(/^\/pla-analytics\/statement\?.*#per-day$/);
    // the card below on the same page: "Per day ↓", not the exit arrow (UI review 2.7)
    expect(perDay.querySelector('[data-in-page-glyph]')).not.toBeNull();
    expect(perDay.querySelector('[data-exit-glyph]')).toBeNull();
    const downtime = total.getByRole('link', { name: 'Equipment downtime loss' }).getAttribute('href') ?? '';
    expect(downtime).toContain('/pla-analytics/losses?');
    expect(downtime).toContain('breakdown=loss-events');
    expect(downtime).toContain('oee=availability');
    expect(total.getByRole('link', { name: 'Quality loss' }).getAttribute('href')).toContain('/pla-analytics/reconciliation?');
    expect(within(screen.getByTestId('statement-total-unaccounted')).getByRole('link', { name: 'Reconciliation' })).toBeInTheDocument();
  });

  it('the help says where each figure leads and, on a declared window, that the loss kinds are reason-code labels', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Total' }));
    const dialog = screen.getByRole('dialog', { name: 'About the total' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'What it shows',
      'How the figures fit together',
      'Figures',
      'Where the figures lead',
      'Declared accounting',
      'Data basis',
      'When figures are missing',
    ]);
    expect(dialog).toHaveTextContent('Net accounted 32.00 t + unaccounted 0.00 t = shortfall 32.00 t');
    expect(dialog).toHaveTextContent('labels from the reason code');
  });

  it('lists one row per day under its day header, the unit once for the card, Revision as badges; a row expands to its statement and "Open the period ↗"', () => {
    renderPage();
    const perDay = screen.getByTestId('statement-rows');
    expect(perDay).toHaveAttribute('id', 'per-day');
    expect(within(perDay).getByRole('button', { name: 'About this card: Per day' })).toBeInTheDocument();
    expect(within(perDay).getByText('Figures in t')).toBeInTheDocument();
    expect(screen.getAllByTestId('statement-day').map((d) => d.querySelector('th')?.textContent)).toEqual(['28 Oct 2026', '29 Oct 2026']);
    const rows = screen.getAllByTestId('statement-table-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByTestId('statement-row-toggle')).toHaveTextContent('Day');
    expect(within(rows[1]).getByText('Provisional')).toBeInTheDocument();
    const cells = within(rows[1]).getAllByTestId(/^statement-cell-/).map((cell) => cell.textContent);
    // one tonnage precision on every PLA page: the plant's 2 decimals (owner D16, UI review 1.13)
    expect(cells).toEqual(['240.00', '208.00', '32.00', '23.00', '11.00', '6.00', '40.00', '−8.00', '32.00', '0.00']);
    fireEvent.click(within(rows[1]).getByTestId('statement-row-toggle'));
    const expansion = screen.getByTestId('statement-expansion');
    expect(within(expansion).getByTestId('statement-period-link')).toHaveAttribute('href', '/plans/plan-1/periods/p-29');
    expect(within(expansion).getByTestId('statement-period-link')).toHaveTextContent(/^Open the period$/);
    expect(within(expansion).getByTestId('statement-period-link').querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(expansion).getAllByTestId('statement-row')).toHaveLength(10);
    expect(within(expansion).getAllByTestId('statement-row')[0]).toHaveTextContent(/240\.00$/);
    expect(within(expansion).queryByTestId('statement-marker')).toBeNull();
  });

  it('drops the Revision column only when the whole window is approved (server counts), never from the rows loaded so far', () => {
    quality = { missingCount: 0, provisionalCount: 0, notes: [] };
    renderPage();
    expect(screen.queryByRole('columnheader', { name: 'Revision' })).toBeNull();
    quality = { missingCount: 0, provisionalCount: 1, notes: ['incomplete_periods'] };
  });

  it('focus=<period> opens that row expanded and marks it as the selected row', () => {
    renderPage(`${SEARCH}&focus=p-29&source=event:e-7`);
    expect(screen.getByTestId('statement-expansion')).toHaveAttribute('data-period-id', 'p-29');
    const focused = screen.getAllByTestId('statement-table-row')[1];
    expect(focused).toHaveAttribute('data-focused', 'true');
    expect(focused.className).toContain('bg-surface-selected');
  });

  it('with several units the row keeps the unit and the grain', () => {
    renderPage(SEARCH.replace('&units=u1', ''));
    expect(within(screen.getAllByTestId('statement-table-row')[1]).getByTestId('statement-row-toggle')).toHaveTextContent('HDPE Train · Day');
  });
});

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

/** UI review 2.1–2.4 (owner D15/D16, X5): Per day at 1000 and 390 px. */
describe('Per day at narrow widths (UI review 2.1–2.4)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([1000, 390])('at %i px the Revision badge sits in the Period cell, under the label, and the Revision column goes', (width) => {
    viewport(width);
    renderPage();
    expect(screen.queryByRole('columnheader', { name: 'Revision' })).toBeNull();
    const period = within(screen.getAllByTestId('statement-table-row')[1]).getByRole('rowheader');
    expect(within(period).getByTestId('statement-row-toggle')).toHaveTextContent('Day');
    expect(within(period).getByText('Provisional')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(11);
  });

  it('from 1280 px Revision keeps its own column', () => {
    viewport(1440);
    renderPage();
    expect(screen.getByRole('columnheader', { name: 'Revision' })).toBeInTheDocument();
    expect(within(within(screen.getAllByTestId('statement-table-row')[1]).getByRole('rowheader')).queryByText('Provisional')).toBeNull();
  });

  it('the Period column stays at the start edge while the figures scroll: header, rows and day headers', () => {
    viewport(390);
    renderPage();
    expect(screen.getByRole('columnheader', { name: 'Period' })).toHaveClass('sticky', 'start-0', 'bg-card');
    expect(within(screen.getAllByTestId('statement-table-row')[0]).getByRole('rowheader')).toHaveClass('sticky', 'start-0', 'bg-card');
    expect(within(screen.getAllByTestId('statement-day')[0]).getByText('28 Oct 2026')).toHaveClass('sticky');
  });

  it('a table wider than the card is a focusable region with an end fade (the control figure is off to the right)', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(1400);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(900);
    renderPage();
    expect(within(screen.getByTestId('statement-rows')).getByRole('region', { name: 'Per day (scrolls sideways)' })).toHaveAttribute('tabindex', '0');
    expect(within(screen.getByTestId('statement-rows')).getByTestId('scroll-fade-end')).toBeInTheDocument();
  });

  it('the header is the shared header band and stays at the top of the table while its rows scroll (2.3, 2.4)', () => {
    renderPage();
    const thead = screen.getByTestId('statement-table').querySelector('thead') as HTMLElement;
    expect(thead).toHaveClass('sticky', 'top-0');
    expect(screen.getByRole('columnheader', { name: 'Unaccounted' })).toHaveClass('uppercase', 'text-xs', 'text-muted-foreground');
    expect(screen.getByTestId('statement-table').closest('[data-testid="statement-scroll"]')?.className).toMatch(/max-h-/);
  });

  it('the Per day card says how the window is accounted: mixed across a cadence switch, or per day (P4 4.8)', () => {
    windowGrain = 'mixed';
    renderPage();
    expect(within(screen.getByTestId('statement-rows')).getByTestId('statement-rows-facts')).toHaveTextContent('Mixed: some periods per shift, some per day · Figures in t');
    windowGrain = null;
  });
});
