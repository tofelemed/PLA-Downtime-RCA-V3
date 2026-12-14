import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, setSelection: vi.fn(), loading: false }) }));

const { AssetDetailPage } = await import('./asset-detail-page');
const { UnitDetailPage } = await import('../units/unit-detail-page');
const { UnitAssetsSection } = await import('../units/unit-assets-section');
const { PlantNode } = await import('../hierarchy/plant-node');

const ASSET = { id: 'a1', code: 'GB-1', name: 'Gearbox', unitId: 'u1', retiredAt: null, rowVersion: 1 };

function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (node: JSX.Element, path: string, route: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <Routes>
          <Route path={route} element={node} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const fromUnit = `back=${encodeURIComponent('/master-data/units/u1')}`;

// SETUP_UX_FIXES Phase 3: a record opened from a unit (or the hierarchy) returns there, and the area tab row stays
describe('asset and unit pages return to where they were opened', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    // the unit form's "Counts in plant total" switch measures itself (Radix, 5.7b); jsdom has no ResizeObserver
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    stubV2Fetch((call) => {
      if (call.url.pathname === '/api/v2/assets/a1') return jsonResponse(200, ASSET);
      if (call.url.pathname === '/api/v2/assets') return jsonResponse(200, listPage([ASSET]));
      return jsonResponse(200, listPage([]));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('"New asset" of a unit: the parent link and Cancel return to the unit', async () => {
    show(<AssetDetailPage />, `/master-data/assets/new?unitId=u1&${fromUnit}`, '/master-data/assets/new');
    expect(screen.queryByTestId('page-back')).toBeNull();
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/units/u1');
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Production unit');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/master-data\/units\/u1$/));
  });

  it('without an origin the parent reads "Plant & equipment" and Cancel goes back to the asset list', async () => {
    show(<AssetDetailPage />, '/master-data/assets/new', '/master-data/assets/new');
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant & equipment');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/assets');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/master-data\/assets$/));
  });

  it('an asset opened from a unit: "Production unit › Gearbox", the parent returning to the unit', async () => {
    show(<AssetDetailPage />, `/master-data/assets/a1?${fromUnit}`, '/master-data/assets/:assetId');
    expect(await screen.findByRole('heading', { level: 1, name: 'Gearbox' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Production unit');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/units/u1');
  });

  it('the unit page hands its address to "New asset" and to the asset rows', async () => {
    show(<UnitAssetsSection unitId="u1" canAdd />, '/master-data/units/u1', '/master-data/units/:unitId');
    expect(screen.getByRole('link', { name: 'New asset' })).toHaveAttribute('href', `/master-data/assets/new?unitId=u1&${fromUnit}`);
    const row = await screen.findByRole('row', { name: /Gearbox/ });
    fireEvent.click(within(row).getByText('Gearbox'));
    expect(screen.getByTestId('location')).toHaveTextContent(`/master-data/assets/a1?${fromUnit}`);
  });

  it('the plant hierarchy hands its address to "Add unit", like its asset adds', () => {
    const organization = { id: 'o1', code: 'MAR', name: 'Marun' };
    const plant = { id: 't1', code: 'HDPE', name: 'Marun HDPE', organizationId: 'o1', canEdit: false };
    show(
      <ul><PlantNode organization={organization} plant={plant} acting level={0} canWrite onSwitch={() => undefined} /></ul>,
      '/setup/hierarchy',
      '/setup/hierarchy',
    );
    expect(screen.getByRole('link', { name: 'Add unit to Marun HDPE' })).toHaveAttribute('href', `/master-data/units/new?back=${encodeURIComponent('/setup/hierarchy')}`);
  });

  it('"Add unit" in the plant hierarchy: the new-unit parent link reads "Plant hierarchy"', () => {
    show(<UnitDetailPage />, `/master-data/units/new?back=${encodeURIComponent('/setup/hierarchy')}`, '/master-data/units/new');
    expect(screen.queryByTestId('page-back')).toBeNull();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant hierarchy');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/setup/hierarchy');
  });
});
