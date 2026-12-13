import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

const fillIdentity = () => {
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'HDPE grade C' } });
  fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'HD7000' } });
};

// Page 49 (owner D24): no band; Identity · Description · Available to; no preselected availability (Ask 49.2); no legacy part (Ask 49.1)
describe('page 49 · New product', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(reply);
    // the radio group measures itself
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('no band; parts Identity · Available to, no Legacy values; neither choice made', () => {
    show();
    expect(screen.getByRole('heading', { level: 1, name: 'Create product' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Product' })).toBeNull();
    const form = screen.getByRole('form', { name: 'Create product' });
    const legends = Array.from(form.querySelectorAll('fieldset > legend')).map((legend) => legend.textContent);
    expect(legends).toEqual(['Identity', 'Available to']);
    expect(screen.queryByText('Legacy values')).toBeNull();
    // 6.4c: the quantity unit is set on each profile, costs in the valuation rates
    expect(screen.queryByLabelText(/Unit of measure|Standard cost/)).toBeNull();
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    // UI review 49.2: Create keeps its Plant field first, since it chooses the acting plant
    const identity = form.querySelector('fieldset') as HTMLElement;
    expect(identity.querySelector('label')).toHaveTextContent('Plant');
  });

  it('submitting without a choice marks the part and posts nothing', async () => {
    show();
    fillIdentity();
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    const part = screen.getByRole('radiogroup', { name: 'Available to' });
    expect(await within(screen.getByRole('form', { name: 'Create product' })).findByText('Choose who can use the product.')).toBeInTheDocument();
    expect(part).toHaveAttribute('aria-invalid', 'true');
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('"This plant only" and Create post the choice and no standard cost; the result dialog is unchanged', async () => {
    show();
    fillIdentity();
    fireEvent.click(screen.getByRole('radio', { name: /This plant only/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(body).toMatchObject({ availability: 'plant', code: 'HD7000', name: 'HDPE grade C' });
    expect(Object.keys(body).sort()).toEqual(['availability', 'code', 'description', 'family', 'name', 'spec']);
    const dialog = await screen.findByTestId('save-result-dialog');
    expect(within(dialog).getByText('Product created')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'View product' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add another' })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Back to Products' })).toBeInTheDocument();
  });
});
