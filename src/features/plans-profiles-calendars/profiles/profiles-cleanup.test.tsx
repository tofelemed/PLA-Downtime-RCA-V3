import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { jsonResponse, listPage, stubV2Fetch } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const REFS = {
  timezone: 'Asia/Tehran',
  timezoneIsFallback: false,
  unitOptions: [{ value: 'u1', label: 'Unit 1' }],
  productOptions: [{ value: 'p1', label: 'HDPE (P1)' }],
  siteOptions: [],
  defaultSiteId: 's1',
  unitName: () => 'Unit 1',
  productName: () => 'HDPE',
  loading: false,
};
vi.mock('../hooks/use-planning-refs', () => ({ usePlanningRefs: () => REFS }));

const { PlanningPage } = await import('../planning-page');
const { ProfilePage } = await import('./profile-page');
const { NewProfilePage } = await import('./profile-editor-page');
const { RateImportPage } = await import('./rate-import-page');

const PROFILE = {
  id: 'pr1', unitId: 'u1', productId: 'p1', operatingMode: 'normal', quantityUom: 't', rateTimebase: 'h', capacityModel: 'single_stream', version: 1, state: 'approved',
  effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, rowVersion: 1, createdBy: 'someone-else',
};
const RATE = { id: 'r1', profileId: 'pr1', rateKind: 'sustained', version: 1, rate: '10', ratePerSecond: '0.00277778', timebase: 'h', source: 'manual', state: 'draft', effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, createdBy: 'someone-else' };
const STREAM = { id: 's1', unitId: 'u1', code: 'T1', name: 'Train 1', capacityShare: '0.5', version: 1, state: 'approved', effectiveFrom: '2026-10-17T02:30:00.000Z', effectiveTo: null, createdBy: 'x' };

function open(at: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path="/setup/profiles" element={<PlanningPage view="profiles" />} />
          <Route path="/planning/profiles/new" element={<NewProfilePage />} />
          <Route path="/planning/profiles/import" element={<RateImportPage />} />
          <Route path="/planning/profiles/:profileId" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const footerLabels = (dialog: HTMLElement) => within(within(dialog).getByTestId('form-buttons')).getAllByRole('button').map((b) => b.textContent);

/** The entry dialog contract: one description line under the title (page 52 C10), first field focused, Cancel then the primary, Esc closes. */
async function expectFormDialog(name: string, primary: string, info: RegExp) {
  const dialog = await screen.findByRole('dialog', { name });
  expect(dialog).toHaveAccessibleDescription(info);
  expect(within(dialog).queryByRole('button', { name: 'About this entry' })).toBeNull();
  await waitFor(() => expect(dialog.contains(document.activeElement) && document.activeElement?.tagName).toMatch(/INPUT|SELECT|TEXTAREA/));
  expect(footerLabels(dialog)).toEqual(['Cancel', primary]);
  fireEvent.keyDown(dialog, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

describe('Profiles & rates cleanup', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    stubV2Fetch((call) => {
      if (call.method !== 'GET') return undefined;
      const path = call.url.pathname;
      if (path.endsWith('/profiles/pr1')) return jsonResponse(200, PROFILE);
      if (path.endsWith('/profiles/pr1/rates')) return jsonResponse(200, listPage([RATE]));
      if (path.endsWith('/profiles')) return jsonResponse(200, listPage([PROFILE]));
      if (path.endsWith('/unit-streams')) return jsonResponse(200, listPage([STREAM]));
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('list (page 53): eyebrow header; Import rates, New profile and the help in the Profiles card head; no zone suffixes', async () => {
    open('/setup/profiles');
    await screen.findByTestId('profile-row');
    expect(screen.queryByText(/Rates are entered in/)).toBeNull();
    expect(screen.queryByTestId('decision-banner')).toBeNull();
    const header = screen.getByRole('heading', { level: 1 }).closest('header');
    expect(header?.querySelector('[data-testid="profile-new"]')).toBeNull();
    const card = screen.getByRole('heading', { level: 2, name: 'Profiles' }).closest('section') as HTMLElement;
    expect(card.querySelector('[data-testid="profile-new"]')).toBeTruthy();
    expect(card.querySelector('[data-testid="rate-import"]')).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'About this card: Profiles' })).toBeInTheDocument();
    expect(screen.queryByTestId('profiles-foot')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    expect(screen.getByTestId('profiles-tab').textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    expect(screen.getByLabelText('Unit')).toHaveClass('h-8');
  });

  it('grade transitions: a centred empty state until a unit is chosen; Add transition standard in the card head opens its dialog', async () => {
    open('/setup/profiles?tab=transitions');
    expect(await screen.findByText('No unit chosen')).toBeInTheDocument();
    expect(screen.getByTestId('transition-standard-new')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Unit'), { target: { value: 'u1' } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Transition standards' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('transition-standard-new'));
    await expectFormDialog('Add transition standard', 'Add draft standard', /another manager approver approves it/);
  });

  it('streams: Streams and Stream runs cards; Add stream and Record run dialogs follow the dialog rules', async () => {
    open('/setup/profiles?tab=streams&unitId=u1');
    await screen.findByTestId('unit-stream-row');
    expect(screen.getByRole('heading', { level: 2, name: 'Streams' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Stream runs' })).toBeInTheDocument();
    expect(screen.getByTestId('unit-streams-tab').textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    fireEvent.click(screen.getByTestId('unit-stream-new'));
    await expectFormDialog('Add stream', 'Add draft stream', /another manager approver approves it/);
    await waitFor(() => expect(screen.getByRole('button', { name: /Record run/ })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: /Record run/ }));
    await expectFormDialog('Record stream run', 'Record run', /the lot it made/);
  });

  it('profile page: no zone suffixes; Add rate version and Add valuation rate dialogs follow the dialog rules; Retire asks first', async () => {
    open('/planning/profiles/pr1');
    await screen.findByTestId('profile-detail');
    await screen.findByTestId('rate-row');
    expect(screen.getByTestId('profile-detail').textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    fireEvent.click(screen.getByTestId('rate-add'));
    await expectFormDialog('Add rate version', 'Add draft rate', /another manager approver approves it/);
    fireEvent.click(screen.getByTestId('valuation-rate-add'));
    await expectFormDialog('Add valuation rate', 'Add draft valuation rate', /a finance approver other than you approves it/);
    fireEvent.click(within(screen.getByTestId('rate-row')).getByRole('button', { name: 'Retire…' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Retire this rate version?' });
    expect(within(confirm).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancel', 'Retire rate version']);
  });

  it('new profile and rate import pages: no description lines; the notes are in the card helps', async () => {
    const { unmount } = open('/planning/profiles/new');
    await screen.findByRole('heading', { level: 1, name: 'New profile' });
    // page 53 ruling 16: the old ⓘ note is in the Details card's help
    expect(screen.queryByText(/a manager approver approves it/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'About New profile version' })).toBeNull();
    expect(screen.getByRole('button', { name: 'About this card: Details' })).toBeInTheDocument();
    unmount();
    open('/planning/profiles/import');
    await screen.findByRole('heading', { level: 1, name: 'Import rates' });
    expect(screen.queryByText(/Budget, forecast or MPC rates from a CSV file/)).toBeNull();
    // page 53 ruling 18: the file rules are in the Rate file card's help; the approval note stays visible
    expect(screen.getByRole('button', { name: 'About this card: Rate file' })).toBeInTheDocument();
    expect(screen.getByTestId('import-note')).toBeInTheDocument();
    expect(screen.getByTestId('rate-import-submit')).toBeInTheDocument();
  });
});
