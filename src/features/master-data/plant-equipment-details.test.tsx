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

describe('Plant & equipment record pages (cleanup 25 Oct 2026; owner 14 Dec 2026)', () => {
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

  const factOf = (testId: string, label: string) => within(screen.getByTestId(testId)).getByText(label).nextElementSibling as HTMLElement;

  // owner 14 Dec 2026: the status badge beside the title; no "?" for the site or legacy values
  it('unit: the status badge beside the title; no site or legacy explanation, no ⓘ', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    await screen.findByRole('heading', { level: 1, name: 'Extruder 1' });
    expect(within(screen.getByRole('banner')).getByText('Active')).toBeTruthy();
    expect(screen.queryByText(/The site sets the unit’s time zone/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Site' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Assets of this unit' }).closest('section')).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(screen.queryByText(/Kept from the previous version/)).toBeNull();
    expect(screen.queryByRole('button', { name: /^About/ })).toBeNull();
  });

  it('unit: read-only users see the facts as text, one "!" saying why, no Edit or Retire', async () => {
    writer.value = false;
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    await screen.findByTestId('unit-facts');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(factOf('unit-facts', 'Description')).toHaveTextContent('Main line');
    await waitFor(() => expect(factOf('unit-facts', 'Plant time zone and production day')).toHaveTextContent('Asia/Tehran · production day starts 06:00'));
    expect(screen.getByTestId('unit-notice')).toHaveAccessibleName('Your roles in this plant read units; master-data administrators change them.');
    expect(screen.queryByTestId('unit-edit')).toBeNull();
    expect(screen.queryByRole('button', { name: /Retire unit/ })).toBeNull();
  });

  it('unit: Retire (grey, top right) opens its confirmation (480 px), names the action, and Cancel closes it', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    const retire = await within(screen.getByRole('banner')).findByRole('button', { name: 'Retire unit' });
    fireEvent.click(retire);
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire Extruder 1?' });
    expect(dialog).toHaveClass('max-w-[480px]');
    expect(within(dialog).getByRole('button', { name: 'Retire unit' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  // the attributes card is open (no fold); the value dialog on DialogShell, the description on the field's hover
  it('unit: a custom attribute opens its edit dialog — the description on hover, focus in the field, Cancel then Save, Esc closes', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Room' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Room' });
    expect(within(dialog).queryByText('Where the unit stands.')).toBeNull();
    expect(within(dialog).queryByRole('button', { name: 'About Room' })).toBeNull();
    const field = within(dialog).getByLabelText('Room');
    expect(field).toHaveAttribute('title', 'Where the unit stands.');
    await waitFor(() => expect(document.activeElement).toBe(field));
    const buttons = within(dialog).getAllByRole('button').filter((button) => /Cancel|Save/.test(button.textContent ?? ''));
    expect(buttons.map((button) => button.textContent)).toEqual(['Cancel', 'Save']);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asset: read-only users see the unit and classification as text; the title is the asset name', async () => {
    writer.value = false;
    show(<AssetDetailPage />, '/master-data/assets/a1', '/master-data/assets/:assetId');
    await screen.findByTestId('asset-facts');
    expect(screen.getByRole('heading', { level: 1, name: 'Gearbox' })).toBeTruthy();
    expect(within(screen.getByTestId('asset-details-card')).queryByRole('combobox')).toBeNull();
    await waitFor(() => expect(factOf('asset-facts', 'Production unit')).toHaveTextContent('Extruder 1 · EXT-1'));
    expect(factOf('asset-facts', 'Criticality')).toHaveTextContent('High');
  });

  // page 49 rulings 6, 8: availability is the title's badge; the shared-product warning the Details card's one "!"
  it('product: the organization-wide "!" for writers; availability a badge beside the title, no "Available to:" line', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    show(<ProductDetailPage />, '/master-data/products/p1', '/master-data/products/:productId');
    await screen.findByTestId('product-facts');
    expect(screen.getByRole('heading', { level: 1, name: 'HDPE grade A' })).toBeTruthy();
    expect(screen.getByTestId('product-notice')).toHaveAccessibleName('Changes apply to every plant of Own organization.');
    expect(screen.queryByRole('button', { name: 'About this card: Details' })).toBeNull();
    expect(screen.queryByText('Available to:')).toBeNull();
    expect(within(screen.getByTestId('product-badges')).getByText('All plants of the organization')).toBeTruthy();
  });

  it('asset: read-only, a retired unit is still named', async () => {
    writer.value = false;
    retiredUnit.value = true;
    show(<AssetDetailPage />, '/master-data/assets/a1', '/master-data/assets/:assetId');
    await screen.findByTestId('asset-facts');
    await waitFor(() => expect(factOf('asset-facts', 'Production unit')).toHaveTextContent('Extruder 1 · EXT-1'));
    expect(screen.queryByText('Unknown unit')).toBeNull();
  });
});
