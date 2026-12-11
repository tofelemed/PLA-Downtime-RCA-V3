import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { resetSessionBootstrap } from '@/api/v2/queries/session-bootstrap';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, listPage, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { openAt, readsOf, world } from './page52-test-kit';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('./hooks/use-plant-week-start', () => ({ usePlantWeekStart: () => 'saturday' }));

const SITE = { id: 's1', name: 'HDPE plant', timezone: 'Asia/Tehran', timezoneFallback: false, operationalDayStart: '06:00', isDefault: true };
const VIEWS = [
  ['calendar versions', '/setup/calendars', 'calendars-tab', /calendar version yet|No calendar versions/],
  ['crews', '/setup/calendars?view=crews', 'crew-rotations', /has no crews yet|No crews|No crew chosen/],
] as const;

describe('page 52 while the plant’s sites are unknown (hide-site review, item 3)', () => {
  let calls: V2Call[];
  let sites: () => Response | Promise<Response>;

  beforeEach(() => {
    actAs('SuperAdmin');
    resetSessionBootstrap();
    const reads = readsOf(world());
    // the stub awaits a promised answer, so a pending one is a request still running
    calls = stubV2Fetch((call) => (call.url.pathname.endsWith('/sites') ? (sites() as Response) : reads(call)));
  });
  afterEach(() => vi.unstubAllGlobals());

  const listsAsked = () => calls.filter((call) => /\/(crews|calendar-versions)$/.test(call.url.pathname));

  it.each(VIEWS)('%s: pending: loading, no empty text and no list asked for', async (_name, at, testId, empty) => {
    sites = () => new Promise<Response>(() => undefined);
    openAt(at);
    const view = await screen.findByTestId(testId, {}, { timeout: 15_000 });
    // a list loads as a busy table, the crews card as the standard loading state
    await vi.waitFor(() => expect(view.querySelector('table[aria-busy="true"], [role="status"]')).not.toBeNull(), { timeout: 15_000 });
    expect(screen.queryByText(empty)).toBeNull();
    expect(listsAsked()).toEqual([]);
  });

  it.each(VIEWS)('%s: failed: the error with Retry, no empty text; Retry brings the list', async (_name, at, testId, empty) => {
    sites = () => jsonResponse(422, errorBody('SOMETHING', 'The sites could not be read.'));
    openAt(at);
    const view = await screen.findByTestId(testId, {}, { timeout: 15_000 });
    const retry = await within(view).findByRole('button', { name: 'Retry' }, { timeout: 15_000 });
    expect(screen.queryByText(empty)).toBeNull();
    expect(listsAsked()).toEqual([]);
    sites = () => jsonResponse(200, listPage([SITE]));
    fireEvent.click(retry);
    await vi.waitFor(() => expect(listsAsked().some((call) => call.url.searchParams.get('siteId') === 's1')).toBe(true), { timeout: 15_000 });
  });
});
