import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';

const selection = {
  organization: { id: 'o1', code: 'MPC', name: 'Marun' },
  tenant: { id: 'tenant-a', code: 'HDPE-TRAIN', name: 'HDPE plant', organizationId: 'o1' },
};
const writer = vi.hoisted(() => ({ value: true }));
vi.mock('../hooks/use-master-data-writer', () => ({ useMasterDataWriter: () => writer.value }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection, setSelection: vi.fn(), loading: false }) }));

const { UnitDetailPage } = await import('./unit-detail-page');

const DESCRIPTION = 'Extruder production function; owns the production account (pellet output at the extruder outlet)';
const UNIT = {
  id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null, siteName: 'HDPE plant', description: DESCRIPTION,
  retiredAt: null as string | null, countsInPlantTotal: true, rowVersion: 2, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z',
};
const OTHER = { ...UNIT, id: 'u2', code: 'EXT-Line2', name: 'EXT-Line2', description: 'test' };
const ASSETS = [
  { id: 'a1', code: 'EXT1-Main', name: 'Main drive and gearbox', unitId: 'u1', description: null, assetType: 'Equipment', criticality: 'High', status: null, retiredAt: null, rowVersion: 1 },
  { id: 'a2', code: 'EXT1-Spare', name: 'Spare motor', unitId: 'u1', description: null, assetType: null, criticality: null, status: null, retiredAt: null, rowVersion: 1 },
];
const SITES = [
  { id: 's1', name: 'HDPE plant', timezone: 'Asia/Tehran', operationalDayStart: '06:00:00', isDefault: true, unitCount: 2 },
  { id: 's2', name: 'North yard', timezone: 'Asia/Dubai', operationalDayStart: '07:00:00', isDefault: false, unitCount: 0 },
];
const DEFINITION = { id: 'd1', entityType: 'Unit', name: 'room', displayName: 'Room', description: null, dataType: 'text', isRequired: false, defaultValue: null, validationRules: {}, selectOptions: [], isActive: true };
const world = { extras: false, retired: false };

let calls: V2Call[];
function Location() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}{location.search}</output>;
}
const show = (path = '/master-data/units/u1') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Location />
        <Routes>
          <Route path="/master-data/units/:unitId" element={<UnitDetailPage />} />
          <Route path="*" element={<p>Elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
const details = () => screen.getByRole('region', { name: 'Details' });
const ready = () => screen.findByTestId('unit-facts');
const edit = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  return screen.findByRole('textbox', { name: /^Name/ });
};
const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

beforeEach(() => {
  // the Radix switch "Counts in plant total" (5.7b) measures its hidden input
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  writer.value = true;
  Object.assign(world, { extras: false, retired: false });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
  calls = stubV2Fetch((call) => {
    const path = call.url.pathname;
    if (call.method === 'POST' && path === '/api/v2/unit-plant-total-versions') return jsonResponse(201, { id: 'v2', unitId: 'u1', countsInPlantTotal: false, state: 'draft' });
    if (call.method === 'PATCH' && path === '/api/v2/units/u1') return jsonResponse(200, { ...UNIT, description: 'Changed', rowVersion: 3 });
    if (path === '/api/v2/units/u1') return jsonResponse(200, { ...UNIT, retiredAt: world.retired ? '2026-10-10T00:00:00Z' : null });
    if (path === '/api/v2/units/u2') return jsonResponse(200, OTHER);
    if (path === '/api/v2/units') return jsonResponse(200, listPage([OTHER, UNIT]));
    if (path === '/api/v2/assets') return jsonResponse(200, listPage(ASSETS));
    if (path === '/api/v2/sites') return jsonResponse(200, listPage(SITES));
    if (path === '/api/v2/custom-attribute-definitions') return jsonResponse(200, listPage(world.extras ? [DEFINITION] : []));
    if (path === '/api/v2/custom-attribute-values') return jsonResponse(200, []);
    return undefined;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
  if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

/** Owner 14 Dec 2026: "Plant & equipment › <unit>", facts as label + value rows, Edit / Retire top right. */
describe('page 46 unit page', () => {
  it('P5 review I7: "Counts in plant total" is a fact; "Request change" sends the opposite setting, with its reason, for approval', async () => {
    show();
    await ready();
    expect(screen.queryByRole('switch', { name: 'Counts in plant total' })).toBeNull();
    const part = screen.getByTestId('plant-total-change');
    expect(part).toHaveTextContent('Yes');
    fireEvent.click(within(part).getByRole('button', { name: 'Request change' }));
    const dialog = await screen.findByTestId('plant-total-dialog');
    expect(dialog).toHaveTextContent('Leave out of the plant total');
    const send = within(dialog).getByRole('button', { name: 'Send for approval' });
    expect(send).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('textbox', { name: /Why/ }), { target: { value: 'Extruder1 measures it again' } });
    fireEvent.click(send);
    expect(await within(part).findByText('Sent for approval')).toBeInTheDocument();
    const post = calls.find((call) => call.method === 'POST' && call.url.pathname === '/api/v2/unit-plant-total-versions');
    expect(post?.body).toMatchObject({ unitId: 'u1', countsInPlantTotal: false, reason: 'Extruder1 measures it again' });
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
  });

  it('header: "Plant & equipment › HDPE Extruder 1" with its status; Retire and Edit top right; the tab names the unit', async () => {
    show();
    await ready();
    const heading = screen.getByRole('heading', { level: 1, name: 'HDPE Extruder 1' });
    const header = heading.closest('header')!;
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant & equipment');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/units');
    expect(within(header).getByText('Active')).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: 'Retire unit' })).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.title.startsWith('HDPE Extruder 1 · Production unit')).toBe(true);
  });

  it('parent link: the list as it was left, or the plant hierarchy', async () => {
    const first = show(`/master-data/units/u1?back=${encodeURIComponent('/master-data/units?status=all')}`);
    await ready();
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/master-data/units?status=all');
    first.unmount();
    show(`/master-data/units/u1?back=${encodeURIComponent('/setup/hierarchy')}`);
    await ready();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Plant hierarchy');
    expect(screen.getByTestId('page-parent')).toHaveAttribute('href', '/setup/hierarchy');
  });

  it('retire confirm (7.1, F08): the shifts and periods after now are removed and history stays', async () => {
    show();
    await ready();
    fireEvent.click(screen.getByRole('button', { name: 'Retire unit' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Its shifts and periods after now are removed; history stays.');
  });

  it('facts: code, site with its zone and day start, the live state (7.8), the description; no "?"', async () => {
    show();
    const facts = await ready();
    expect(within(facts).getByText('Extruder1')).toHaveClass('font-mono');
    expect(await within(facts).findByText('HDPE plant (default) · Asia/Tehran · production day starts 06:00')).toBeInTheDocument();
    expect(within(facts).getByText('Not live')).toBeInTheDocument();
    expect(within(facts).getByText(DESCRIPTION)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^About this card/ })).toBeNull();
  });

  it('Edit: the form with Name, Code, Site and Description, the code hint on hover; no Capacity or Unit of measure (6.4c)', async () => {
    show();
    await edit();
    const form = within(details()).getByRole('form', { name: 'Edit production unit' });
    for (const label of [/^Name/, /^Code/, /^Description/]) expect(within(form).getByLabelText(label)).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Code/)).toHaveAttribute('title', expect.stringContaining('Rate import files name the unit by this code.'));
    expect(within(form).queryByText(/Rate import files name the unit/)).toBeNull();
    const site = await within(form).findByRole('combobox', { name: 'Site' });
    expect(site).toHaveAttribute('title', 'Asia/Tehran · production day starts 06:00');
    for (const label of [/Capacity/, /Ideal cycle time/, /Unit of measure/]) expect(within(form).queryByLabelText(label)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('Save changes waits for an edit, saying why; an edit sends only that field and the facts come back', async () => {
    show();
    await edit();
    const save = within(details()).getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    expect(within(details()).getByText('No changes to save.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: 'Changed' } });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.body).toEqual({ description: 'Changed' });
    expect(patch?.headers.get('If-Match')).toBe('"2"');
    expect(await screen.findByTestId('unit-facts')).toBeInTheDocument();
  });

  it('Cancel with no edit returns to the facts', async () => {
    show();
    await edit();
    fireEvent.click(within(details()).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByTestId('unit-facts')).toBeInTheDocument();
  });

  it('assets card: "New asset" (sm, grey); criticality a neutral badge; the whole row opens the asset with the unit as the way back', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Assets of this unit' });
    expect(within(card).getByRole('link', { name: /New asset/ })).toHaveAttribute('href', `/master-data/assets/new?unitId=u1&back=${encodeURIComponent('/master-data/units/u1')}`);
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    const main = await within(card).findByRole('row', { name: /Main drive and gearbox/ });
    expect(within(main).getByText('High').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(within(main).getByText('EXT1-Main')).toHaveClass('font-mono');
    expect(within(within(card).getByRole('row', { name: /Spare motor/ })).getAllByText('Not set').length).toBeGreaterThan(0);
    fireEvent.click(within(main).getByText('Main drive and gearbox'));
    expect(screen.getByTestId('location')).toHaveTextContent(`/master-data/assets/a1?back=${encodeURIComponent('/master-data/units/u1')}`);
  });

  it('assets card at 390: one stacked column', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const card = await screen.findByRole('region', { name: 'Assets of this unit' });
    await within(card).findByRole('row', { name: /Main drive and gearbox/ });
    expect(within(within(card).getByRole('table')).getAllByRole('columnheader')).toHaveLength(1);
  });

  it('extras: one note when no custom attribute is defined; no data source mappings card (P8 8.1d)', async () => {
    show();
    expect(await screen.findByText('No custom attributes are defined for units.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Custom attributes' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Data source mappings' })).toBeNull();
  });

  it('extras: the custom attributes card, open, with its value and no "?"', async () => {
    world.extras = true;
    show();
    const attributes = await screen.findByRole('region', { name: 'Custom attributes' });
    expect(attributes.querySelector('[aria-expanded]')).toBeNull();
    expect(await within(attributes).findByText('Not set')).toBeInTheDocument();
  });

  it('read-only: the facts, no Edit, no Retire, no Request change, no New asset; the reason on the card\'s "!"', async () => {
    writer.value = false;
    show();
    await ready();
    expect(screen.queryByRole('textbox')).toBeNull();
    for (const name of ['Edit', 'Retire unit', 'Request change']) expect(screen.queryByRole('button', { name })).toBeNull();
    expect(screen.queryByRole('link', { name: /New asset/ })).toBeNull();
    expect(screen.getByTestId('unit-notice')).toHaveAccessibleName(/master-data administrators change them/);
  });

  it('retired: "Retired" and "Restore unit" top right, no Edit', async () => {
    world.retired = true;
    show();
    expect(await screen.findByRole('button', { name: 'Restore unit' })).toBeInTheDocument();
    expect(within(screen.getByRole('heading', { level: 1 }).closest('header')!).getByText('Retired')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('refusal: the entry name under the eyebrow, not the unit name', async () => {
    actAs('manager_approver');
    show();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Plant & equipment' })).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Plant & equipment.')).toBeInTheDocument();
  });
});
