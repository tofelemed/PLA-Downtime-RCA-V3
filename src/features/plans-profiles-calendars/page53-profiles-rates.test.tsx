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
    unitName: () => 'HDPE Extruder 1',
    productName: () => 'HDPE grade A',
    loading: false,
  }),
}));
vi.mock('@/features/ux-kit/labels/use-user-names', async (original) => ({
  ...(await original<typeof import('@/features/ux-kit/labels/use-user-names')>()),
  useUserNames: () => ({ nameOf: (id: string | null | undefined) => ({ 'user-bahram': 'Bahram', 'user-reza': 'Reza' })[id ?? ''] ?? 'Former user' }),
}));

const { ProfilePage } = await import('./profiles/profile-page');
const { RateImportPage } = await import('./profiles/rate-import-page');
const { validateValuationForm } = await import('./model/profile-form');
const { importCountsText } = await import('./model/rate-import');
const { PLANNING_ROUTES } = await import('@/app/routes/production-planning');

/** Test data only: the grade A profile of HDPE-TRAIN as the proposal describes it (names illustrative). */
const PEOPLE = { createdBy: 'user-bahram', approvedBy: 'user-reza', approvedAt: '2026-10-18T12:29:00.000Z' };
const PROFILE = {
  id: 'p1', unitId: 'u1', productId: 'p1', operatingMode: 'normal', quantityUom: 't', rateTimebase: 'h', capacityModel: 'single_stream', version: 1, state: 'approved',
  effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, rowVersion: 1, legacy: null, inForce: true, selfDecided: false, ...PEOPLE,
};
const RATES = [
  { id: 'r1', profileId: 'p1', rateKind: 'sustained', version: 1, rate: '28', ratePerSecond: '0.00777778', timebase: 'h', source: 'manual', state: 'approved', effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, inForce: true, ...PEOPLE },
  { id: 'r3', profileId: 'p1', rateKind: 'planning', version: 3, rate: '27', ratePerSecond: '0.0075', timebase: 'h', source: 'import', state: 'draft', effectiveFrom: '2026-11-01T02:30:00.000Z', effectiveTo: null, createdBy: 'user-bahram', approvedBy: null, approvedAt: null },
];

function open(at: string, path: string, element: JSX.Element) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path={path} element={element} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('page 53 — Profiles & rates (owner D24)', () => {
  let calls: V2Call[];
  let job: Record<string, unknown>;
  beforeEach(() => {
    actAs('manager_approver', 'user-reza');
    job = { id: 'imp-1', kind: 'forecast', externalId: 'FC-2026-11', revision: 2, fileRef: null, state: 'awaiting_approval', counts: { rows: 42, inserted: 0, retired: 0, errors: 0 }, report: [], importedBy: 'user-bahram', createdAt: '', finishedAt: null };
    calls = stubV2Fetch((call) => {
      const path = call.url.pathname;
      if (call.method === 'POST' && path.endsWith('/approve')) return jsonResponse(200, path.includes('rate-imports') ? { ...job, state: 'completed' } : RATES[1]);
      if (call.method === 'POST' && path.endsWith('/return')) return jsonResponse(200, { ...job, state: 'returned', returnReason: call.body?.reason });
      if (call.method === 'POST' && path.endsWith('/rate-imports')) return jsonResponse(202, { jobId: 'imp-1' });
      if (path.endsWith('/profiles/p1')) return jsonResponse(200, PROFILE);
      if (path.endsWith('/profiles/p1/rates')) return jsonResponse(200, listPage(RATES));
      if (path.endsWith('/rate-imports/imp-1')) return jsonResponse(200, job);
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('profile page (owner 14 Dec 2026): "Shifts & rates › <unit × product>" with In force; the facts with who drafted and approved and when (X-4, Ask 53.1)', async () => {
    open('/planning/profiles/p1', '/planning/profiles/:profileId', <ProfilePage />);
    const heading = await screen.findByRole('heading', { level: 1, name: 'HDPE Extruder 1 × HDPE grade A' });
    const header = heading.closest('header') as HTMLElement;
    expect(within(header).getByTestId('page-parent')).toHaveTextContent('Shifts & rates');
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', '/setup/profiles');
    expect(within(header).getByTestId('in-force')).toBeTruthy();
    const card = (await screen.findByRole('heading', { level: 2, name: 'Version 1' })).closest('section') as HTMLElement;
    expect(card.id).toBe('profile-version');
    expect(within(card).getByTestId('profile-people')).toHaveTextContent('Drafted by Bahram · Approved by Reza · 18 Oct 2026 15:59');
    expect(within(card).getByTestId('profile-facts')).toHaveTextContent('17 Oct 2026 06:00 – open-ended');
  });

  it('rates (owner 14 Dec 2026, one value per cell): Version with the people in its title, the State column holds the state, "Imported" and "In force"', async () => {
    open('/planning/profiles/p1', '/planning/profiles/:profileId', <ProfilePage />);
    const table = await screen.findByTestId('rate-table');
    await waitFor(() => expect(within(table).getAllByTestId('version-cell')).toHaveLength(2));
    const [sustained, planning] = within(table).getAllByTestId('version-cell');
    expect(sustained).toHaveTextContent(/^Version 1$/);
    expect(sustained).toHaveAttribute('title', 'Drafted by Bahram · Approved by Reza · 18\u00a0Oct\u00a02026\u00a015:59');
    expect(within(table).getByRole('columnheader', { name: 'State' })).toBeTruthy();
    const [sustainedState, planningState] = within(table).getAllByTestId('version-state-cell');
    expect(within(sustainedState).getByTestId('in-force')).toBeTruthy();
    expect(within(planningState).getByTestId('imported')).toHaveTextContent('Imported');
    expect(planning).toHaveTextContent(/^Version 3$/);
  });

  it('profile page and rates (UI review 53.4): an in-force version shows one badge, "In force"; a draft keeps its state', async () => {
    open('/planning/profiles/p1', '/planning/profiles/:profileId', <ProfilePage />);
    const header = (await screen.findByRole('heading', { level: 1 })).closest('header') as HTMLElement;
    await waitFor(() => expect(within(header).getByTestId('in-force')).toHaveAttribute('data-state', 'approved'));
    expect(within(header).queryByTestId('version-state')).toBeNull();
    const table = await screen.findByTestId('rate-table');
    await waitFor(() => expect(within(table).getAllByTestId('version-state-cell')).toHaveLength(2));
    const [sustained, planning] = within(table).getAllByTestId('version-state-cell');
    expect(within(sustained).getAllByText(/Approved|In force/).map((el) => el.textContent)).toEqual(['In force']);
    expect(within(planning).getByTestId('version-state')).toHaveTextContent('Draft');
  });

  it('retiring the rate in force says what it leaves behind (UI review 53.3); a draft’s confirmation does not', async () => {
    open('/planning/profiles/p1', '/planning/profiles/:profileId', <ProfilePage />);
    const table = await screen.findByTestId('rate-table');
    const rows = await within(table).findAllByTestId('rate-row');
    const sustained = rows.find((row) => row.getAttribute('data-kind') === 'sustained') as HTMLElement;
    fireEvent.click(within(sustained).getByRole('button', { name: 'Retire…' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Retire this rate version?' });
    expect(within(dialog).getByTestId('retire-in-force')).toHaveTextContent(
      'This is the version in force: until another is approved, new plans and calculations of this profile have no sustained rate.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    const planning = rows.find((row) => row.getAttribute('data-kind') === 'planning') as HTMLElement;
    fireEvent.click(within(planning).getByRole('button', { name: 'Retire…' }));
    expect(within(await screen.findByRole('alertdialog')).queryByTestId('retire-in-force')).toBeNull();
  });

  it('approve asks first: "Approve rate version 3?" with the supersede choice inside; confirming posts the unchanged body', async () => {
    open('/planning/profiles/p1', '/planning/profiles/:profileId', <ProfilePage />);
    const table = await screen.findByTestId('rate-table');
    fireEvent.click(await within(table).findByTestId('approve-version'));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve rate version 3?' });
    expect(within(dialog).getByTestId('supersede')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve rate version' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname.endsWith('/rates/r3/approve'))).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ supersede: false });
  });

  // B6 (owner 10 Dec 2026): the server refuses a profile version without a planning or sustained rate; the dialog warns first
  it('approving a draft profile without a planning or sustained rate warns in the confirmation; with a draft rate it does not', async () => {
    const draft = { ...PROFILE, id: 'p2', state: 'draft', inForce: false, approvedBy: null, approvedAt: null };
    let rates: unknown[] = [];
    stubV2Fetch((call) => {
      if (call.url.pathname.endsWith('/profiles/p2')) return jsonResponse(200, draft);
      if (call.url.pathname.endsWith('/profiles/p2/rates')) return jsonResponse(200, listPage(rates));
      return undefined;
    });
    const first = open('/planning/profiles/p2', '/planning/profiles/:profileId', <ProfilePage />);
    fireEvent.click(await within(await screen.findByTestId('profile-actions')).findByTestId('approve-version'));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByTestId('profile-no-rate-warning')).toHaveTextContent('No rates yet: This version has no planning or sustained rate.');
    first.unmount();
    rates = [{ ...RATES[1], profileId: 'p2' }];
    open('/planning/profiles/p2', '/planning/profiles/:profileId', <ProfilePage />);
    await within(await screen.findByTestId('rate-table')).findAllByTestId('rate-row');
    fireEvent.click(within(screen.getByTestId('profile-actions')).getByTestId('approve-version'));
    expect(within(await screen.findByRole('alertdialog')).queryByTestId('profile-no-rate-warning')).toBeNull();
  });

  it('an approved rate of a draft profile version says "Profile not approved yet"; a draft rate and an approved profile do not (S3)', async () => {
    const draft = { ...PROFILE, id: 'p3', state: 'draft', inForce: false, approvedBy: null, approvedAt: null };
    stubV2Fetch((call) => {
      if (call.url.pathname.endsWith('/profiles/p3')) return jsonResponse(200, draft);
      if (call.url.pathname.endsWith('/profiles/p3/rates')) return jsonResponse(200, listPage(RATES.map((rate) => ({ ...rate, profileId: 'p3', inForce: false }))));
      if (call.url.pathname.endsWith('/profiles/p1')) return jsonResponse(200, PROFILE);
      if (call.url.pathname.endsWith('/profiles/p1/rates')) return jsonResponse(200, listPage(RATES));
      return undefined;
    });
    const first = open('/planning/profiles/p3', '/planning/profiles/:profileId', <ProfilePage />);
    const table = await screen.findByTestId('rate-table');
    await waitFor(() => expect(within(table).getAllByTestId('version-cell')).toHaveLength(2));
    const badges = within(table).getAllByTestId('rate-profile-not-approved');
    expect(badges.map((badge) => badge.textContent)).toEqual(['Profile not approved yet']);
    expect(badges[0].closest('tr')?.textContent).toContain('Sustained');
    first.unmount();
    open('/planning/profiles/p1', '/planning/profiles/:profileId', <ProfilePage />);
    const approvedTable = await screen.findByTestId('rate-table');
    await waitFor(() => expect(within(approvedTable).getAllByTestId('version-cell')).toHaveLength(2));
    expect(screen.queryByTestId('rate-profile-not-approved')).toBeNull();
  });

  it('valuation currency (owner decision 9, replaces Ask 53.3): USD only, nothing to choose, so no currency message; the rework yield has none', () => {
    const base = { basis: 'contribution_margin' as const, value: '150', effectiveFrom: '2026-11-01T06:00', effectiveTo: '' };
    expect(validateValuationForm(base, 'Asia/Tehran')).toEqual({});
    expect(validateValuationForm({ ...base, basis: 'rework_yield' as const, value: '0.8' }, 'Asia/Tehran')).toEqual({});
  });

  it('import page (owner 14 Dec 2026): Document → File → Check → Confirm; the approval wait on the confirm step; Import posts the unchanged body', async () => {
    open('/planning/profiles/import', '/planning/profiles/import', <RateImportPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Import rates' })).toBeTruthy();
    expect(screen.getByLabelText(/^Kind/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/^Document reference/), { target: { value: 'FC-2026-11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const pasted = (await screen.findByLabelText(/^Or paste the lines/)) as HTMLTextAreaElement;
    expect(pasted).toHaveClass('font-mono');
    const csv = 'unitCode,productCode,operatingMode,rate,timebase,effectiveFrom,effectiveTo\nEXT1,A,normal,27,h,2026-11-01T06:00+03:30,';
    fireEvent.change(pasted, { target: { value: csv } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText(/1 rate line ready to send/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const confirm = await screen.findByTestId('csv-confirm-step');
    expect(confirm).toHaveTextContent('Another manager approver approves before the rates are stored');
    expect(confirm).toHaveTextContent('FC-2026-11');
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'POST' && c.url.pathname.endsWith('/rate-imports'))?.body).toEqual({ kind: 'forecast', externalId: 'FC-2026-11', csv }));
    expect(await screen.findByText('Rate file sent')).toBeTruthy();
    expect(await screen.findByTestId('rate-import-state')).toHaveTextContent('Waiting for approval');
  });

  it('import page (UI review 53.6): the expected columns line with its template; the "?" names the columns in words', async () => {
    open('/planning/profiles/import', '/planning/profiles/import', <RateImportPage />);
    fireEvent.change(await screen.findByLabelText(/^Document reference/), { target: { value: 'FC-2026-11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect((await screen.findByText('unitCode,productCode,operatingMode,rate,timebase,effectiveFrom,effectiveTo')).tagName).toBe('CODE');
    expect(screen.getByTestId('rate-template')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Expected columns' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('unit code, product code, operating mode, rate, timebase, and the effective from and to times with their UTC offset');
  });

  it('import status (Ask 53.2): "Waiting for approval"; another manager approver approves; returning needs a reason', async () => {
    open('/planning/profiles/import?importId=imp-1', '/planning/profiles/import', <RateImportPage />);
    expect(await screen.findByTestId('rate-import-state')).toHaveTextContent('Waiting for approval');
    expect(screen.getByTestId('rate-import-counts')).toHaveTextContent('42 lines read');
    fireEvent.click(screen.getByRole('button', { name: 'Return…' }));
    const back = await screen.findByRole('alertdialog', { name: 'Return this rate import?' });
    expect(within(back).getByRole('button', { name: 'Return import' })).toBeDisabled();
    fireEvent.change(within(back).getByLabelText('Reason'), { target: { value: 'Wrong month' } });
    fireEvent.click(within(back).getByRole('button', { name: 'Return import' }));
    await waitFor(() => expect(calls.find((c) => c.url.pathname.endsWith('/rate-imports/imp-1/return'))?.body).toEqual({ reason: 'Wrong month' }));
  });

  it('the importer reads why there is no decision for them', async () => {
    actAs('manager_approver', 'user-bahram');
    open('/planning/profiles/import?importId=imp-1', '/planning/profiles/import', <RateImportPage />);
    expect(await screen.findByTestId('own-import')).toHaveTextContent('You imported this file: another manager approver approves or returns it.');
    expect(screen.queryByTestId('rate-import-approve')).toBeNull();
  });

  it('counts in words, zeros left out; the import and edit addresses are gated', () => {
    expect(importCountsText({ rows: 42, inserted: 40, retired: 2, errors: 0 }, String)).toBe('42 lines read · 40 imported · 2 earlier versions retired');
    expect(importCountsText({ rows: 3, inserted: 3, retired: 0, errors: 0 }, String)).toBe('3 lines read · 3 imported');
    const route = (path: string) => PLANNING_ROUTES.find((r) => r.path === path);
    expect(route('/planning/profiles/import')).toMatchObject({ requires: 'canApproveProfiles', gateTitle: 'Rate import', gateEyebrow: 'Configuration' });
    expect(route('/planning/profiles/:profileId/edit')).toMatchObject({ requires: 'canWriteProfiles', gateTitle: 'Profile editing' });
  });
});
