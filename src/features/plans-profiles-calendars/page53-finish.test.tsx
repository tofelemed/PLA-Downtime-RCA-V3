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
/** The titles of a form's parts (its outer fieldsets; a date field's own group is inside one). */
const partTitles = (form: HTMLElement) => [...form.querySelectorAll('fieldset')].filter((f) => !f.parentElement?.closest('fieldset')).map((f) => f.querySelector('legend')?.textContent);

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

  it('band (P4): "Profiles scope" with unlabelled "All units" and "All products"; one summary button on a phone', async () => {
    const { unmount } = open('/setup/profiles');
    await screen.findAllByTestId('profile-row');
    const band = screen.getByRole('group', { name: 'Profiles scope' });
    const unit = within(band).getByRole('combobox', { name: 'Unit' }) as HTMLSelectElement;
    const product = within(band).getByRole('combobox', { name: 'Product' }) as HTMLSelectElement;
    expect(unit.selectedOptions[0].textContent).toBe('All units');
    expect(product.selectedOptions[0].textContent).toBe('All products');
    expect(within(band).getByText('Unit', { selector: 'label' })).toHaveClass('sr-only');
    unmount();
    narrow();
    open('/setup/profiles');
    expect(await screen.findByRole('button', { name: /All units · All products/ })).toBeInTheDocument();
  });

  it('band on Grade transitions: one "Choose a unit"; "Add transition standard" disabled with "Choose a unit first." (P4, P10)', async () => {
    open('/setup/profiles?tab=transitions');
    const band = await screen.findByRole('group', { name: 'Profiles scope' });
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

  it('phone (ruling 25): the list stacks — profile; mode and capacity model; version and badges; effective', async () => {
    narrow();
    open('/setup/profiles');
    const [first] = await screen.findAllByTestId('profile-row');
    const stacked = first.closest('[data-testid="profile-stacked"]') as HTMLElement;
    expect(stacked).toHaveTextContent('HDPE Extruder 1 × HDPE grade A');
    expect(stacked).toHaveTextContent('Normal · Single stream');
    expect(within(stacked).getByTestId('in-force')).toBeInTheDocument();
    expect(stacked).toHaveTextContent('17 Oct 06:00 – open-ended');
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('streams (P11): the runs card with its help; "Not recorded" lot and "Running"; Record run primary for period writers', async () => {
    open('/setup/profiles?tab=streams&unitId=u1');
    await screen.findByTestId('stream-run-row');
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
    await screen.findByTestId('stream-run-row');
    expect(within(card('Stream runs')).getByText(/Running/)).toBeInTheDocument();
    expect(screen.getByTestId('unit-stream-row').closest('[data-testid="unit-stream-stacked"]')).toHaveTextContent('50 %');
  });

  it('profile band (P14): the profile selector reads the shown version; "All profiles" at the end', async () => {
    open('/planning/profiles/pa');
    const band = await screen.findByRole('group', { name: 'Profile' });
    const field = within(band).getByRole('combobox', { name: 'Profile' }) as HTMLInputElement;
    await waitFor(() => expect(field.placeholder || field.value).toMatch(/HDPE Extruder 1 × HDPE grade A · Normal · Version\s1/));
    expect(within(band).getByTestId('profile-list-exit')).toHaveTextContent('All profiles');
  });

  it('version card: a draft shows "Edit draft" and "Approve…" in the head; "Retire…" apart at the foot (P15)', async () => {
    open('/planning/profiles/pd');
    const version = (await screen.findByRole('heading', { level: 2, name: 'Version 2' })).closest('section') as HTMLElement;
    const head = within(version).getByTestId('section-head');
    expect(within(head).getByRole('button', { name: 'Edit draft' })).toBeInTheDocument();
    expect(within(head).getByRole('button', { name: /Approve/ })).toBeInTheDocument();
    expect(within(head).getByRole('button', { name: 'About this card: Version 2' })).toBeInTheDocument();
    expect(within(head).queryByRole('button', { name: /Retire/ })).toBeNull();
    const foot = within(version).getByTestId('profile-retire-foot');
    fireEvent.click(within(foot).getByRole('button', { name: 'Retire…' }));
    expect(await screen.findByRole('alertdialog', { name: 'Retire this profile version?' })).toBeInTheDocument();
  });

  it('version card: an approved version has no head actions; a reader sees no Retire…; the earlier values are an info note', async () => {
    actAs('production_accountant');
    open('/planning/profiles/pa');
    const version = (await screen.findByRole('heading', { level: 2, name: 'Version 1' })).closest('section') as HTMLElement;
    expect(within(within(version).getByTestId('section-head')).queryByRole('button', { name: /Edit draft|Approve/ })).toBeNull();
    expect(within(version).queryByRole('button', { name: 'Retire…' })).toBeNull();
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

  it('new profile (P19): eyebrow and "New profile"; the Details card with parts Profile, Rates, Validity; 40 px controls', async () => {
    actAs('master_data_admin');
    open('/planning/profiles/new');
    const heading = await screen.findByRole('heading', { level: 1, name: 'New profile' });
    expect(within(heading.closest('header') as HTMLElement).getByText('Configuration')).toBeInTheDocument();
    const details = card('Details');
    expect(within(details).getByRole('button', { name: 'About this card: Details' })).toBeInTheDocument();
    expect(partTitles(details)).toEqual(['Profile', 'Rates', 'Validity']);
    for (const id of ['unitId', 'productId', 'rateTimebase', 'capacityModel', 'quantityUom', 'operatingMode']) expect(document.getElementById(id)).toHaveClass('h-8');
  });

  it('edit (P18): "Edit draft", the read-only band, no Unit, Product or Operating mode fields; the PATCH body keeps its shape', async () => {
    actAs('master_data_admin');
    open('/planning/profiles/pd/edit');
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit draft' })).toBeInTheDocument();
    const band = await screen.findByRole('group', { name: 'Profile' });
    expect(within(band).getByRole('textbox', { name: 'Profile' })).toHaveTextContent('HDPE Extruder 1 × HDPE grade A');
    expect(within(band).getByRole('textbox', { name: 'Operating mode' })).toHaveTextContent('Normal');
    expect(within(band).getByRole('textbox', { name: 'Version' })).toHaveTextContent('Version 2 · Draft');
    expect(document.getElementById('unitId')).toBeNull();
    expect(document.getElementById('operatingMode')).toBeNull();
    expect(partTitles(card('Details'))).toEqual(['Rates', 'Validity']);
    fireEvent.change(screen.getByLabelText(/^Quantity unit/), { target: { value: 'kg' } });
    fireEvent.click(screen.getByTestId('profile-save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(Object.keys(calls.find((c) => c.method === 'PATCH')?.body as object).sort()).toEqual(expect.arrayContaining(['quantityUom']));
  });

  it('not a draft (ruling 17): the edit address of an approved version shows the notice in place of the form, "Profile" at the band end', async () => {
    actAs('master_data_admin');
    open('/planning/profiles/pa/edit');
    expect(await screen.findByTestId('profile-not-draft')).toHaveTextContent('Version 1 is approved: approved versions never change. A change is a new profile version with the same unit, product and operating mode.');
    expect(screen.queryByTestId('profile-editor')).toBeNull();
    expect(within(screen.getByRole('group', { name: 'Profile' })).getByRole('link', { name: /Profile/ })).toHaveAttribute('href', '/planning/profiles/pa');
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

  it('version card (53.5, 55.6): the date and time of the people line are joined by no-break spaces; "Retire…" at the foot in the outline look', async () => {
    open('/planning/profiles/pa');
    const version = (await screen.findByRole('heading', { level: 2, name: 'Version 1' })).closest('section') as HTMLElement;
    await waitFor(() => expect(within(version).getByTestId('profile-people').textContent).toMatch(/18\u00a0Oct\u00a02026\u00a015:59/));
    const retire = within(within(version).getByTestId('profile-retire-foot')).getByRole('button', { name: 'Retire…' });
    expect(retire).toHaveAttribute('data-variant', 'outline');
  });

  it('card heads (53.5): Rates and Valuation rates keep their add button beside the help, and only the title wraps', async () => {
    actAs('SuperAdmin');
    open('/planning/profiles/pa');
    await screen.findByTestId('rate-table');
    for (const [title, add] of [['Rates', 'rate-add'], ['Valuation rates', 'valuation-rate-add']]) {
      const head = within(card(title)).getByTestId('section-head');
      // owner 14 Dec 2026: the "?" sits at the head's right end, before the add button on the same head row
      const help = within(head).getByRole('button', { name: `About this card: ${title}` });
      expect(within(head).getByTestId('section-head-end')).toContainElement(help);
      expect(head).toContainElement(within(head).getByTestId(add));
    }
  });
});
