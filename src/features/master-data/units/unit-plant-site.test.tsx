import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const setSelection = vi.fn();
const selection = {
  organization: { id: 'o1', code: 'OWN', name: 'Own organization' },
  tenant: { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection, loading: false }) }));

const { UnitDetailPage } = await import('./unit-detail-page');
const { AssetDetailPage } = await import('../assets/asset-detail-page');
const { ProductDetailPage } = await import('../products/product-detail-page');

const ORGS = [{ id: 'o1', code: 'OWN', name: 'Own organization' }, { id: 'o2', code: 'SEC', name: 'Second organization' }];
const PLANTS = [
  { id: 'tenant-a', code: 'P1', name: 'Own plant', organizationId: 'o1' },
  { id: 'tenant-b', code: 'P2', name: 'Plant B', organizationId: 'o2' },
];
const SITES = [
  { id: 's-main', name: 'Main site', timezone: 'Asia/Tehran', operationalDayStart: '06:00', isDefault: true, unitCount: 3 },
  { id: 's-north', name: 'North yard', timezone: 'Asia/Tehran', operationalDayStart: '07:00', isDefault: false, unitCount: 0 },
];
const UNIT = {
  id: 'u1', code: 'EXT-1', name: 'Extruder 1', siteId: null, siteName: 'Main site', description: null,
  retiredAt: null, countsInPlantTotal: true, rowVersion: 2, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
};

describe('plant and site on master-data forms (Setup UX Phase 1)', () => {
  let calls: V2Call[];
  let sites: unknown[] = SITES;
  let siteReplyOfB: (() => Promise<Response>) | null = null;
  let client: QueryClient;
  const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

  const treeOf = (node: JSX.Element, path: string, route: string) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={route} element={node} />
          <Route path="*" element={<p>Elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const show = (node: JSX.Element, path: string, route: string) => render(treeOf(node, path, route));

  const choose = async (label: RegExp | string, option: string) => {
    fireEvent.click(screen.getByRole('combobox', { name: label }));
    fireEvent.click(await screen.findByRole('option', { name: option }));
  };

  beforeEach(() => {
    // the Radix switch "Counts in plant total" (5.7b) measures its hidden input
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    actAs('SuperAdmin');
    setSelection.mockReset();
    sites = SITES;
    siteReplyOfB = null;
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    calls = stubV2Fetch((call) => {
      const path = call.url.pathname;
      if (call.method === 'POST' && path === '/api/v2/units') return jsonResponse(201, { ...UNIT, id: 'u9' });
      if (call.method === 'PATCH' && path === '/api/v2/units/u1') return jsonResponse(200, { ...UNIT, siteId: 's-north', rowVersion: 3 });
      if (path === '/api/v2/organizations') return jsonResponse(200, listPage(ORGS));
      if (path === '/api/v2/tenants') return jsonResponse(200, listPage(PLANTS));
      if (path === '/api/v2/sites') return (siteReplyOfB?.() as unknown as Response | undefined) ?? jsonResponse(200, listPage(sites));
      if (path === '/api/v2/units/u1') return jsonResponse(200, UNIT);
      return undefined;
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
    else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });

  it('switches the selected plant from the create form only after a confirmation', async () => {
    show(<UnitDetailPage />, '/master-data/units/new', '/master-data/units/new');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Plant' })).toHaveTextContent('Own plant'));
    await choose('Plant', 'Plant B');
    const dialog = await screen.findByRole('alertdialog', { name: 'Switch the selected plant to Plant B?' });
    expect(within(dialog).getByText('The record will be created in Plant B and the whole app switches to Plant B.')).toBeTruthy();
    expect(setSelection).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Switch to Plant B' }));
    expect(setSelection).toHaveBeenCalledWith({ organization: ORGS[1], tenant: PLANTS[1] });
  });

  it('cancelling the switch keeps the plant', async () => {
    show(<AssetDetailPage />, '/master-data/assets/new', '/master-data/assets/new');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Plant' })).toHaveTextContent('Own plant'));
    await choose('Plant', 'Plant B');
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));
    expect(setSelection).not.toHaveBeenCalled();
  });

  it('creates a unit on the chosen site and on the default site as null', async () => {
    show(<UnitDetailPage />, '/master-data/units/new', '/master-data/units/new');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-2' } });
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Site' })).toHaveTextContent('Main site (default)'));
    await choose('Site', 'North yard');
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ code: 'EXT-2', name: 'Extruder 2', siteId: 's-north' });
  });

  // page 46 ruling 4: a unit never moves plant, so the edit form has no plant line (the shell names the plant)
  it('shows no plant on an edit page and sends a changed site only', async () => {
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    await screen.findByRole('combobox', { name: 'Site' });
    expect(screen.queryByRole('combobox', { name: 'Plant' })).toBeNull();
    expect(screen.queryByText('Own organization › Own plant')).toBeNull();
    await choose('Site', 'North yard');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ siteId: 's-north' });
  });

  // owner 11 Dec 2026: the Site level is hidden while the plant has one site
  it('one site: no Site field; the zone and day start stand as the plant’s; the unit is created on the default site', async () => {
    sites = [SITES[0]];
    show(<UnitDetailPage />, '/master-data/units/new', '/master-data/units/new');
    const plant = await screen.findByRole('group', { name: 'Plant time zone and production day' });
    expect(within(plant).getByText('Asia/Tehran · production day starts 06:00')).toBeTruthy();
    expect(screen.queryByText(/\bsite/i)).toBeNull();
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ code: 'EXT-2', siteId: null });
  });

  it('one site: an edit sends the changed field only, so the unit keeps the site it is saved on', async () => {
    sites = [SITES[0]];
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    await screen.findByRole('group', { name: 'Plant time zone and production day' });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 1A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ name: 'Extruder 1A' });
  });

  // hide-site review, items 4 and 7: a stored site is neither cleared nor sent while the Site field is hidden
  it.each([
    ['one site', () => jsonResponse(200, listPage([SITES[0]]))],
    ['the sites still loading', () => new Promise<Response>(() => undefined)],
    ['the sites failed', () => jsonResponse(422, { code: 'X', message: 'x', correlationId: 'c', retryable: false })],
  ])('editing a unit on another site with %s sends the changed field only', async (_name, siteReply) => {
    calls = stubV2Fetch((call) => {
      const path = call.url.pathname;
      if (path === '/api/v2/sites') return siteReply() as Response;
      if (path === '/api/v2/units/u1') return jsonResponse(200, { ...UNIT, siteId: 's-north', siteName: 'North yard', rowVersion: call.method === 'PATCH' ? 3 : 2 });
      return undefined;
    });
    show(<UnitDetailPage />, '/master-data/units/u1', '/master-data/units/:unitId');
    fireEvent.change(await screen.findByLabelText(/^Name/), { target: { value: 'Extruder 1A' } });
    expect(screen.queryByRole('combobox', { name: 'Site' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ name: 'Extruder 1A' });
  });

  it('a site chosen in another plant is left out while the new plant’s sites load', async () => {
    const { rerender } = show(<UnitDetailPage />, '/master-data/units/new', '/master-data/units/new');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-2' } });
    await screen.findByRole('combobox', { name: 'Site' });
    await choose('Site', 'North yard');
    const before = selection.tenant;
    try {
      // the header's plant switch: the form stays, its Site field hides, the new plant's sites never answer
      siteReplyOfB = () => new Promise<Response>(() => undefined);
      selection.tenant = { ...PLANTS[1] };
      rerender(treeOf(<UnitDetailPage />, '/master-data/units/new', '/master-data/units/new'));
      await waitFor(() => expect(screen.queryByRole('combobox', { name: 'Site' })).toBeNull());
      fireEvent.click(screen.getByRole('button', { name: 'Create' }));
      await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
      expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({ siteId: null });
    } finally {
      selection.tenant = before;
    }
  });

  it('the site list failed: no Site field and the form still saves', async () => {
    stubV2Fetch((call) => {
      calls.push(call);
      if (call.url.pathname === '/api/v2/sites') return jsonResponse(500, { code: 'INTERNAL', message: 'x', correlationId: 'c', retryable: false });
      return call.method === 'POST' && call.url.pathname === '/api/v2/units' ? jsonResponse(201, { ...UNIT, id: 'u9' }) : undefined;
    });
    show(<UnitDetailPage />, '/master-data/units/new', '/master-data/units/new');
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Extruder 2' } });
    fireEvent.change(screen.getByLabelText(/^Gateway code/), { target: { value: 'EXT-2' } });
    expect(screen.queryByRole('combobox', { name: 'Site' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
  });

  it('offers the plant on the product create form too', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    show(<ProductDetailPage />, '/master-data/products/new', '/master-data/products/new');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Plant' })).toHaveTextContent('Own plant'));
  });
});
