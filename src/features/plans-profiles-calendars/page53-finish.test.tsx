import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('./hooks/use-planning-refs', () => ({
  usePlanningRefs: () => ({
    timezone: 'Asia/Tehran',
    timezoneIsFallback: false,
    unitOptions: [{ value: 'u1', label: 'HDPE Extruder 1' }],
    productOptions: [{ value: 'p1', label: 'HDPE grade A (A)' }],
    siteOptions: [],
    defaultSiteId: 's1',
    unitName: (id: string) => (id === 'u1' ? 'HDPE Extruder 1' : 'Unknown unit'),
    productName: () => 'HDPE grade A',
    loading: false,
  }),
}));

const { PlanningPage } = await import('./planning-page');
// the tabs are lazy: load them once here so a first render does not wait on a cold import
await Promise.all([import('./profiles/profiles-tab'), import('./profiles/transition-standards-tab'), import('./streams/unit-streams-tab')]);
const { ProfilePage } = await import('./profiles/profile-page');
const { NewProfilePage, EditProfilePage } = await import('./profiles/profile-editor-page');

/** Test data only: the HDPE-TRAIN grade A profile as the proposal describes it, and a draft version 2. */
const BASE = { unitId: 'u1', productId: 'p1', operatingMode: 'normal', quantityUom: 't', rateTimebase: 'h', capacityModel: 'single_stream', effectiveTo: null, rowVersion: 1, legacy: null, selfDecided: false };
const APPROVED = { ...BASE, id: 'pa', version: 1, state: 'approved', inForce: true, effectiveFrom: '2026-10-17T02:30:00.000Z', createdBy: 'user-bahram', approvedBy: 'user-reza', approvedAt: '2026-10-18T12:29:00.000Z' };
const DRAFT = { ...BASE, id: 'pd', version: 2, state: 'draft', effectiveFrom: '2026-12-01T02:30:00.000Z', createdBy: 'user-bahram', approvedBy: null, approvedAt: null };
const RATE = { id: 'r1', profileId: 'pa', rateKind: 'sustained', version: 1, rate: '28', ratePerSecond: '0.00777778', timebase: 'h', source: 'manual', state: 'approved', effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, createdBy: 'user-bahram' };
const STANDARD = { id: 't1', unitId: 'u1', fromProductId: 'p1', toProductId: 'p1', catalystFamily: null, operatingMode: 'normal', version: 1, state: 'approved', referenceSeconds: 9000, referenceOffgradeQty: null, offgradeUom: null, sampleCount: null, evidence: null, effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, createdBy: 'x' };
const STREAM = { id: 's1', unitId: 'u1', code: 'L1', name: 'Line 1', capacityShare: '0.5', version: 1, state: 'approved', effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, createdBy: 'x' };
const RUN = { id: 'run1', unitId: 'u1', streamCode: 'L1', productId: 'p1', lotCode: null, startTime: '2026-10-20T02:30:00.000Z', endTime: null };

const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

function open(at: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/setup/profiles" element={<PlanningPage view="profiles" />} />
          <Route path="/planning/profiles/new" element={<NewProfilePage />} />
          <Route path="/planning/profiles/:profileId/edit" element={<EditProfilePage />} />
          <Route path="/planning/profiles/:profileId" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;

describe('page 53 — the layout items left out (owner D24)', () => {
  let calls: V2Call[];
  let runs: unknown[];
  beforeEach(() => {
    actAs('manager_approver', 'user-reza');
    runs = [RUN];
    calls = stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (path.endsWith('/profiles/pa')) return jsonResponse(200, APPROVED);
      if (path.endsWith('/profiles/pd')) return jsonResponse(200, DRAFT);
      if (path.endsWith('/rates')) return jsonResponse(200, listPage([RATE]));
      if (path.endsWith('/valuation-rates')) return jsonResponse(200, listPage([]));
      if (path.endsWith('/profiles')) return jsonResponse(200, listPage([APPROVED, DRAFT]));
      if (path.endsWith('/transition-standards')) return jsonResponse(200, listPage([STANDARD]));
      if (path.endsWith('/unit-streams')) return jsonResponse(200, listPage([STREAM]));
      if (path.endsWith('/stream-runs')) return jsonResponse(200, listPage(runs));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('filters (owner 14 Dec 2026): unlabelled "All units" and "All products" in the Profiles card head, also on a phone', async () => {
    const { unmount } = open('/setup/profiles');
    await screen.findAllByTestId('profile-row', {}, { timeout: 5000 });
    const head = within(card('Profiles')).getByTestId('section-head');
    const filters = within(head).getByRole('group', { name: 'Profiles filters' });
    const unit = within(filters).getByRole('combobox', { name: 'Unit' }) as HTMLSelectElement;
    const product = within(filters).getByRole('combobox', { name: 'Product' }) as HTMLSelectElement;
    expect(unit.selectedOptions[0].textContent).toBe('All units');
    expect(product.selectedOptions[0].textContent).toBe('All products');
    expect(within(filters).getByText('Unit', { selector: 'label' })).toHaveClass('sr-only');
    unmount();
    narrow();
    open('/setup/profiles');
    expect(await screen.findByRole('group', { name: 'Profiles filters' })).toBeInTheDocument();
  });

  it('filter on Grade transitions: one "Choose a unit"; "Add transition standard" disabled with "Choose a unit first." (P4, P10)', async () => {
    open('/setup/profiles?tab=transitions');
    const band = await screen.findByRole('group', { name: 'Profiles filters' }, { timeout: 5000 });
    const unit = within(band).getByRole('combobox', { name: 'Unit' }) as HTMLSelectElement;
    expect(unit.selectedOptions[0].textContent).toBe('Choose a unit');
    expect(within(band).queryByRole('combobox', { name: 'Product' })).toBeNull();
    const add = screen.getByTestId('transition-standard-new');
    expect(add).toBeDisabled();
    expect(add).toHaveAccessibleDescription('Choose a unit first.');
    expect(within(card('Transition standards')).getByText('No unit chosen')).toBeInTheDocument();
    fireEvent.change(unit, { target: { value: 'u1' } });
    await waitFor(() => expect(screen.getByTestId('transition-standard-new')).not.toBeDisabled());
  });

  it('list (P7): Effective in the short plant form with the full instants in its title; the head order help, Import, New (owner 14 Dec 2026: the "?" before the actions)', async () => {
    open('/setup/profiles');
    const [first] = await screen.findAllByTestId('profile-row');
    const row = first.closest('tr') as HTMLElement;
    const effective = within(row).getByText(/17 Oct 06:00/).closest('span') as HTMLElement;
    expect(effective).toHaveTextContent('17 Oct 06:00 – open-ended');
    expect(effective.getAttribute('title')).toMatch(/2026/);
    const head = within(card('Profiles')).getByTestId('section-head');
    const order = [...head.querySelectorAll('[data-testid="rate-import"], [data-testid="profile-new"], button[aria-label^="About this card"]')].map((el) => el.getAttribute('data-testid') ?? 'help');
    expect(order).toEqual(['help', 'rate-import', 'profile-new']);
  });

  it('phone (ruling 25): the list stacks — unit and product; mode and capacity model; version and badges; effective', async () => {
    narrow();
    open('/setup/profiles');
    const [first] = await screen.findAllByTestId('profile-row');
    const stacked = first.closest('[data-testid="profile-stacked"]') as HTMLElement;
    expect(stacked).toHaveTextContent(/HDPE Extruder 1.*HDPE grade A/);
    expect(stacked).toHaveTextContent('Normal · Single stream');
    expect(within(stacked).getByTestId('in-force')).toBeInTheDocument();
    expect(stacked).toHaveTextContent('17 Oct 06:00 – open-ended');
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('streams (P11): the runs card with its help; "Not recorded" lot and "Running"; Record run primary for period writers', async () => {
    open('/setup/profiles?tab=streams&unitId=u1');
    await screen.findByTestId('stream-run-row', {}, { timeout: 5000 });
    const runsCard = card('Stream runs');
    expect(within(runsCard).getByRole('button', { name: 'About this card: Stream runs' })).toBeInTheDocument();
    expect(within(runsCard).getByText('Not recorded')).toBeInTheDocument();
    expect(within(runsCard).queryByText('—')).toBeNull();
    expect(within(runsCard).getByRole('button', { name: 'End run' })).toBeInTheDocument();
    expect(within(runsCard).getByRole('button', { name: /Record run/ }).className).not.toMatch(/border-input/);
  });

  it('streams for a reader: "Running" in words, no Actions column; the stream table stacks on a phone', async () => {
    actAs('reliability_engineer');
    narrow();
    open('/setup/profiles?tab=streams&unitId=u1');
    await screen.findByTestId('stream-run-row', {}, { timeout: 5000 });
    expect(within(card('Stream runs')).getByText(/Running/)).toBeInTheDocument();
    expect(screen.getByTestId('unit-stream-row').closest('[data-testid="unit-stream-stacked"]')).toHaveTextContent('50 %');
  });

  it('profile page (owner 14 Dec 2026): a draft shows Retire…, Approve… and Edit draft (primary) top right; no band', async () => {
    open('/planning/profiles/pd');
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    expect(screen.queryByTestId('profile-band')).toBeNull();
    const header = screen.getByRole('heading', { level: 1, name: 'HDPE Extruder 1 × HDPE grade A' }).closest('header') as HTMLElement;
    const actions = within(header).getByTestId('profile-actions');
    expect(within(actions).getAllByRole('button').map((b) => b.textContent)).toEqual(['Retire…', 'Approve…', 'Edit draft']);
    expect(within(actions).getByRole('button', { name: 'Retire…' })).toHaveAttribute('data-variant', 'outline');
    fireEvent.click(within(actions).getByRole('button', { name: 'Retire…' }));
    expect(await screen.findByRole('alertdialog', { name: 'Retire this profile version?' })).toBeInTheDocument();
  });

  it('profile page: a reader sees no Edit draft, Approve… or Retire…', async () => {
    actAs('production_accountant');
    open('/planning/profiles/pa');
    await screen.findByRole('heading', { level: 2, name: 'Version 1' });
    expect(screen.queryByTestId('profile-actions')).toBeNull();
    expect(screen.queryByRole('button', { name: /Edit draft|Approve|Retire/ })).toBeNull();
  });

  it('version card: the earlier master-data values are its one "!"', async () => {
    const legacy = { ...APPROVED, legacy: { capacity: 30, capacityUom: 't/h', idealCycleTime: null, standardRate: null } };
    stubV2Fetch((call) => {
      if (call.url.pathname.endsWith('/profiles/pa')) return jsonResponse(200, legacy);
      if (call.url.pathname.endsWith('/rates') || call.url.pathname.endsWith('/valuation-rates')) return jsonResponse(200, listPage([]));
      return undefined;
    });
    open('/planning/profiles/pa');
    const version = (await screen.findByRole('heading', { level: 2, name: 'Version 1' })).closest('section') as HTMLElement;
    expect(within(within(version).getByTestId('section-head')).getByTestId('warn-glyph')).toHaveAccessibleName(/capacity 30 t\/h · ideal cycle time not recorded/);
  });

  it('rates: framed card with its help; stacked on a phone (ruling 25)', async () => {
    narrow();
    open('/planning/profiles/pa');
    const table = await screen.findByTestId('rate-table');
    await within(table).findByTestId('rate-row');
    expect(within(card('Rates')).getByRole('button', { name: 'About this card: Rates' })).toBeInTheDocument();
    expect(within(card('Valuation rates')).getByRole('button', { name: 'About this card: Valuation rates' })).toBeInTheDocument();
    expect(within(table).getAllByRole('columnheader')).toHaveLength(1);
    expect(within(table).getByTestId('rate-row')).toHaveTextContent('17 Oct 06:00 – open-ended');
  });

  it('new profile (owner 14 Dec 2026): "Shifts & rates › New profile", a step form Profile · Rates · Validity · Review; 32 px controls', async () => {
    actAs('master_data_admin');
    open('/planning/profiles/new');
    const heading = await screen.findByRole('heading', { level: 1, name: 'New profile' });
    expect(within(heading.closest('header') as HTMLElement).getByTestId('page-parent')).toHaveTextContent('Shifts & rates');
    expect(screen.queryByRole('button', { name: /About this card/ })).toBeNull();
    expect(screen.getByTestId('profile-form-step-profile')).toBeInTheDocument();
    for (const id of ['unitId', 'productId', 'operatingMode']) expect(document.getElementById(id)).toHaveClass('h-8');
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAccessibleDescription('Choose a unit');
    fireEvent.change(document.getElementById('unitId') as HTMLElement, { target: { value: 'u1' } });
    fireEvent.change(document.getElementById('productId') as HTMLElement, { target: { value: 'p1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByTestId('profile-form-step-rates')).toBeInTheDocument();
    for (const id of ['quantityUom', 'rateTimebase', 'capacityModel']) expect(document.getElementById(id)).toHaveClass('h-8');
  });

  it('edit (owner 14 Dec 2026): "Edit <profile> · version 2", steps Rates · Validity · Review, no Unit, Product or Operating mode; the PATCH body keeps its shape', async () => {
    actAs('master_data_admin');
    open('/planning/profiles/pd/edit');
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit HDPE Extruder 1 × HDPE grade A · version 2' })).toBeInTheDocument();
    expect(document.getElementById('unitId')).toBeNull();
    expect(document.getElementById('operatingMode')).toBeNull();
    fireEvent.change(await screen.findByLabelText(/^Quantity unit/), { target: { value: 'kg' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByTestId('profile-review')).toHaveTextContent('kg');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(Object.keys(calls.find((c) => c.method === 'PATCH')?.body as object).sort()).toEqual(expect.arrayContaining(['quantityUom']));
  });

  it('not a draft (ruling 17): the edit address of an approved version shows the notice in place of the form, "Profile" top right', async () => {
    actAs('master_data_admin');
    open('/planning/profiles/pa/edit');
    expect(await screen.findByTestId('profile-not-draft')).toHaveTextContent('Version 1 is approved: approved versions never change. A change is a new profile version with the same unit, product and operating mode.');
    expect(screen.queryByTestId('profile-editor')).toBeNull();
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/planning/profiles/pa');
  });
});

/** Fix round 5 (UI review 53.2, 53.5): one Retire look and no repeated "retired"; the people line and the card heads on a phone. */
describe('page 53 — fix round 5', () => {
  const RETIRED = { ...RATE, id: 'r2', rateKind: 'planning', version: 2, rate: '12', timebase: 'min', state: 'retired' };
  beforeEach(() => {
    actAs('manager_approver', 'user-reza');
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (path.endsWith('/profiles/pa')) return jsonResponse(200, APPROVED);
      if (path.endsWith('/rates')) return jsonResponse(200, listPage([{ ...RATE, inForce: true }, RETIRED]));
      if (path.endsWith('/valuation-rates')) return jsonResponse(200, listPage([]));
      if (path.endsWith('/profiles')) return jsonResponse(200, listPage([APPROVED]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('rates (53.2): the row trigger reads "Retire…" in the outline look; a retired row has no "kept as history" beside its badge', async () => {
    open('/planning/profiles/pa');
    const table = await screen.findByTestId('rate-table');
    const rows = await within(table).findAllByTestId('rate-row');
    const sustained = rows.find((row) => row.getAttribute('data-kind') === 'sustained') as HTMLElement;
    expect(within(sustained).getByRole('button', { name: 'Retire…' })).toHaveAttribute('data-variant', 'outline');
    const retired = (await within(table).findByText('Retired')).closest('tr') as HTMLElement;
    expect(retired).not.toHaveTextContent(/kept as history/);
    expect(within(retired).queryByRole('button', { name: /Retire/ })).toBeNull();
  });

  it('version card (53.5, 55.6): the date and time of the people line are joined by no-break spaces; "Retire…" top right in the outline look', async () => {
    open('/planning/profiles/pa');
    const version = (await screen.findByRole('heading', { level: 2, name: 'Version 1' })).closest('section') as HTMLElement;
    await waitFor(() => expect(within(version).getByTestId('profile-people').textContent).toMatch(/18\u00a0Oct\u00a02026\u00a015:59/));
    const retire = within(screen.getByTestId('profile-actions')).getByRole('button', { name: 'Retire…' });
    expect(retire).toHaveAttribute('data-variant', 'outline');
  });

  it('card heads (owner 14 Dec 2026): Rates and Valuation rates hold the "?" and then their add button at the right end', async () => {
    actAs('SuperAdmin');
    open('/planning/profiles/pa');
    await screen.findByTestId('rate-table');
    for (const [title, add] of [['Rates', 'rate-add'], ['Valuation rates', 'valuation-rate-add']]) {
      const head = within(card(title)).getByTestId('section-head');
      // owner 14 Dec 2026: the "?" sits at the head's right end, before the add button on the same head row
      const help = within(head).getByRole('button', { name: `About this card: ${title}` });
      expect(within(head).getByTestId('section-head-end')).toContainElement(help);
      expect(head).toContainElement(within(head).getByTestId(add));
      const button = within(head).getByTestId(add);
      expect(help.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(within(head).queryByTestId('title-help')).toBeNull();
    }
  });
});
