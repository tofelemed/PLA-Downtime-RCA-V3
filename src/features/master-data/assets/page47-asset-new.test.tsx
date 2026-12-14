import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

/** Owner 14 Dec 2026: "Plant & equipment › New asset" is a step form; criticality starts at "Not set" (Ask 47.1). */
describe('page 47 · New asset', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('title and steps Identity · Classification · Make & location · Review; the first field is the plant', async () => {
    show('/master-data/assets/new');
    expect(screen.getByRole('heading', { level: 1, name: 'New asset' })).toBeInTheDocument();
    for (const step of ['Identity', 'Classification', 'Make & location', 'Review']) expect(screen.getByText(step)).toBeInTheDocument();
    const fields = screen.getAllByRole('combobox').concat(screen.getAllByRole('textbox'));
    const first = fields.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
    expect(first).toHaveAttribute('id', 'acting-plant');
    expect(screen.queryByRole('button', { name: 'About Plant' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('Equipment, In operation (stored "Active"), criticality "Not set"; Create sends no criticality, then the success screen', async () => {
    show('/master-data/assets/new?unitId=u1');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Main drive' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT1-Main' } });
    next();
    expect(await screen.findByRole('combobox', { name: 'Asset type' })).toHaveTextContent('Equipment');
    // UI review 47.6: the stored "Active" reads "In operation"; the body below still sends "Active"
    expect(screen.getByRole('combobox', { name: 'Operating status' })).toHaveTextContent('In operation');
    expect(screen.getByRole('combobox', { name: 'Criticality' })).toHaveTextContent('Not set');
    next();
    expect(screen.getByLabelText('Manufacturer')).toBeInTheDocument();
    next();
    expect(screen.getByTestId('asset-review')).toHaveTextContent('EXT1-Main');
    fireEvent.click(screen.getByRole('button', { name: 'Create asset' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const body = calls.find((call) => call.method === 'POST')?.body ?? {};
    expect(body.criticality ?? null).toBeNull();
    expect(body).toMatchObject({ assetType: 'Equipment', status: 'Active', unitId: 'u1', code: 'EXT1-Main', name: 'Main drive' });
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Asset created');
    expect(screen.getByRole('link', { name: 'View asset' })).toHaveAttribute('href', '/master-data/assets/a9');
    expect(screen.getByRole('button', { name: 'Add another' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Assets' })).toHaveAttribute('href', '/master-data/assets');
  });

  it('a reader opening the address is told why, with no form', () => {
    actAs('operator');
    show('/master-data/assets/new');
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  });
});
