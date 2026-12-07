import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import type { ProfileView } from '@/api/v2/types/profiles';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
// the calendar workspaces wait for the plant's own week start (Task 1.6)
vi.mock('./hooks/use-plant-week-start', () => ({ usePlantWeekStart: () => 'saturday' }));

const REFS = {
  timezone: 'Asia/Tehran', timezoneIsFallback: false, unitOptions: [{ value: 'u1', label: 'Unit 1' }], productOptions: [{ value: 'p1', label: 'HDPE (P1)' }],
  siteOptions: [], defaultSiteId: 's1', unitName: () => 'Unit 1', productName: () => 'HDPE', loading: false,
};
const PROFILE = {
  id: 'pr9', unitId: 'u1', productId: 'p1', operatingMode: 'normal', quantityUom: 't', rateTimebase: 'h', capacityModel: 'single_stream', version: 1, state: 'draft',
  effectiveFrom: '2026-10-10T02:30:00.000Z', effectiveTo: null, rowVersion: 1, rates: [], valuationRates: [],
} as unknown as ProfileView;

vi.mock('./hooks/use-planning-refs', () => ({ usePlanningRefs: () => REFS }));
vi.mock('./hooks/use-profile-reads', async (original) => ({
  ...(await original<typeof import('./hooks/use-profile-reads')>()),
  useProfile: () => ({ data: PROFILE, isLoading: false, isError: false, error: null, refetch: vi.fn() }),
}));

const { ProfilesTab } = await import('./profiles/profiles-tab');
const { ProfilePage } = await import('./profiles/profile-page');
const { CalendarsView } = await import('./calendars/calendars-view');
const { NewCalendarVersionPage } = await import('./calendars/calendar-editor-page');

const EMPTY = { items: [], nextCursor: null };

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{`${pathname}${search}`}</p>;
}

const wrap = (node: ReactNode, at: string, path: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[at]}>
        <Where />
        <Routes>
          <Route path={path} element={node} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const back = (list: string) => `back=${encodeURIComponent(list)}`;

// SETUP_UX_FIXES Phase 3: list filters live in the URL and sub-pages return to the list as it was left
describe('Setup sub-pages keep the list context', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(EMPTY), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('profiles: the unit and product filters are in the URL and the sub-page links carry the list address', () => {
    // page 53 ruling 4: "New profile" is in the Profiles card head
    wrap(<ProfilesTab />, '/setup/profiles?unitId=u1', '/setup/profiles');
    expect((screen.getByLabelText('Unit') as HTMLSelectElement).value).toBe('u1');
    fireEvent.change(screen.getByLabelText('Product'), { target: { value: 'p1' } });
    expect(screen.getByTestId('where')).toHaveTextContent('/setup/profiles?unitId=u1&productId=p1');
    expect(screen.getByTestId('profile-new')).toHaveAttribute('href', `/planning/profiles/new?${back('/setup/profiles?unitId=u1&productId=p1')}`);
  });

  it('profile page: "Back to Profiles & rates" returns to the filtered list; the area tab row stays, Profiles & rates highlighted', () => {
    wrap(<ProfilePage />, `/planning/profiles/pr9?${back('/setup/profiles?unitId=u1&productId=p1')}`, '/planning/profiles/:profileId');
    // page 53 ruling 11: "All profiles" at the band's end; the tab row highlights "Profiles"
    expect(screen.getByTestId('profile-list-exit')).toHaveAttribute('href', '/setup/profiles?unitId=u1&productId=p1');
    expect(screen.getByTestId('profile-list-exit')).toHaveTextContent('All profiles');
    const row = screen.getByRole('navigation', { name: 'Pages of this setup area' });
    expect(within(row).getByRole('link', { current: 'page' })).toHaveTextContent('Profiles');
    expect(within(row).getByRole('link', { name: 'Streams' })).toHaveAttribute('href', '/setup/profiles?tab=streams&unitId=u1');
  });

  it('profile page without a list address goes back to the list; a foreign address is ignored', () => {
    wrap(<ProfilePage />, `/planning/profiles/pr9?${back('/admin')}`, '/planning/profiles/:profileId');
    expect(screen.getByTestId('profile-list-exit')).toHaveAttribute('href', '/setup/profiles');
  });

  it('calendars: the unit is in the URL; a new version returns to the same unit on Back and Cancel', async () => {
    // UI review 52.4: the band is page 51's unit search field; the list of units comes from the units read
    const units = { items: [{ id: 'u1', code: 'U1', name: 'Unit 1', status: 'active' }], nextCursor: null };
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => new Response(JSON.stringify(String(input).includes('/units') ? units : EMPTY), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    // page 52 ruling 4: "New calendar version" is in the Calendar versions card head
    const { unmount } = wrap(<CalendarsView />, '/setup/calendars', '/setup/calendars');
    const band = screen.getByRole('group', { name: 'Calendar' });
    fireEvent.click(within(band).getByRole('button', { name: 'Open the calendar of list' }));
    fireEvent.click(await within(band).findByRole('option', { name: 'U1 — Unit 1' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/setup/calendars?unitId=u1'));
    expect(screen.getByTestId('where')).toHaveTextContent('/setup/calendars?unitId=u1');
    expect(screen.getByTestId('calendar-new')).toHaveAttribute('href', `/planning/calendars/new?unitId=u1&${back('/setup/calendars?unitId=u1')}`);
    unmount();
    // page 52 ruling 14: no back button on the version pages; Cancel returns to the same unit
    wrap(<NewCalendarVersionPage />, `/planning/calendars/new?unitId=u1&${back('/setup/calendars?unitId=u1')}`, '/planning/calendars/new');
    // the editor opens once the plant clock has answered (its day start seeds a new version, Task 1.8a)
    expect(await screen.findByTestId('calendar-cancel')).toHaveAttribute('href', '/setup/calendars?unitId=u1');
    expect(screen.queryByTestId('page-back')).toBeNull();
  });
});
