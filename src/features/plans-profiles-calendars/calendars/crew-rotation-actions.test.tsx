import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));

const REFS = {
  timezone: 'Asia/Tehran',
  timezoneIsFallback: false,
  unitOptions: [],
  productOptions: [],
  siteOptions: [],
  defaultSiteId: 's1',
  unitName: () => '',
  productName: () => '',
  loading: false,
};
vi.mock('../hooks/use-planning-refs', () => ({ usePlanningRefs: () => REFS }));
vi.mock('../hooks/use-plant-week-start', () => ({ usePlantWeekStart: () => 'saturday' }));

const { CrewsView } = await import('./crews-view');

const CREW = { id: 'crew-a', siteId: 's1', name: 'Crew A', rowVersion: 1, createdAt: '' };
const CYCLE = ['Day', 'Day', 'Night', 'Night', null, null, null, null];
// `started` is the server's: the browser never compares the dates itself
const STARTED = { id: 'rot-1', crewId: 'crew-a', pattern: { anchorDate: '2026-11-01', cycle: CYCLE }, effectiveFrom: '2026-11-01', effectiveTo: null, started: true, rowVersion: 3, createdAt: '2026-10-30T00:00:00Z' };
const FUTURE = { ...STARTED, id: 'rot-2', effectiveFrom: '2099-01-01', effectiveTo: '2099-02-01', started: false, rowVersion: 1, createdAt: '2026-10-31T00:00:00Z' };
const CLASH = 'Crew B already works the Day shift on 2026-11-09';

function open() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/setup/calendars?view=crews&crewId=crew-a']}>
        <Routes>
          <Route path="/setup/calendars" element={<CrewsView />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const rowOf = async (index: number) => (await screen.findAllByTestId('rotation-actions'))[index];

describe('crew rotation row actions (7.2b, T10)', () => {
  let calls: V2Call[];
  beforeEach(() => {
    actAs('SuperAdmin');
    calls = stubV2Fetch((call) => {
      if (call.method === 'PATCH') return jsonResponse(409, errorBody('CREW_ROTATION_OVERLAP', CLASH, { clashes: [] }));
      if (call.method === 'DELETE') return new Response(null, { status: 204 });
      if (call.url.pathname.endsWith('/crews')) return jsonResponse(200, listPage([CREW]));
      if (call.url.pathname.endsWith('/crew-rotations')) return jsonResponse(200, listPage([STARTED, FUTURE]));
      if (call.url.pathname === '/api/v2/tenants/tenant-a') return jsonResponse(200, { id: 'tenant-a', name: 'HDPE', calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday', weekendDays: [4, 5] });
      return undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a started rotation offers "Change end date" and no Delete; a future one offers Edit and Delete', async () => {
    open();
    const started = await rowOf(0);
    expect(within(started).getByRole('button', { name: 'Change end date' })).toBeInTheDocument();
    expect(within(started).queryByRole('button', { name: 'Delete' })).toBeNull();
    const future = await rowOf(1);
    expect(within(future).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(within(future).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('sara (not a calendar writer) sees neither', async () => {
    actAs('production_accountant', 'sara');
    open();
    expect(await screen.findAllByTestId('rotation-row')).toHaveLength(2);
    expect(screen.queryByTestId('rotation-actions')).toBeNull();
  });

  it('"Change end date" offers only the end date and sends it with If-Match; a 409 shows the server’s clash text', async () => {
    open();
    fireEvent.click(within(await rowOf(0)).getByRole('button', { name: 'Change end date' }));
    const dialog = await screen.findByTestId('rotation-edit-dialog');
    expect(within(dialog).queryByLabelText(/Shift cycle/)).toBeNull();
    const end = within(dialog).getByLabelText(/^Ends before/);
    fireEvent.change(end, { target: { value: '2026-11-20' } });
    fireEvent.blur(end);
    fireEvent.submit(within(dialog).getByTestId('rotation-edit-form'));
    expect(await within(dialog).findByText(CLASH)).toBeInTheDocument();
    const patch = calls.find((c) => c.method === 'PATCH');
    expect(patch?.url.pathname).toBe('/api/v2/crew-rotations/rot-1');
    expect(patch?.headers.get('If-Match')).toBe('"3"');
    expect(Object.keys(patch?.body ?? {})).toEqual(['effectiveTo']);
  });

  it('Delete asks first, then deletes the future rotation', async () => {
    open();
    fireEvent.click(within(await rowOf(1)).getByRole('button', { name: 'Delete' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Delete rotation' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.url.pathname === '/api/v2/crew-rotations/rot-2')).toBe(true));
  });
});
