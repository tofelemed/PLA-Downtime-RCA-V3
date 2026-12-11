import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

const selection = {
  organization: { id: 'o1', code: 'OWN', name: 'Own organization' },
  tenant: { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' },
};
/** read-only master-data users (the plant administrators without a master-data writer role) */
const writer = vi.hoisted(() => ({ value: true }));
const retiredUnit = vi.hoisted(() => ({ value: false }));
vi.mock('./hooks/use-master-data-writer', () => ({ useMasterDataWriter: () => writer.value }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { UnitDetailPage } = await import('./units/unit-detail-page');
const { AssetDetailPage } = await import('./assets/asset-detail-page');
const { ProductDetailPage } = await import('./products/product-detail-page');

const UNIT = {
  id: 'u1', code: 'EXT-1', name: 'Extruder 1', siteId: null, siteName: 'Main site', description: 'Main line',
  retiredAt: null, rowVersion: 2, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
};
const ASSET = { id: 'a1', code: 'GB-1', name: 'Gearbox', unitId: 'u1', description: null, assetType: 'Equipment', criticality: 'High', status: null, retiredAt: null, rowVersion: 1 };
const PRODUCT = { id: 'p1', code: 'HD5502', name: 'HDPE grade A', description: null, availability: 'organization', isActive: true, rowVersion: 1 };
const SITES = [{ id: 's-main', name: 'Main site', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: true, unitCount: 1 }];
const DEFINITION = {
  id: 'd1', entityType: 'Unit', name: 'room', displayName: 'Room', description: 'Where the unit stands.', dataType: 'text', isRequired: false,
  defaultValue: null, validationRules: {}, selectOptions: [], isActive: true,
};

const show = (node: JSX.Element, path: string, route: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Plant & equipment record pages (cleanup 25 Oct 2026)', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    // the unit form's "Counts in plant total" switch measures itself (Radix, 5.7b); jsdom has no ResizeObserver
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    writer.value = true;
    retiredUnit.value = false;
    stubV2Fetch((call) => {
      const path = call.url.pathname;
      if (path === '/api/v2/units/u1') return jsonResponse(200, UNIT);
      // a retired unit is listed only when retired units are asked for
      if (path === '/api/v2/units') {
        const status = call.url.searchParams.get('status');
        if (retiredUnit.value) return jsonResponse(200, listPage(status === 'active' ? [] : [{ ...UNIT, retiredAt: '2026-10-10T00:00:00Z' }]));
        return jsonResponse(200, listPage([UNIT]));
      }
      if (path === '/api/v2/assets/a1') return jsonResponse(200, ASSET);
      if (path === '/api/v2/products/p1') return jsonResponse(200, PRODUCT);
      if (path === '/api/v2/sites') return jsonResponse(200, listPage(SITES));
      if (path === '/api/v2/custom-attribute-definitions') return jsonResponse(200, listPage([DEFINITION]));
      if (path === '/api/v2/custom-attribute-values') return jsonResponse(200, []);
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  // page 46: the status badge in the band; the site and legacy explanations are hints and the Details help
  it('unit: the status badge sits in the band; the site and legacy explanations are hints, not ⓘ', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    await screen.findByRole('heading', { level: 1, name: 'Production unit' });
    expect(await within(screen.getByRole('group', { name: 'Production unit' })).findByText('Active')).toBeTruthy();
    expect(screen.queryByText(/The site sets the unit’s time zone/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Site' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Assets of this unit' }).closest('section')).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(screen.queryByText(/Kept from the previous version/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Legacy values' })).toBeNull();
  });

  it('unit: read-only users see the values as text, not disabled inputs', async () => {
    writer.value = false;
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    await screen.findByRole('group', { name: 'Name' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Name' })).getByText('Extruder 1')).toBeTruthy();
    expect(within(screen.getByRole('group', { name: 'Description' })).getByText('Main line')).toBeTruthy();
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Plant time zone and production day' })).getByText('Asia/Tehran · production day starts 06:00')).toBeTruthy());
    expect(screen.queryByRole('group', { name: 'Site' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Retire unit/ })).toBeNull();
  });

  it('unit: Retire opens its confirmation (420 px), names the action, and Cancel closes it', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    fireEvent.click(await screen.findByRole('button', { name: 'Retire unit' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire Extruder 1?' });
    expect(dialog).toHaveClass('sm:max-w-[420px]');
    expect(within(dialog).getByRole('button', { name: 'Retire unit' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  // page 46: the attributes card is open (no fold); the value dialog keeps its own ⓘ (not this page's)
  it('unit: a custom attribute opens its edit dialog — ⓘ for the description, focus in the field, h-9, Esc closes', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Room' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Room' });
    expect(within(dialog).queryByText('Where the unit stands.')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'About Room' })).toBeTruthy();
    const field = within(dialog).getByLabelText('Room');
    expect(field).toHaveClass('h-9');
    await waitFor(() => expect(document.activeElement).toBe(field));
    const buttons = within(dialog).getAllByRole('button').filter((button) => /Cancel|Save/.test(button.textContent ?? ''));
    expect(buttons.map((button) => button.textContent)).toEqual(['Cancel', 'Save']);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  // page 47 ruling 10: the asset's name is the band field's, h1 "Asset"; owner D27 (46.5): the name only, the code is in Details
  it('asset: read-only users see unit and classification as text', async () => {
    writer.value = false;
    show(<AssetDetailPage />, '/master-data/assets/a1', '/master-data/assets/:assetId');
    await screen.findByRole('heading', { level: 2, name: 'Details' });
    expect(screen.getByRole('heading', { level: 1, name: 'Asset' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Asset' })).toHaveAttribute('placeholder', 'Gearbox');
    const details = screen.getByRole('heading', { level: 2, name: 'Details' }).closest('section') as HTMLElement;
    expect(within(details).queryByRole('combobox')).toBeNull();
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Production unit' })).getByText('Extruder 1 · EXT-1')).toBeTruthy());
    expect(within(screen.getByRole('group', { name: 'Criticality' })).getByText('High')).toBeTruthy();
  });

  // page 49 rulings 6, 8: availability is the band's badge; the shared-product warning a visible line for writers
  it('product: the organization-wide line shows for writers; availability is the band badge, "Available to:" leaves the form', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    show(<ProductDetailPage />, '/master-data/products/p1', '/master-data/products/:productId');
    await screen.findByRole('heading', { level: 2, name: 'Details' });
    expect(screen.getByRole('heading', { level: 1, name: 'Product' })).toBeTruthy();
    expect(screen.getByText('Changes apply to every plant of Own organization.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'About this card: Details' })).toBeTruthy();
    expect(screen.queryByText('Available to:')).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Product' })).getByText('All plants of the organization')).toBeTruthy();
  });

  it('asset: read-only, a retired unit is still named', async () => {
    writer.value = false;
    retiredUnit.value = true;
    show(<AssetDetailPage />, '/master-data/assets/a1', '/master-data/assets/:assetId');
    await screen.findByRole('heading', { level: 2, name: 'Details' });
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Production unit' })).getByText('Extruder 1 · EXT-1')).toBeTruthy());
    expect(screen.queryByText('Unknown unit')).toBeNull();
  });
});
