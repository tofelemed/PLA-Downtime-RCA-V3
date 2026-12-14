import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, setSelection: vi.fn(), loading: false }) }));

const { ProductsPage } = await import('./products-page');

const PRODUCTS = [
  { id: 'p1', code: 'HD5502', name: 'HDPE grade A', availability: 'plant', isActive: true, description: null },
  { id: 'p2', code: 'HD6070', name: 'HDPE grade B', availability: 'plant', isActive: true, description: null },
  { id: 'ple1', code: 'PLE1', name: 'Pipe grade', availability: 'organization', isActive: true, description: null },
  { id: 'p4', code: 'OFF', name: 'Off-grade', availability: 'plant', isActive: true, description: null },
];

const state = vi.hoisted(() => ({ fail: false }));

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/master-data/products') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <ProductsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const headers = () => within(screen.getByRole('table', { name: 'Products' })).getAllByRole('columnheader');

/** Owner 14 Dec 2026: Configuration › Plant & equipment › Products; three filters in the card head; no "?". */
describe('page 49 · Products list', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    state.fail = false;
    stubV2Fetch((call) => {
      if (call.url.pathname !== '/api/v2/products') return undefined;
      return state.fail ? jsonResponse(500, errorBody('INTERNAL', 'Boom')) : jsonResponse(200, listPage(PRODUCTS));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow and "Plant & equipment", the Products tab current; "New product" at the right end of the card head', async () => {
    show();
    await screen.findByText('HDPE grade A');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plant & equipment' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    const tabs = within(header).getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(tabs).getByRole('link', { name: 'Products' })).toHaveAttribute('aria-current', 'page');
    expect(within(header).queryByRole('link', { name: /New product/ })).toBeNull();
    expect(within(screen.getByTestId('products-card')).getByRole('link', { name: /New product/ })).toHaveAttribute('href', '/master-data/products/new');
  });

  it('card head: search, Status and Sort, unlabelled; no help', async () => {
    show();
    await screen.findByText('HDPE grade A');
    const card = screen.getByTestId('products-card');
    expect(card).toHaveClass('rounded-xl', 'border', 'bg-card');
    const filters = within(card).getByRole('group', { name: 'Products filters' });
    expect(within(filters).getByRole('searchbox', { name: 'Search products' })).toBeInTheDocument();
    expect(within(filters).getByRole('combobox', { name: 'Status' })).toHaveDisplayValue('Active');
    expect(within(filters).getByRole('combobox', { name: 'Sort' })).toHaveDisplayValue('Code (A–Z)');
    for (const word of ['Search', 'Status', 'Sort']) expect(screen.queryByText(word, { selector: 'label:not(.sr-only)' })).toBeNull();
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('cells: the code as an identifier, the name plain, availability as neutral badges, no unit of measure column (6.4c)', async () => {
    show();
    const code = await screen.findByText('HD5502');
    expect(code).toHaveClass('font-mono');
    const table = screen.getByRole('table', { name: 'Products' });
    expect(within(table).queryByRole('link')).toBeNull();
    expect(within(table).getAllByText('This plant only')[0]).toHaveAttribute('data-tone', 'neutral');
    expect(within(table).getByText('All plants of the organization')).toHaveAttribute('data-tone', 'neutral');
    expect(within(table).queryByRole('columnheader', { name: 'Unit of measure' })).toBeNull();
    expect(within(table).queryByText('—')).toBeNull();
  });

  it('the whole row opens the product', async () => {
    show();
    fireEvent.click(await screen.findByText('HD6070'));
    expect(screen.getByTestId('location')).toHaveTextContent('/master-data/products/p2');
  });

  it('phone: one stacked column', async () => {
    viewport(390);
    show();
    const first = (await screen.findAllByTestId('product-stacked'))[0];
    expect(headers()).toHaveLength(1);
    expect(first).toHaveTextContent('HDPE grade A · HD5502');
    // 6.4c: the quantity unit lives on each profile, so the phone line carries no unit of measure
    expect(within(first).getByText('This plant only')).toHaveAttribute('data-tone', 'neutral');
    expect(screen.queryByText(/Measured in|Unit of measure not set/)).toBeNull();
  });

  it('error: Retry, never the empty text', async () => {
    state.fail = true;
    show();
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.queryByText('No product with this status yet.')).toBeNull();
  });

  it('roles (Ask 47.2): a manager approver opens the list and adds; a production accountant is refused', async () => {
    actAs('manager_approver');
    const { unmount } = show();
    await screen.findByText('HDPE grade A');
    expect(screen.getByRole('link', { name: /New product/ })).toBeInTheDocument();
    unmount();
    actAs('production_accountant');
    show();
    expect(screen.getByText('Your roles in this plant do not include Plant & equipment.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });
});
