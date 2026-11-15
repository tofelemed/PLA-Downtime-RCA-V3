import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, setSelection: vi.fn(), loading: false }) }));

const { ProductsPage } = await import('./products-page');

const PRODUCTS = [
  { id: 'p1', code: 'HD5502', name: 'HDPE grade A', uom: 't', availability: 'plant', isActive: true, description: null },
  { id: 'p2', code: 'HD6070', name: 'HDPE grade B', uom: 't', availability: 'plant', isActive: true, description: null },
  { id: 'ple1', code: 'PLE1', name: 'Pipe grade', uom: 't', availability: 'organization', isActive: true, description: null },
  { id: 'p4', code: 'OFF', name: 'Off-grade', uom: null, availability: 'plant', isActive: true, description: null },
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

const show = (path = '/master-data/products') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <ProductsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const headers = () => within(screen.getByRole('table', { name: 'Products' })).getAllByRole('columnheader');

// Page 49 (owner D24): eyebrow header, the list band, one framed card with its help, neutral availability, stacked rows, Ask 47.2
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

  it('header: the eyebrow and the title, no breadcrumb, no header action', async () => {
    show();
    await screen.findByText('HDPE grade A');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(within(header).queryByRole('link', { name: /Add product/ })).toBeNull();
  });

  it('band: search, Status and Sort, unlabelled', async () => {
    show();
    await screen.findByText('HDPE grade A');
    const band = screen.getByRole('group', { name: 'Products scope' });
    expect(within(band).getByRole('searchbox', { name: 'Search products' })).toBeInTheDocument();
    expect((within(band).getByRole('combobox', { name: 'Status' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('Active');
    expect((within(band).getByRole('combobox', { name: 'Sort' }) as HTMLSelectElement).selectedOptions[0].textContent).toBe('Code (A–Z)');
    for (const word of ['Search', 'Status', 'Sort']) expect(screen.queryByText(word, { selector: 'label:not(.sr-only)' })).toBeNull();
  });

  it('card: "Add product" and one help in its head; the help keeps the sharing rule', async () => {
    show();
    await screen.findByText('HDPE grade A');
    const card = screen.getByTestId('products-card');
    expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(within(card).getByRole('link', { name: /Add product/ })).toHaveAttribute('href', '/master-data/products/new');
    const help = within(card).getAllByRole('button', { name: 'About this card: Products' });
    expect(help).toHaveLength(1);
    fireEvent.click(help[0]);
    expect(within(screen.getByRole('dialog')).getByText(/Production profiles and plans use the plant's own products\./)).toBeInTheDocument();
  });

  it('cells: the code as an identifier, availability as neutral badges, "Not set" for a missing unit', async () => {
    show();
    const code = await screen.findByText('HD5502');
    expect(code).toHaveClass('font-mono');
    const table = screen.getByRole('table', { name: 'Products' });
    expect(within(table).getAllByText('This plant only')[0]).toHaveAttribute('data-tone', 'neutral');
    expect(within(table).getByText('All plants of the organization')).toHaveAttribute('data-tone', 'neutral');
    expect(within(within(table).getByText('Off-grade').closest('tr') as HTMLElement).getByText('Not set')).toBeInTheDocument();
    expect(within(table).queryByText('—')).toBeNull();
  });

  it('phone: one stacked column; the band folds into one button', async () => {
    viewport(390);
    show();
    await screen.findByText(/HDPE grade A/);
    expect(headers()).toHaveLength(1);
    const first = screen.getAllByTestId('product-stacked')[0];
    expect(within(first).getByRole('link', { name: 'HD5502 — HDPE grade A' })).toBeInTheDocument();
    // UI review 49.3: the phone line names the fact; the wide table keeps "t" and "Not set" under its heading
    expect(within(first).getByText('Measured in t')).toBeInTheDocument();
    expect(within(first).getByText('This plant only')).toHaveAttribute('data-tone', 'neutral');
    const offGrade = screen.getAllByTestId('product-stacked').find((row) => row.textContent?.includes('Off-grade')) as HTMLElement;
    expect(within(offGrade).getByText('Unit of measure not set')).toBeInTheDocument();
    expect(screen.queryByText('Unit not set')).toBeNull();
    expect(screen.getByRole('button', { name: 'Products scope: Active · Code (A–Z)' })).toBeInTheDocument();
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
    expect(screen.getByRole('link', { name: /Add product/ })).toBeInTheDocument();
    unmount();
    actAs('production_accountant');
    show();
    expect(screen.getByText('Your roles in this plant do not include Products.')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Configuration')).toBeInTheDocument();
  });
});
