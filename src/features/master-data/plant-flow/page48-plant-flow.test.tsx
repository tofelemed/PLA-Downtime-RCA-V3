import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { PlantFlowPage } = await import('./plant-flow-page');

const year = new Date().getUTCFullYear();
const UNITS = [
  { id: 'u100', code: 'U100', name: 'unit100', retiredAt: null },
  { id: 'u200', code: 'U200', name: 'unit200', retiredAt: null },
  { id: 'u300', code: 'U300', name: 'unit300', retiredAt: null },
];
const BASE = { bufferName: null, usableInventory: null, minOperatingLevel: null, maxOperatingLevel: null, inventoryUom: null, drawRatePerHour: null, feedShare: null, refillRatePerHour: null, notes: null, rowVersion: 1, version: 1 };
const DRAFT = {
  ...BASE, id: 'fr-1', fromUnitId: 'u100', toUnitId: 'u200', routeRole: 'alternate', bufferName: 'Demo: segregated off-grade silo S-120',
  usableInventory: '40', minOperatingLevel: '5', maxOperatingLevel: '65', inventoryUom: 't', drawRatePerHour: '2',
  notes: 'Demo draft: awaits engineering approval before stops propagate along it.', state: 'draft', effectiveFrom: `${year}-11-26T02:30:00.000Z`, effectiveTo: null, createdBy: 'u-charlotte',
};
const DIRECT = { ...BASE, id: 'fr-2', fromUnitId: 'u200', toUnitId: 'u300', routeRole: 'feed', state: 'approved', effectiveFrom: `${year}-10-01T00:00:00.000Z`, effectiveTo: null, createdBy: 'u-charlotte' };
const RETIRED = {
  ...BASE, id: 'fr-3', fromUnitId: 'u100', toUnitId: 'u300', routeRole: 'feed', minOperatingLevel: '10', maxOperatingLevel: '50', inventoryUom: 't', drawRatePerHour: '3',
  state: 'retired', effectiveFrom: `${year}-09-01T00:00:00.000Z`, effectiveTo: `${year}-10-01T06:00:00.000Z`, createdBy: 'u-charlotte',
};
const APPROVED_BUFFER = { ...DRAFT, id: 'fr-0', state: 'approved', effectiveFrom: `${year}-08-01T00:00:00.000Z` };
const LEVELS = [
  { id: 'bl1', fromUnitId: 'u100', toUnitId: 'u200', observedAt: `${year}-11-14T06:10:00.000Z`, level: '38', uom: 't', source: 'manual', notes: null, createdBy: null, createdAt: `${year}-11-14T06:12:00.000Z` },
  { id: 'bl2', fromUnitId: 'u100', toUnitId: 'u200', observedAt: `${year}-11-13T06:10:00.000Z`, level: '41', uom: 't', source: 'signal', notes: null, createdBy: null, createdAt: `${year}-11-13T06:12:00.000Z` },
];

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path === '/api/v2/units') return jsonResponse(200, listPage(UNITS));
  if (path === '/api/v2/flow-routes') {
    return call.url.searchParams.get('state') === 'approved' ? jsonResponse(200, listPage([APPROVED_BUFFER, DIRECT])) : jsonResponse(200, listPage([DRAFT, DIRECT, RETIRED]));
  }
  if (path === '/api/v2/buffer-levels') return jsonResponse(200, listPage(LEVELS));
  return undefined;
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

const show = (path = '/master-data/plant-flow') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <PlantFlowPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const rowOf = async (id: string) => {
  await screen.findAllByTestId('flow-route-row');
  return document.getElementById(`flow-route-${id}`) as HTMLElement;
};
const routesCard = () => screen.getByTestId('flow-routes-card');

// Page 48 (owner D24; Plant & equipment › Plant flow, owner 14 Dec 2026): eyebrow, framed Routes and Buffer levels cards, the route facts (Ask 48.1), drafts decided on the approval page (Ask 48.2), period writers (Ask 48.3)
describe('page 48 · Plant flow', () => {
  beforeEach(() => {
    actAs('manager_approver');
    stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and "Plant & equipment", the Plant flow tab current, no "Add route" (the card\'s); no band', async () => {
    show();
    await screen.findAllByTestId('flow-route-row');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plant & equipment' })).toBeInTheDocument();
    const tabs = within(header).getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(tabs).getByRole('link', { name: 'Plant flow' })).toHaveAttribute('aria-current', 'page');
    expect(within(header).queryByRole('button', { name: /Add route/ })).toBeNull();
    expect(screen.queryByRole('group', { name: /scope/ })).toBeNull();
  });

  it('routes card: framed, one help (the cover rule) and "Add route" (small) in its head, no toggletip', async () => {
    show();
    await screen.findAllByTestId('flow-route-row');
    expect(routesCard()).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(within(routesCard()).getByRole('button', { name: /Add route/ })).toBeInTheDocument();
    expect(within(routesCard()).getAllByRole('button', { name: /^About this card:/ })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'About Routes' })).toBeNull();
  });

  it('cells: the route name alone (notes on hover), buffer, its levels in their own column, usable, no yield (P6), "From …", direct and unset buffer values', async () => {
    show();
    const draft = await rowOf('fr-1');
    const name = within(draft).getByTestId('flow-route-row');
    expect(name).toHaveTextContent(/^unit100 → unit200$/);
    expect(name).toHaveAttribute('title', DRAFT.notes);
    expect(draft.textContent).not.toContain(DRAFT.notes);
    expect(within(draft).getByText('Demo: segregated off-grade silo S-120')).toBeInTheDocument();
    expect(within(draft).getByText(/^5(\.0+)?–65(\.0+)? t$/)).toBeInTheDocument();
    expect(within(draft).queryByText(/^Levels /)).toBeNull();
    expect(within(draft).getByTitle('40')).toHaveTextContent(/40(\.0+)?\s?t/);
    expect(draft.textContent).not.toMatch(/yield/i);
    expect(screen.getByRole('table', { name: 'Material-flow routes' }).querySelectorAll('th')).toHaveLength(9);
    expect(screen.queryByRole('columnheader', { name: 'Yield' })).toBeNull();
    expect(within(draft).getByText('From 26 Nov 02:30')).toBeInTheDocument();
    expect(draft.textContent).not.toMatch(/open-ended/);
    const direct = await rowOf('fr-2');
    expect(within(direct).getByText('Direct (no buffer)')).toBeInTheDocument();
    const [, , , levels, usable, draw] = Array.from(direct.querySelectorAll('td'));
    expect(levels.textContent).toBe('');
    expect(usable.textContent).toBe('');
    expect(draw.textContent).toBe('');
    const retired = await rowOf('fr-3');
    expect(within(retired).getByText('Not set')).toBeInTheDocument();
  });

  it('actions (Ask 48.2): a draft reads "Review and decide ↗" to its approval page; approved rows keep Retire; retired rows nothing', async () => {
    show();
    const draft = await rowOf('fr-1');
    const decide = within(draft).getByRole('link', { name: 'Review and decide' });
    expect(decide).toHaveAttribute('href', '/approvals/flow-route/fr-1?back=%2Fmaster-data%2Fplant-flow%23flow-route-fr-1');
    expect(decide.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(draft).queryByTestId('approve-version')).toBeNull();
    expect(within(draft).queryByTestId('supersede')).toBeNull();
    const direct = await rowOf('fr-2');
    fireEvent.click(within(direct).getByRole('button', { name: 'Retire…' }));
    expect(await screen.findByRole('alertdialog', { name: 'Retire this flow route?' })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.queryByText('Retired — kept as history')).toBeNull();
  });

  it('a master-data administrator sees no decision on the draft', async () => {
    actAs('master_data_admin');
    show();
    const draft = await rowOf('fr-1');
    expect(within(draft).queryByRole('link', { name: 'Review and decide' })).toBeNull();
    expect(within(draft).queryByRole('button')).toBeNull();
  });

  it('anchors: every row keeps its flow-route anchor', async () => {
    show('/master-data/plant-flow#flow-route-fr-1');
    for (const id of ['fr-1', 'fr-2', 'fr-3']) expect(await rowOf(id)).not.toBeNull();
  });

  it('levels: the buffer named with its units; the source as a neutral badge in words', async () => {
    show();
    const table = await screen.findByRole('table', { name: 'Buffer levels' });
    await waitFor(() => expect(within(table).getAllByText('Demo: segregated off-grade silo S-120 · unit100 → unit200')).toHaveLength(2));
    expect(within(table).getByText('Manual')).toHaveAttribute('data-tone', 'neutral');
    expect(within(table).getByText('Signal')).toHaveAttribute('data-tone', 'neutral');
    expect(within(table).queryByText('manual')).toBeNull();
    const card = screen.getByTestId('buffer-levels-card');
    expect(within(card).queryByRole('button', { name: /^About this card:/ })).toBeNull();
    expect(within(card).getByTestId('buffer-level-new')).toHaveTextContent('Record level');
  });

  it('phone: routes and levels stack, the route facts in lines', async () => {
    viewport(390);
    show();
    const routes = await screen.findByRole('table', { name: 'Material-flow routes' });
    await waitFor(() => expect(within(routes).getAllByRole('columnheader')).toHaveLength(1));
    const draft = document.getElementById('flow-route-fr-1') as HTMLElement;
    expect(draft).toHaveTextContent('unit100 → unit200 · Alternate');
    expect(draft).toHaveTextContent(/usable 40(\.0+)? t/);
    expect(draft).toHaveTextContent(/draw 2(\.0+)? t\/h/);
    expect(draft).toHaveTextContent(/Levels 5(\.0+)?–65(\.0+)? t/);
    expect(draft.textContent).not.toMatch(/yield/i);
    expect(draft).toHaveTextContent('From 26 Nov 02:30');
    const levels = await screen.findByRole('table', { name: 'Buffer levels' });
    await waitFor(() => expect(within(levels).getAllByRole('columnheader')).toHaveLength(1));
  });

  it('roles (Ask 48.3): a production engineer reads the routes and records levels; a quality approver is refused', async () => {
    actAs('production_engineer');
    const { unmount } = show();
    await screen.findAllByTestId('flow-route-row');
    expect(screen.queryByRole('button', { name: /Add route/ })).toBeNull();
    expect(within(routesCard()).queryByRole('link', { name: 'Review and decide' })).toBeNull();
    expect(within(routesCard()).queryByRole('button', { name: 'Retire…' })).toBeNull();
    expect(screen.getByRole('button', { name: /Record level/ })).toBeInTheDocument();
    unmount();
    actAs('quality_approver');
    show();
    expect(screen.getByText('Your roles in this plant do not include Plant & equipment.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });
});
