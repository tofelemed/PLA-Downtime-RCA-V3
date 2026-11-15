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
const MAPPING = { id: 'm1', sourceSystem: 'PI', matchKind: 'af_binding', matchValue: '\\\\PI-AF\\HDPE\\EXT1', targetId: 'a1', isActive: true };

const state = vi.hoisted(() => ({ failDetail: false, holdDetail: false, attributes: true, mappings: true }));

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
  if (path === '/api/v2/source-mappings') return jsonResponse(200, listPage(state.mappings ? [MAPPING] : []));
  return undefined;
}

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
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

const band = () => screen.getByRole('group', { name: 'Asset' });

// Page 47 (owner D24): the object band, the framed Details card in titled parts, no default written on save, the two cards
describe('page 47 · Asset page', () => {
  let calls: V2Call[] = [];
  beforeEach(() => {
    actAs('SuperAdmin');
    Object.assign(state, { failDetail: false, holdDetail: false, attributes: true, mappings: true });
    calls = stubV2Fetch(reply);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('object band: the asset field (its name), its badge, Retire and the way back at the far end; h1 "Asset"; the browser tab names the asset', async () => {
    show('/master-data/assets/a1');
    // owner D27: the field shows the name, the code is in Details
    await waitFor(() => expect(within(band()).getByRole('combobox', { name: 'Asset' })).toHaveAttribute('placeholder', 'Main drive and gearbox'));
    expect(within(band()).getByText('Active')).toHaveAttribute('data-tone', 'info');
    expect(within(band()).getByTestId('record-badge')).toHaveClass('self-center');
    const retire = within(band()).getByRole('button', { name: 'Retire asset' });
    const exit = within(band()).getByRole('link', { name: 'Assets' });
    expect(retire.compareDocumentPosition(exit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(exit).toHaveAttribute('href', '/master-data/assets');
    expect(exit.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Asset' })).toBeInTheDocument();
    expect(document.title).toContain('EXT1-Main — Main drive and gearbox · Asset');
  });

  it('opened from a unit, the way back reads "Production unit"; choosing another asset keeps it', async () => {
    const back = `back=${encodeURIComponent('/master-data/units/u1')}`;
    show(`/master-data/assets/a1?${back}`);
    const exit = await within(band()).findByRole('link', { name: 'Production unit' });
    expect(exit).toHaveAttribute('href', '/master-data/units/u1');
    fireEvent.click(within(band()).getByRole('button', { name: 'Open the asset list' }));
    fireEvent.click(await within(band()).findByRole('option', { name: 'EXT2 — Extruder2' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`/master-data/assets/a2?${back}`));
  });

  it('choosing another asset with unsaved edits asks first (the shared unsaved-changes question)', async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    show('/master-data/assets/a1');
    const location = await screen.findByLabelText('Location');
    await waitFor(() => expect(location).toHaveValue('Polymer / Line 1'));
    fireEvent.change(location, { target: { value: 'Polymer / Line 9' } });
    fireEvent.click(within(band()).getByRole('button', { name: 'Open the asset list' }));
    fireEvent.click(await within(band()).findByRole('option', { name: 'EXT2 — Extruder2' }));
    await waitFor(() => expect(confirm).toHaveBeenCalled());
    expect(screen.getByTestId('where')).toHaveTextContent('/master-data/assets/a1');
  });

  it('details card: framed, one help in its head (Retire is in the band), the parts in order, 40 px fields, the code, the plant read-only', async () => {
    show('/master-data/assets/a1');
    const card = (await screen.findByRole('heading', { level: 2, name: 'Details' })).closest('section') as HTMLElement;
    expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
    expect(within(card).queryByRole('button', { name: 'Retire asset' })).toBeNull();
    expect(within(card).getAllByRole('button', { name: 'About this card: Details' })).toHaveLength(1);
    await waitFor(() => expect(within(card).getByLabelText(/^Code/)).toHaveValue('EXT1-Main'));
    const legends = within(card).getAllByRole('group').filter((group) => group.tagName === 'FIELDSET').map((group) => group.querySelector('legend')?.textContent ?? '');
    expect(legends).toEqual(['Identity', 'Classification', 'Make and location']);
    const description = within(card).getByLabelText('Description');
    const classification = within(card).getByRole('group', { name: 'Classification' });
    const make = within(card).getByRole('group', { name: 'Make and location' });
    expect(classification.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(description.compareDocumentPosition(make) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const input of within(card).getAllByRole('textbox').filter((box) => box.tagName === 'INPUT')) expect(input).toHaveClass('h-10');
    expect(within(within(card).getByRole('group', { name: 'Plant' })).getByText('Marun › HDPE plant')).toBeInTheDocument();
  });

  it('no default on save: unset type and criticality read "Not set"; a save sends only the changed field', async () => {
    show('/master-data/assets/a3');
    const card = (await screen.findByRole('heading', { level: 2, name: 'Details' })).closest('section') as HTMLElement;
    await waitFor(() => expect(within(card).getByLabelText('Location')).toHaveValue('Polymer / Line 1'));
    expect(within(card).getByRole('combobox', { name: 'Asset type' })).toHaveTextContent('Not set');
    expect(within(card).getByRole('combobox', { name: 'Criticality' })).toHaveTextContent('Not set');
    fireEvent.change(within(card).getByLabelText('Location'), { target: { value: 'Polymer / Line 2' } });
    fireEvent.click(within(card).getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({ location: 'Polymer / Line 2' });
  });

  it('operating status (UI review 47.6): the stored "Active" reads "In operation"; a saved change still sends the stored word', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
    try {
      show('/master-data/assets/a1');
      const status = await screen.findByRole('combobox', { name: 'Operating status' });
      await waitFor(() => expect(status).toHaveTextContent('In operation'));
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
      const criticality = await screen.findByRole('combobox', { name: 'Criticality' });
      fireEvent.keyDown(criticality, { key: 'ArrowDown' });
      const listbox = await screen.findByRole('listbox');
      expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual(['Critical', 'High', 'Medium', 'Low']);
    } finally {
      if (original) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', original);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('cards: custom attributes and data source mappings framed, folded, one help each; opened as SuperAdmin', async () => {
    show('/master-data/assets/a1');
    const attributes = (await screen.findByRole('button', { name: 'Custom attributes' })).closest('section') as HTMLElement;
    const mappings = screen.getByRole('button', { name: 'Data source mappings' }).closest('section') as HTMLElement;
    for (const card of [attributes, mappings]) {
      expect(card).toHaveClass('rounded-lg', 'border', 'bg-card');
      expect(within(card).getAllByRole('button', { name: /^About this card:/ })).toHaveLength(1);
    }
    expect(within(attributes).getByRole('button', { name: 'Custom attributes' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(within(attributes).getByRole('button', { name: 'Custom attributes' }));
    expect(await within(attributes).findByText('Not set')).toBeInTheDocument();
    // controller ruling: the link reads the page's sidebar name
    const console = within(mappings).getByRole('link', { name: 'Connectivity' });
    expect(console).toHaveAttribute('href', '/connectivity');
    expect(console.querySelector('[data-exit-glyph]')).not.toBeNull();
    fireEvent.click(within(mappings).getByRole('button', { name: 'Data source mappings' }));
    expect(await within(mappings).findByText('PI')).toHaveAttribute('data-tone', 'neutral');
    const state = within(mappings).getByText('Active');
    expect(state).toHaveAttribute('data-tone', 'info');
    expect(state.querySelector('svg.lucide-info')).not.toBeNull();
  });

  it('cards: both empty → one note with "Connectivity ↗", no folded cards (owner D27, UI review 46.4)', async () => {
    Object.assign(state, { attributes: false, mappings: false });
    show('/master-data/assets/a1');
    const note = await screen.findByTestId('record-extras-empty');
    expect(note).toHaveTextContent('No custom attributes are defined for assets, and no data source rule points at this asset.');
    expect(within(note).getByRole('link', { name: 'Connectivity' })).toHaveAttribute('href', '/connectivity');
    expect(screen.queryByRole('button', { name: 'Custom attributes' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Data source mappings' })).toBeNull();
  });

  it('cards: only a card with rows folds; the empty one stays open with its one line', async () => {
    state.mappings = false;
    show('/master-data/assets/a1');
    expect(await screen.findByRole('button', { name: 'Custom attributes' })).toHaveAttribute('aria-expanded', 'false');
    const mappings = screen.getByRole('region', { name: 'Data source mappings' });
    expect(mappings.querySelector('[aria-expanded]')).toBeNull();
    expect(within(mappings).getByText('No data source rule points at this asset.')).toBeInTheDocument();
  });

  it('phone: the band folds to the asset name and its status, on one line', async () => {
    viewport(390);
    show('/master-data/assets/a1');
    expect(await screen.findByRole('button', { name: 'Asset: Main drive and gearbox · Active' })).toBeInTheDocument();
  });

  it('loading keeps the band ("Loading asset…"); a failed read shows Retry under the band, h1 "Asset"', async () => {
    state.holdDetail = true;
    const { unmount } = show('/master-data/assets/a1');
    expect(within(band()).getByRole('combobox', { name: 'Asset' })).toHaveAttribute('placeholder', 'Loading asset…');
    unmount();
    state.holdDetail = false;
    state.failDetail = true;
    show('/master-data/assets/a1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Asset' })).toBeInTheDocument();
    expect(band()).toBeInTheDocument();
  });
});
