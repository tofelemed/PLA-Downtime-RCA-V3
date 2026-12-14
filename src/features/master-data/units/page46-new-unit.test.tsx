import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = {
  organization: { id: 'o1', code: 'MPC', name: 'Marun' },
  tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { UnitDetailPage } = await import('./unit-detail-page');

const SITES = [{ id: 's1', name: 'HDPE plant', timezone: 'Asia/Tehran', operationalDayStart: '06:00:00', isDefault: true, unitCount: 2 }];
const CREATED = {
  id: 'u9', code: 'EXT-2', name: 'Extruder 2', siteId: null, siteName: 'HDPE plant', description: null, retiredAt: null, rowVersion: 1,
  createdAt: '2026-11-14T00:00:00Z', updatedAt: '2026-11-14T00:00:00Z',
};

let calls: V2Call[];
const world = { refuse: false };
const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={['/master-data/units/new']}>
        <Routes>
          <Route path="/master-data/units/new" element={<UnitDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));

beforeEach(() => {
  // the Radix switch "Counts in plant total" (5.7b) measures its hidden input
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  world.refuse = false;
  calls = stubV2Fetch((call) => {
    if (call.method === 'POST' && call.url.pathname === '/api/v2/units') {
      if (world.refuse) return jsonResponse(409, { ...errorBody('MASTER_DATA_CODE_EXISTS', 'Code exists'), fieldErrors: [{ field: 'code', message: 'exists' }] });
      return jsonResponse(201, CREATED);
    }
    if (call.url.pathname === '/api/v2/sites') return jsonResponse(200, listPage(SITES));
    return undefined;
  });
});
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

/** Owner 14 Dec 2026: "Plant & equipment › New unit" is a step form with a success and a failure screen. */
describe('page 46 new unit', () => {
  it('title: the parent link and "New unit"; steps Unit · Site & plant total · Review; no hint text under the fields', async () => {
    show();
    expect(await screen.findByRole('heading', { level: 1, name: 'New unit' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant & equipment');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/units');
    for (const step of ['Unit', 'Site & plant total', 'Review']) expect(screen.getByText(step)).toBeInTheDocument();
    const plant = screen.getByRole('combobox', { name: 'Plant' });
    expect(plant).toHaveAttribute('title', 'The unit is created in this plant, the one selected in the header.');
    expect(screen.queryByText('The unit is created in this plant, the one selected in the header.')).toBeNull();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('Next waits for the name and the code, saying why', async () => {
    show();
    await screen.findByRole('heading', { level: 1, name: 'New unit' });
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByText('Name is required.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    // the code follows the name
    expect(screen.getByLabelText(/^Gateway code/)).toHaveValue('EXTRUDER-2');
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('Create posts today’s body, the default site as null, then the success screen', async () => {
    show();
    await screen.findByRole('heading', { level: 1, name: 'New unit' });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-2' } });
    next();
    expect(await screen.findByRole('switch', { name: 'Counts in plant total' })).toBeChecked();
    next();
    expect(screen.getByTestId('unit-review')).toHaveTextContent('EXT-2');
    fireEvent.click(screen.getByRole('button', { name: 'Create unit' }));
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Unit created');
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ code: 'EXT-2', name: 'Extruder 2', siteId: null, countsInPlantTotal: true });
    expect(screen.getByRole('link', { name: 'View unit' })).toHaveAttribute('href', '/master-data/units/u9');
    expect(screen.getByRole('link', { name: 'Back to Production units' })).toHaveAttribute('href', '/master-data/units');
  });

  it('a refusal: the failure screen, then back to the step with the refused code', async () => {
    world.refuse = true;
    show();
    await screen.findByRole('heading', { level: 1, name: 'New unit' });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    next();
    next();
    fireEvent.click(screen.getByRole('button', { name: 'Create unit' }));
    expect(await screen.findByTestId('step-result-error')).toHaveTextContent('The unit was not created');
    fireEvent.click(screen.getByTestId('create-refused-back'));
    await waitFor(() => expect(screen.getByLabelText(/^Gateway code/)).toBeInTheDocument());
    expect(screen.getByText(/This code is already used/)).toBeInTheDocument();
  });
});
