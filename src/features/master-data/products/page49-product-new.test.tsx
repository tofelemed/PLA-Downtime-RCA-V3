import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = {
  organization: { id: 'o1', code: 'MAR', name: 'Marun' },
  tenant: { id: 'tenant-a', code: 'HDPE', name: 'HDPE plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { ProductDetailPage } = await import('./product-detail-page');

function reply(call: V2Call) {
  if (call.url.pathname === '/api/v2/products' && call.method === 'POST') {
    return jsonResponse(201, { id: 'p9', ...(call.body as object), isActive: true, rowVersion: 1 });
  }
  return undefined;
}

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/products/new']}>
        <Routes>
          <Route path="/master-data/products/new" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const fillIdentity = () => {
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'HDPE grade C' } });
  fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'HD7000' } });
};

/** Owner 14 Dec 2026: "Plant & equipment › New product", a step form; no preselected availability (Ask 49.2), no legacy part (Ask 49.1). */
describe('page 49 · New product', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(reply);
    // the radio group measures itself
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('title and steps Identity · Available to · Description · Review; the plant first; no legacy, unit or cost fields', () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'New product' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant & equipment');
    for (const step of ['Identity', 'Available to', 'Description', 'Review']) expect(screen.getAllByText(step).length).toBeGreaterThan(0);
    expect(screen.queryByText('Legacy values')).toBeNull();
    // 6.4c: the quantity unit is set on each profile, costs in the valuation rates
    expect(screen.queryByLabelText(/Unit of measure|Standard cost/)).toBeNull();
    const fields = screen.getAllByRole('combobox').concat(screen.getAllByRole('textbox'));
    const first = fields.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
    expect(first).toHaveAttribute('id', 'acting-plant');
  });

  it('neither choice made: Next waits on "Available to", saying why, and nothing is posted', async () => {
    show();
    fillIdentity();
    next();
    const part = await screen.findByRole('radiogroup', { name: 'Available to' });
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    expect(part).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByText('Choose who can use the product.')).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('"This plant only" and Create post the choice and no standard cost, then the success screen', async () => {
    show();
    fillIdentity();
    next();
    fireEvent.click(await screen.findByRole('radio', { name: /This plant only/ }));
    next();
    expect(screen.getByLabelText('Description')).toBeInTheDocument();
    next();
    expect(screen.getByTestId('product-review')).toHaveTextContent('This plant only');
    fireEvent.click(screen.getByRole('button', { name: 'Create product' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(body).toMatchObject({ availability: 'plant', code: 'HD7000', name: 'HDPE grade C' });
    expect(Object.keys(body).sort()).toEqual(['availability', 'code', 'description', 'family', 'name', 'spec']);
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Product created');
    expect(screen.getByRole('link', { name: 'View product' })).toHaveAttribute('href', '/master-data/products/p9');
    expect(screen.getByRole('button', { name: 'Add another' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Products' })).toHaveAttribute('href', '/master-data/products');
  });
});
