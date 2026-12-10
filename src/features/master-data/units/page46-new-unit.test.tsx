import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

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

beforeEach(() => {
  // the Radix switch "Counts in plant total" (5.7b) measures its hidden input
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  calls = stubV2Fetch((call) => {
    if (call.method === 'POST' && call.url.pathname === '/api/v2/units') return jsonResponse(201, CREATED);
    if (call.url.pathname === '/api/v2/sites') return jsonResponse(200, listPage(SITES));
    return undefined;
  });
});
afterEach(() => { vi.unstubAllGlobals(); actAs('SuperAdmin'); });

describe('page 46 new unit', () => {
  it('eyebrow and title, no band, the untitled plant part (with its hint) and "Unit", no code import hint', async () => {
    show();
    const heading = await screen.findByRole('heading', { level: 1, name: 'Create production unit' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('group', { name: 'Production unit' })).toBeNull();
    // UI review 46.6: "Plant" once, the field's label; the part keeps its rule but no title
    expect(screen.queryByRole('group', { name: 'Plant' })).toBeNull();
    expect(screen.getAllByText('Plant', { exact: true })).toHaveLength(1);
    const field = screen.getByRole('combobox', { name: 'Plant' });
    expect(document.getElementById(field.getAttribute('aria-describedby') ?? '')).toHaveTextContent('The unit is created in this plant, the one selected in the header.');
    expect(screen.queryByRole('button', { name: /^About (?!this card)/ })).toBeNull();
    expect(screen.getByRole('group', { name: 'Unit' })).toBeInTheDocument();
    expect(screen.queryByText(/Rate import files name the unit/)).toBeNull();
  });

  it('Create posts today’s body, the default site as null', async () => {
    show();
    await screen.findByRole('heading', { level: 1, name: 'Create production unit' });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ code: 'EXT-2', name: 'Extruder 2', siteId: null });
  });
});
