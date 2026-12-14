import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

const selection = {
  organization: { id: 'o1', code: 'MAR', name: 'Marun' },
  tenant: { id: 'tenant-a', code: 'HDPE', name: 'HDPE plant', organizationId: 'o1' },
};
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const writer = vi.hoisted(() => ({ canWrite: true }));
vi.mock('../hooks/use-master-data-writer', () => ({ useMasterDataWriter: () => writer.canWrite }));

const { AssetDetailPage } = await import('./asset-detail-page');

const UNITS = [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', retiredAt: null }];
const EXT1 = {
  id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', unitId: 'u1', description: 'Main drive and gearbox of HDPE Extruder 1', assetType: 'Equipment',
  manufacturer: null, model: null, serialNumber: null, criticality: 'High', status: 'Active', location: 'Polymer / Line 1', retiredAt: null, rowVersion: 3,
};
const EXT2 = { ...EXT1, id: 'a2', code: 'EXT2', name: 'Extruder2', description: null, location: null };
const UNRATED = { ...EXT1, id: 'a3', code: 'P-101B', name: 'Standby feed pump', assetType: null, criticality: null, status: null };
const DEFINITION = {
  id: 'd1', entityType: 'Asset', name: 'room', displayName: 'Room', description: null, dataType: 'text', isRequired: false,
  defaultValue: null, validationRules: {}, selectOptions: [], isActive: true,
};

const state = vi.hoisted(() => ({ failDetail: false, holdDetail: false, attributes: true }));

function reply(call: V2Call) {
  const path = call.url.pathname;
  if (path === '/api/v2/units') return jsonResponse(200, listPage(UNITS));
  if (path === '/api/v2/assets') return jsonResponse(200, listPage([EXT1, EXT2, UNRATED]));
  const detail = /^\/api\/v2\/assets\/(a\d)$/.exec(path);
  if (detail && call.method === 'GET') {
    // a read that never answers: the page stays loading
    if (state.holdDetail) return new Promise<Response>(() => undefined) as unknown as Response;
    if (state.failDetail) return jsonResponse(500, errorBody('INTERNAL', 'Boom'));
    return jsonResponse(200, [EXT1, EXT2, UNRATED].find((asset) => asset.id === detail[1]));
  }
  if (detail && call.method === 'PATCH') return jsonResponse(200, { ...UNRATED, ...(call.body as object), rowVersion: 4 });
  if (path === '/api/v2/custom-attribute-definitions') return jsonResponse(200, listPage(state.attributes ? [DEFINITION] : []));
  if (path === '/api/v2/custom-attribute-values') return jsonResponse(200, []);
  return undefined;
}

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

const show = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/master-data/assets/:assetId" element={<><AssetDetailPage /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const header = () => screen.getByRole('banner');
const details = () => screen.getByTestId('asset-details-card');
const edit = async () => fireEvent.click(await screen.findByTestId('asset-edit'));

/** Owner 14 Dec 2026: "Plant & equipment › <asset>", facts as label + value rows, Edit and Retire top right. */
describe('page 47 · Asset page', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    Object.assign(state, { failDetail: false, holdDetail: false, attributes: true });
    writer.canWrite = true;
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('title: the parent link, the asset name and its status; Retire and Edit top right; the browser tab names the asset', async () => {
    show('/master-data/assets/a1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Main drive and gearbox' })).toBeInTheDocument();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant & equipment');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/assets');
    expect(within(header()).getByText('Active')).toHaveAttribute('data-tone', 'info');
    const retire = within(header()).getByRole('button', { name: 'Retire asset' });
    const editButton = within(header()).getByTestId('asset-edit');
    expect(retire.compareDocumentPosition(editButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.title).toContain('Main drive and gearbox · EXT1-Main · Asset');
  });

  it('opened from a unit, the parent link returns to the unit', async () => {
    show(`/master-data/assets/a1?back=${encodeURIComponent('/master-data/units/u1')}`);
    await screen.findByRole('heading', { level: 1, name: 'Main drive and gearbox' });
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Production unit');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/units/u1');
  });

  it('details card: framed, no help, the facts as label + value rows; unset fields read "Not set"', async () => {
    show('/master-data/assets/a3');
    const facts = await screen.findByTestId('asset-facts');
    expect(details()).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(within(details()).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(facts).getByText('P-101B')).toHaveClass('font-mono');
    const valueOf = (label: string) => within(facts).getByText(label).nextElementSibling;
    expect(valueOf('Asset type')).toHaveTextContent('Not set');
    expect(valueOf('Criticality')).toHaveTextContent('Not set');
    expect(valueOf('Location')).toHaveTextContent('Polymer / Line 1');
    await waitFor(() => expect(valueOf('Production unit')).toHaveTextContent('HDPE Extruder 1'));
  });

  it('Edit: the form in its parts; no default on save, a save sends only the changed field and returns to the facts', async () => {
    show('/master-data/assets/a3');
    await edit();
    const form = within(details()).getByRole('form', { name: 'Edit asset' });
    const legends = within(form).getAllByRole('group').filter((group) => group.tagName === 'FIELDSET').map((group) => group.querySelector('legend')?.textContent ?? '');
    expect(legends).toEqual(['Identity', 'Classification', 'Make and location']);
    expect(within(form).getByRole('combobox', { name: 'Asset type' })).toHaveTextContent('Not set');
    expect(within(form).getByRole('combobox', { name: 'Criticality' })).toHaveTextContent('Not set');
    expect(within(form).getByRole('button', { name: 'Save changes' })).toBeDisabled();
    fireEvent.change(within(form).getByLabelText('Location'), { target: { value: 'Polymer / Line 2' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ location: 'Polymer / Line 2' });
    expect(await screen.findByTestId('asset-facts')).toBeInTheDocument();
  });

  it('operating status (UI review 47.6): the stored "Active" reads "In operation"; a saved change still sends the stored word', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    try {
      show('/master-data/assets/a1');
      expect(within(await screen.findByTestId('asset-facts')).getByText('In operation')).toBeInTheDocument();
      await edit();
      const status = screen.getByRole('combobox', { name: 'Operating status' });
      expect(status).toHaveTextContent('In operation');
      fireEvent.keyDown(status, { key: 'ArrowDown' });
      const listbox = await screen.findByRole('listbox');
      expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual(['In operation', 'Inactive', 'Maintenance', 'Offline']);
      fireEvent.click(within(listbox).getByRole('option', { name: 'Maintenance' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ status: 'Maintenance' }));
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('criticality choices: Critical · High · Medium · Low', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    try {
      show('/master-data/assets/a1');
      await edit();
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Criticality' }), { key: 'ArrowDown' });
      const listbox = await screen.findByRole('listbox');
      expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual(['Critical', 'High', 'Medium', 'Low']);
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('cards: custom attributes framed and folded, no help; no data source mappings card (P8 8.1d)', async () => {
    show('/master-data/assets/a1');
    const attributes = (await screen.findByRole('button', { name: 'Custom attributes' })).closest('section') as HTMLElement;
    expect(attributes).toHaveClass('rounded-xl', 'border', 'bg-card');
    expect(within(attributes).queryByRole('button', { name: /^About this card:/ })).toBeNull();
    expect(within(attributes).getByRole('button', { name: 'Custom attributes' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(within(attributes).getByRole('button', { name: 'Custom attributes' }));
    expect(await within(attributes).findByText('Not set')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Data source mappings' })).toBeNull();
  });

  it('cards: no custom attribute → one note, no folded card (owner D27, UI review 46.4)', async () => {
    state.attributes = false;
    show('/master-data/assets/a1');
    const note = await screen.findByTestId('record-extras-empty');
    expect(note).toHaveTextContent('No custom attributes are defined for assets.');
    expect(screen.queryByRole('button', { name: 'Custom attributes' })).toBeNull();
  });

  it('a reader: the facts, one "!" saying why, no Edit or Retire', async () => {
    writer.canWrite = false;
    show('/master-data/assets/a1');
    await screen.findByTestId('asset-facts');
    expect(screen.getByTestId('asset-notice')).toBeInTheDocument();
    expect(screen.queryByTestId('asset-edit')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retire asset' })).toBeNull();
  });

  it('loading names the page "Asset"; a failed read shows Retry', async () => {
    state.holdDetail = true;
    const { unmount } = show('/master-data/assets/a1');
    expect(screen.getByRole('heading', { level: 1, name: 'Asset' })).toBeInTheDocument();
    unmount();
    state.holdDetail = false;
    state.failDetail = true;
    show('/master-data/assets/a1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Asset' })).toBeInTheDocument();
  });
});
