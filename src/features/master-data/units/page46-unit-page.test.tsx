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
const MAPPING = { id: 'm1', targetId: 'u1', targetKind: 'unit', sourceSystem: 'PI', matchKind: 'exact_id', matchValue: 'EXT1.STATE', isActive: true };
const world = { extras: false, mappingsOnly: false, retired: false };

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
const band = () => screen.getByRole('group', { name: 'Production unit' });
const details = () => screen.getByRole('region', { name: 'Details' });
const ready = () => screen.findByRole('textbox', { name: /^Name/ });
const scrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');

beforeEach(() => {
  // the Radix switch "Counts in plant total" (5.7b) measures its hidden input
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  actAs('SuperAdmin');
  writer.value = true;
  Object.assign(world, { extras: false, mappingsOnly: false, retired: false });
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
    if (path === '/api/v2/source-mappings') return jsonResponse(200, listPage(world.extras || world.mappingsOnly ? [MAPPING] : []));
    return undefined;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  actAs('SuperAdmin');
  if (scrollIntoView) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});

describe('page 46 unit page', () => {
  it('P5 review I7: a saved unit shows "Counts in plant total" read-only and sends a change, with its reason, for approval', async () => {
    show();
    await ready();
    expect(screen.queryByRole('switch', { name: 'Counts in plant total' })).toBeNull();
    const part = screen.getByTestId('plant-total-change');
    expect(part).toHaveTextContent('Counts in plant total: Yes');
    fireEvent.click(within(part).getByRole('button', { name: 'Request: leave out of plant total' }));
    const send = within(part).getByRole('button', { name: 'Send for approval' });
    expect(send).toBeDisabled();
    fireEvent.change(within(part).getByRole('textbox', { name: 'Why' }), { target: { value: 'Extruder1 measures it again' } });
    fireEvent.click(send);
    await within(part).findByText('Change sent for approval.');
    const post = calls.find((call) => call.method === 'POST' && call.url.pathname === '/api/v2/unit-plant-total-versions');
    expect(post?.body).toMatchObject({ unitId: 'u1', countsInPlantTotal: false, reason: 'Extruder1 measures it again' });
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
  });

  it('header: the eyebrow "Configuration" and "Production unit", no breadcrumb or back button; the tab names the unit', async () => {
    show();
    await ready();
    const heading = screen.getByRole('heading', { level: 1, name: 'Production unit' });
    expect(heading.previousElementSibling).toHaveTextContent('Configuration');
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Back to/ })).toBeNull();
    expect(document.title.startsWith('HDPE Extruder 1 · Production unit')).toBe(true);
  });

  it('band: the unit selector, its status, Retire and the way back to where it was opened', async () => {
    const first = show();
    await ready();
    expect(within(band()).getByRole('combobox', { name: 'Production unit' })).toHaveAttribute('placeholder', 'HDPE Extruder 1');
    expect(within(band()).getByText('Active')).toBeInTheDocument();
    // UI review 46.8: the badge is centred on the field, not on the band's bottom line
    expect(within(band()).getByTestId('record-badge')).toHaveClass('self-center');
    expect(within(band()).getByRole('button', { name: 'Retire unit' })).toBeInTheDocument();
    const back = within(band()).getByRole('link', { name: 'Production units' });
    expect(back).toHaveAttribute('href', '/master-data/units');
    expect(back.querySelector('[data-exit-glyph]')).not.toBeNull();
    first.unmount();
    const second = show(`/master-data/units/u1?back=${encodeURIComponent('/master-data/units?status=all')}`);
    await ready();
    expect(within(band()).getByRole('link', { name: 'Production units' })).toHaveAttribute('href', '/master-data/units?status=all');
    second.unmount();
    show(`/master-data/units/u1?back=${encodeURIComponent('/master-data/hierarchy')}`);
    await ready();
    expect(within(band()).getByRole('link', { name: 'Plant hierarchy' })).toHaveAttribute('href', '/master-data/hierarchy');
  });

  it('retire confirm (7.1, F08): the shifts and periods after now are removed and history stays', async () => {
    show();
    await ready();
    fireEvent.click(within(band()).getByRole('button', { name: 'Retire unit' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Its shifts and periods after now are removed; history stays.');
  });

  it('band (7.8): the unit’s live state beside its status, "Not live" for a unit never marked live', async () => {
    show();
    expect(await screen.findByTestId('unit-live')).toHaveTextContent('Not live');
  });

  it('selector: choosing another unit opens its page and keeps the way back', async () => {
    const backTo = encodeURIComponent('/master-data/units?status=all');
    show(`/master-data/units/u1?back=${backTo}`);
    await ready();
    fireEvent.click(within(band()).getByRole('button', { name: 'Open the production unit list' }));
    fireEvent.click(await screen.findByRole('option', { name: 'EXT-Line2 — EXT-Line2' }));
    expect(screen.getByTestId('location')).toHaveTextContent(`/master-data/units/u2?back=${backTo}`);
  });

  it('details card: one help, the part "Unit", no plant line or info buttons, the code and site hints', async () => {
    show();
    await ready();
    expect(within(details()).getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Details']);
    // owner D27, UI review 46.5: the form spans the card, as the asset form does
    expect(within(details()).getByRole('form', { name: 'Edit production unit' })).not.toHaveClass('max-w-2xl');
    const part = within(details()).getByRole('group', { name: 'Unit' });
    for (const label of [/^Name/, /^Code/, /^Description/]) expect(within(part).getByLabelText(label)).toBeInTheDocument();
    expect(within(part).getByRole('combobox', { name: 'Site' })).toBeInTheDocument();
    expect(screen.queryByText('Marun › HDPE plant')).toBeNull();
    expect(within(details()).queryByRole('button', { name: /^About (?!this card)/ })).toBeNull();
    expect(within(part).getByText(/Rate import files name the unit by this code\./)).toBeInTheDocument();
    expect(await within(part).findByText('Asia/Tehran · production day starts 06:00')).toBeInTheDocument();
    fireEvent.click(within(part).getByRole('combobox', { name: 'Site' }));
    fireEvent.click(await screen.findByRole('option', { name: 'North yard' }));
    expect(await within(part).findByText('Asia/Dubai · production day starts 07:00')).toBeInTheDocument();
  });

  it('6.4c: no Capacity, Ideal cycle time or Unit of measure field and no legacy part (profiles own them)', async () => {
    show();
    await ready();
    expect(within(details()).queryByRole('button', { name: 'Legacy values' })).toBeNull();
    for (const label of [/Capacity/, /Ideal cycle time/, /Unit of measure/]) expect(within(details()).queryByLabelText(label)).toBeNull();
  });

  it('buttons: Save changes disabled with its reason after it; an edit enables it and sends only that field', async () => {
    show();
    await ready();
    const save = within(details()).getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    const reason = within(details()).getByText('No changes to save.');
    expect(save.compareDocumentPosition(reason) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Description/), { target: { value: 'Changed' } });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.body).toEqual({ description: 'Changed' });
    expect(patch?.headers.get('If-Match')).toBe('"2"');
  });

  it('assets card: framed with "Add asset" and one help; criticality a neutral badge; "Not set" for a missing type', async () => {
    show();
    const card = await screen.findByRole('region', { name: 'Assets of this unit' });
    expect(card).toHaveAttribute('data-testid', 'unit-assets-card');
    expect(within(card).getByRole('link', { name: /Add asset/ })).toBeInTheDocument();
    expect(within(card).getAllByRole('button', { name: /^About this card: / })).toHaveLength(1);
    const main = await within(card).findByRole('row', { name: /Main drive and gearbox/ });
    expect(within(main).getByText('High').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(within(main).getByText('EXT1-Main')).toHaveClass('font-mono');
    expect(within(within(card).getByRole('row', { name: /Spare motor/ })).getAllByText('Not set').length).toBeGreaterThan(0);
  });

  it('assets card at 390: one stacked column', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    show();
    const card = await screen.findByRole('region', { name: 'Assets of this unit' });
    await within(card).findByRole('row', { name: /Main drive and gearbox/ });
    expect(within(within(card).getByRole('table')).getAllByRole('columnheader')).toHaveLength(1);
  });

  it('extras: one note when both lists are empty', async () => {
    show();
    expect(await screen.findByText('No custom attributes are defined for units, and no data source rule points at this unit.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Custom attributes' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Data source mappings' })).toBeNull();
  });

  it('extras: one empty card reads one line, with no empty-state icon block (UI review 46.3)', async () => {
    world.mappingsOnly = true;
    show();
    const attributes = await screen.findByRole('region', { name: 'Custom attributes' });
    expect(within(attributes).getByText('No custom attribute is defined for units.')).toHaveClass('text-muted-foreground');
    expect(attributes.querySelector('[data-state="empty"]')).toBeNull();
    expect(within(attributes).queryByRole('table')).toBeNull();
    expect(await within(screen.getByRole('region', { name: 'Data source mappings' })).findByText('EXT1.STATE')).toBeInTheDocument();
  });

  it('extras at 390: the mappings stack in one column, the source value breaking at separators, never break-all (UI review 46.2)', async () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    world.extras = true;
    show();
    const mappings = await screen.findByRole('region', { name: 'Data source mappings' });
    const value = await within(mappings).findByText('EXT1.STATE');
    expect(within(within(mappings).getByRole('table')).getAllByRole('columnheader')).toHaveLength(1);
    expect(value).toHaveClass('font-mono', '[overflow-wrap:anywhere]');
    expect(value).not.toHaveClass('break-all');
    const row = value.closest('tr') as HTMLElement;
    expect(within(row).getByText('PI')).toHaveAttribute('data-tone', 'neutral');
    expect(within(row).getByText('Active')).toHaveAttribute('data-tone', 'info');
    expect(within(row).getByText('Exact id')).toBeInTheDocument();
  });

  it('extras: two framed open cards; "Connectivity ↗" only for super administrators; the state badge', async () => {
    world.extras = true;
    const first = show();
    const mappings = await screen.findByRole('region', { name: 'Data source mappings' });
    const attributes = screen.getByRole('region', { name: 'Custom attributes' });
    for (const card of [mappings, attributes]) expect(card.querySelector('[aria-expanded]')).toBeNull();
    const link = within(mappings).getByRole('link', { name: 'Connectivity' });
    expect(link).toHaveAttribute('href', '/connectivity');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(mappings).queryByText(/integration console/i)).toBeNull();
    expect(await within(mappings).findByText('Active')).toBeInTheDocument();
    expect(await within(attributes).findByText('Not set')).toBeInTheDocument();
    first.unmount();
    actAs('master_data_admin');
    show();
    const plain = await screen.findByRole('region', { name: 'Data source mappings' });
    expect(within(plain).queryByRole('link', { name: 'Connectivity' })).toBeNull();
  });

  it('read-only: values as text, no Save, no Retire, no Add asset', async () => {
    writer.value = false;
    show();
    await screen.findByRole('group', { name: 'Name' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retire unit' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Add asset/ })).toBeNull();
  });

  it('retired: "Retired" and "Restore unit" in the band, the form as text', async () => {
    world.retired = true;
    show();
    expect(await within(await screen.findByRole('group', { name: 'Production unit' })).findByRole('button', { name: 'Restore unit' })).toBeInTheDocument();
    expect(within(band()).getByText('Retired')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /^Name/ })).toBeNull();
  });

  it('refusal: the page name under the eyebrow, not the unit name', async () => {
    actAs('manager_approver');
    show();
    expect(screen.getByText('Configuration')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Production unit' })).toBeInTheDocument();
    expect(screen.getByText('Your roles in this plant do not include Production unit.')).toBeInTheDocument();
  });
});
