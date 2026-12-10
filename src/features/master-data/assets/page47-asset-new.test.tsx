import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = {
  organization: { id: 'o1', code: 'MAR', name: 'Marun' },
  tenant: { id: 'tenant-a', code: 'HDPE', name: 'HDPE plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { AssetDetailPage } = await import('./asset-detail-page');

const UNITS = [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', retiredAt: null }];

function reply(call: V2Call) {
  if (call.url.pathname === '/api/v2/units') return jsonResponse(200, listPage(UNITS));
  if (call.url.pathname === '/api/v2/assets' && call.method === 'POST') return jsonResponse(201, { id: 'a9', ...(call.body as object), retiredAt: null, rowVersion: 1 });
  return undefined;
}

const show = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/master-data/assets/new" element={<AssetDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

// Page 47 (owner D24): no band on the new-asset page; Plant first without its ⓘ; criticality starts at "Not set" (Ask 47.1)
describe('page 47 · New asset', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('no band; the Details card starts with Plant and has no Plant toggletip', async () => {
    show('/master-data/assets/new');
    expect(screen.getByRole('heading', { level: 1, name: 'Create asset' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Asset' })).toBeNull();
    const card = screen.getByRole('heading', { level: 2, name: 'Details' }).closest('section') as HTMLElement;
    const identity = within(card).getByRole('group', { name: 'Identity' });
    const fields = within(identity).getAllByRole('combobox').concat(within(identity).getAllByRole('textbox'));
    const first = fields.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
    expect(first).toHaveAttribute('id', 'acting-plant');
    expect(screen.queryByRole('button', { name: 'About Plant' })).toBeNull();
  });

  it('a new asset starts as Equipment, In operation (stored "Active") and criticality "Not set"; Create sends no criticality; the result dialog is unchanged', async () => {
    show('/master-data/assets/new?unitId=u1');
    expect(screen.getByRole('combobox', { name: 'Asset type' })).toHaveTextContent('Equipment');
    // UI review 47.6: the stored "Active" reads "In operation"; the body below still sends "Active"
    expect(screen.getByRole('combobox', { name: 'Operating status' })).toHaveTextContent('In operation');
    expect(screen.getByRole('combobox', { name: 'Criticality' })).toHaveTextContent('Not set');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Main drive' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT1-Main' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(body.criticality ?? null).toBeNull();
    expect(body).toMatchObject({ assetType: 'Equipment', status: 'Active', unitId: 'u1' });
    const dialog = await screen.findByTestId('save-result-dialog');
    expect(within(dialog).getByText('Asset created')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'View asset' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add another' })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Back to Assets' })).toBeInTheDocument();
  });

  it('Cancel returns where the page was opened from', () => {
    const back = `back=${encodeURIComponent('/master-data/units/u1')}`;
    show(`/master-data/assets/new?unitId=u1&${back}`);
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/master-data/units/u1');
    expect(screen.queryByTestId('page-back')).toBeNull();
  });
});
