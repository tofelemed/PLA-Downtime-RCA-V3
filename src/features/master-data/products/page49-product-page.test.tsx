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

const HD5502 = { id: 'p1', code: 'HD5502', name: 'HDPE grade A', uom: 't', description: null, availability: 'plant', isActive: true, legacyStandardCost: null, rowVersion: 2 };
const PLE1 = { ...HD5502, id: 'ple1', code: 'PLE1', name: 'Pipe grade', availability: 'organization', legacyStandardCost: '812.5', family: 'HDPE pipe', spec: null, enabledAtPlant: false };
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

const band = () => screen.getByRole('group', { name: 'Product' });
const details = async () => (await screen.findByRole('heading', { level: 2, name: 'Details' })).closest('section') as HTMLElement;

// Page 49 (owner D24): the object band, the framed Details card in titled parts, the organization product's words, legacy read-only (Ask 49.1)
describe('page 49 · Product page', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    state.hold = false;
    state.fail = false;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('band: the product field, its status and availability, the way back; h1 "Product"; the browser tab names it', async () => {
    show('p1');
    await waitFor(() => expect(within(band()).getByRole('combobox', { name: 'Product' })).toHaveAttribute('placeholder', 'HD5502 — HDPE grade A'));
    const active = within(band()).getByText('Active');
    expect(active).toHaveAttribute('data-tone', 'info');
    expect(active.querySelector('svg')).not.toBeNull();
    expect(within(band()).getByText('This plant only')).toHaveAttribute('data-tone', 'neutral');
    // UI review 49.4: the two badges share one group centred on the field
    const badges = within(band()).getByTestId('product-band-badges');
    expect(badges).toHaveClass('self-center');
    expect(badges).toContainElement(active);
    expect(badges).toContainElement(within(band()).getByText('This plant only'));
    const exit = within(band()).getByRole('link', { name: 'Products' });
    expect(exit).toHaveAttribute('href', '/master-data/products');
    expect(exit.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Product' })).toBeInTheDocument();
    expect(document.title).toContain('HD5502 — HDPE grade A · Product');
    expect(screen.queryByText(/Available to:/)).toBeNull();
  });

  it('details: framed, Retire and one help in its head, Identity and folded Legacy values, 40 px, no plant field (UI review 49.2)', async () => {
    show('p1');
    const card = await details();
    expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(within(card).getByRole('button', { name: 'Retire product' })).toBeInTheDocument();
    expect(within(card).getAllByRole('button', { name: 'About this card: Details' })).toHaveLength(1);
    const legends = Array.from(card.querySelectorAll('fieldset > legend')).map((legend) => legend.textContent);
    expect(legends).toEqual(['Identity', 'Legacy values']);
    expect(within(card).getByRole('button', { name: 'Legacy values' })).toHaveAttribute('aria-expanded', 'false');
    for (const input of within(card).getAllByRole('textbox').filter((box) => box.tagName === 'INPUT')) expect(input).toHaveClass('h-10');
    expect(within(card).queryByRole('group', { name: 'Plant' })).toBeNull();
    expect(within(card).queryByText('Marun › HDPE plant')).toBeNull();
  });

  it('an organization product has no Organization field (UI review 49.2) and, for writers, says changes reach every plant', async () => {
    const { unmount } = show('ple1');
    const card = await details();
    expect(within(card).queryByRole('group', { name: 'Organization' })).toBeNull();
    expect(within(card).queryByText('Marun (all plants)')).toBeNull();
    expect(within(card).getByText('Changes apply to every plant of Marun.')).toBeInTheDocument();
    unmount();
    show('ple2');
    const retired = await details();
    expect(within(retired).queryByText('Changes apply to every plant of Marun.')).toBeNull();
  });

  it('legacy read-only (Ask 49.1): the standard cost as text; a name change PATCHes the name only', async () => {
    const { unmount } = show('ple1');
    let card = await details();
    fireEvent.click(within(card).getByRole('button', { name: 'Legacy values' }));
    const cost = within(card).getByRole('group', { name: 'Standard cost (unconfirmed)' });
    expect(cost).toHaveTextContent('812.5');
    expect(within(card).queryByLabelText('Standard cost (unconfirmed)', { selector: 'input' })).toBeNull();
    unmount();
    show('p1');
    card = await details();
    fireEvent.click(within(card).getByRole('button', { name: 'Legacy values' }));
    expect(within(within(card).getByRole('group', { name: 'Standard cost (unconfirmed)' })).getByText('Not set')).toBeInTheDocument();
    await waitFor(() => expect(within(card).getByLabelText(/^Name/)).toHaveValue('HDPE grade A'));
    fireEvent.change(within(card).getByLabelText(/^Name/), { target: { value: 'HDPE grade A1' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ name: 'HDPE grade A1' });
  });

  it('5.3a: an organization grade shows Family and, for writers, "Enabled at this plant"; switching it on PUTs the enablement', async () => {
    const { unmount } = show('ple1');
    const card = await details();
    await waitFor(() => expect(within(card).getByLabelText(/^Family/)).toHaveValue('HDPE pipe'));
    expect(within(card).getByLabelText(/^Spec/)).toHaveValue('');
    const toggle = within(card).getByRole('switch', { name: 'Enabled at this plant' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    await waitFor(() => expect(calls.some((call) => call.method === 'PUT' && call.url.pathname === '/api/v2/products/ple1/plant-enablement')).toBe(true));
    unmount();
    show('p1');
    const plant = await details();
    expect(within(plant).queryByRole('switch', { name: 'Enabled at this plant' })).toBeNull();
  });

  it('loading keeps the band ("Loading product…"); a failed read shows Retry under it', async () => {
    state.hold = true;
    const { unmount } = show('p1');
    expect(within(band()).getByRole('combobox', { name: 'Product' })).toHaveAttribute('placeholder', 'Loading product…');
    unmount();
    state.hold = false;
    state.fail = true;
    show('p1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(band()).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Product' })).toBeInTheDocument();
  });
});
