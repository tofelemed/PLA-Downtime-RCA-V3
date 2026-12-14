import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = {
  organization: { id: 'o1', code: 'MAR', name: 'Marun' },
  tenant: { id: 'tenant-a', code: 'HDPE', name: 'HDPE plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { ProductDetailPage } = await import('./product-detail-page');

const HD5502 = { id: 'p1', code: 'HD5502', name: 'HDPE grade A', description: null, availability: 'plant', isActive: true, rowVersion: 2 };
const PLE1 = { ...HD5502, id: 'ple1', code: 'PLE1', name: 'Pipe grade', availability: 'organization', family: 'HDPE pipe', spec: null, enabledAtPlant: false };
const RETIRED_SHARED = { ...PLE1, id: 'ple2', code: 'PLE2', name: 'Old pipe grade', isActive: false };

const state = vi.hoisted(() => ({ hold: false, fail: false }));

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path === '/api/v2/products') return jsonResponse(200, listPage([HD5502, PLE1]));
  if (path === '/api/v2/products/ple1/plant-enablement' && call.method === 'PUT') return jsonResponse(200, { ...PLE1, enabledAtPlant: true });
  const detail = /^\/api\/v2\/products\/([\w-]+)$/.exec(path);
  if (!detail) return undefined;
  if (call.method === 'PATCH') return jsonResponse(200, { ...HD5502, ...(call.body as object), rowVersion: 3 });
  // a read that never answers: the page stays loading
  if (state.hold) return new Promise<Response>(() => undefined) as unknown as Response;
  if (state.fail) return jsonResponse(500, errorBody('INTERNAL', 'Boom'));
  return jsonResponse(200, [HD5502, PLE1, RETIRED_SHARED].find((product) => product.id === detail[1]));
}

const show = (id: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[`/master-data/products/${id}`]}>
        <Routes>
          <Route path="/master-data/products/:productId" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const header = () => screen.getByRole('banner');
const details = () => screen.getByTestId('product-details-card');
const edit = async () => fireEvent.click(await screen.findByTestId('product-edit'));

/** Owner 14 Dec 2026: "Plant & equipment › <product>", facts as label + value rows, Retire and Edit top right. */
describe('page 49 · Product page', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    state.hold = false;
    state.fail = false;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('title: the parent link, the name, its status and availability badges; Retire and Edit top right; the browser tab names it', async () => {
    show('p1');
    expect(await screen.findByRole('heading', { level: 1, name: 'HDPE grade A' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant & equipment');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/products');
    const badges = within(header()).getByTestId('product-badges');
    expect(within(badges).getByText('Active')).toHaveAttribute('data-tone', 'info');
    expect(within(badges).getByText('This plant only')).toHaveAttribute('data-tone', 'neutral');
    expect(within(header()).getByRole('button', { name: 'Retire product' })).toBeInTheDocument();
    expect(within(header()).getByTestId('product-edit')).toBeInTheDocument();
    expect(document.title).toContain('HDPE grade A · HD5502 · Product');
  });

  it('details: framed, no help, the facts as rows (no unit of measure, standard cost or plant, 6.4c / UI review 49.2)', async () => {
    show('p1');
    const facts = await screen.findByTestId('product-facts');
    expect(details()).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(within(details()).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(facts).getByText('HD5502')).toHaveClass('font-mono');
    expect(within(facts).getByText('Family').nextElementSibling).toHaveTextContent('Not set');
    expect(within(details()).queryByText(/Legacy values|Standard cost|Unit of measure/)).toBeNull();
    expect(within(details()).queryByText('Marun › HDPE plant')).toBeNull();
  });

  it('an organization product: one "!" saying changes reach every plant; a retired one does not say it', async () => {
    const { unmount } = show('ple1');
    await screen.findByTestId('product-facts');
    expect(screen.getByTestId('product-notice')).toHaveAccessibleName('Changes apply to every plant of Marun.');
    unmount();
    show('ple2');
    await screen.findByTestId('product-facts');
    expect(screen.getByTestId('product-notice')).toHaveAccessibleName('Retired: restore the product to change it.');
    expect(screen.queryByTestId('product-edit')).toBeNull();
  });

  it('Edit: the form (no legacy, unit or cost fields); a name change PATCHes the name only', async () => {
    show('p1');
    await edit();
    const form = within(details()).getByRole('form', { name: 'Edit product' });
    expect(within(form).queryByText(/Legacy values|Standard cost|Unit of measure/)).toBeNull();
    expect(within(form).getByLabelText(/^Name/)).toHaveValue('HDPE grade A');
    fireEvent.change(within(form).getByLabelText(/^Name/), { target: { value: 'HDPE grade A1' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ name: 'HDPE grade A1' });
  });

  it('5.3a: an organization grade shows Family and, for writers, "Enabled at this plant"; switching it on PUTs the enablement', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const { unmount } = show('ple1');
    const facts = await screen.findByTestId('product-facts');
    expect(within(facts).getByText('HDPE pipe')).toBeInTheDocument();
    const toggle = within(facts).getByRole('switch', { name: 'Enabled at this plant' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    await waitFor(() => expect(calls.some((call) => call.method === 'PUT' && call.url.pathname === '/api/v2/products/ple1/plant-enablement')).toBe(true));
    unmount();
    show('p1');
    await screen.findByTestId('product-facts');
    expect(screen.queryByRole('switch', { name: 'Enabled at this plant' })).toBeNull();
  });

  it('loading names the page "Product"; a failed read shows Retry', async () => {
    state.hold = true;
    const { unmount } = show('p1');
    expect(screen.getByRole('heading', { level: 1, name: 'Product' })).toBeInTheDocument();
    unmount();
    state.hold = false;
    state.fail = true;
    show('p1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Product' })).toBeInTheDocument();
  });
});
