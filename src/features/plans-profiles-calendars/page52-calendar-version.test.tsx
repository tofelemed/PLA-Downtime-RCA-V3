import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { EXT_V2, narrow, openAt, readsOf, world } from './page52-test-kit';

vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('./hooks/use-planning-refs', async () => {
  const { REFS: refs } = await import('./page52-fixtures');
  return { usePlanningRefs: () => refs };
});
vi.mock('./hooks/use-plant-week-start', () => ({ usePlantWeekStart: () => 'saturday' }));
vi.mock('@/lib/dates/zoned-time', async (original) => ({ ...(await original<typeof import('@/lib/dates/zoned-time')>()), plantToday: () => '2026-11-14' }));
vi.mock('@/features/ux-kit/labels/use-user-names', async (original) => {
  const { NAMES: names } = await import('./page52-fixtures');
  return {
    ...(await original<typeof import('@/features/ux-kit/labels/use-user-names')>()),
    useUserNames: () => ({ nameOf: (id: string | null | undefined) => (id ? (names[id] ?? 'Former user') : 'Former user') }),
  };
});

const BACK = `back=${encodeURIComponent('/setup/calendars?unitId=u1')}`;
const card = (name: string) => screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement;
/** Picks a production day from the field's calendar (owner 13 Dec 2026: dates from a calendar only). */
async function pick(scope: HTMLElement, label: string, iso: string) {
  await userEvent.click(within(scope).getByRole('button', { name: new RegExp(`^${label}: .*Open calendar$`) }));
  const day = await waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[data-date="${iso}"]`);
    if (!found) throw new Error(`calendar not open on ${iso}`);
    return found;
  });
  await userEvent.click(day);
}

const instance = (day: string, offset = 210) => ({
  id: null, unitId: 'u1', calendarVersionId: 'u1-v2', localDate: day, shiftName: 'Day', utcStart: `${day}T20:30:00.000Z`, utcEnd: `${day}T20:30:00.000Z`, durationSeconds: 86400,
  utcOffsetStart: offset, utcOffsetEnd: offset, localStart: '00:00', localEnd: '00:00', isExcluded: false, exclusionKind: null, exclusionReason: null, crewId: null,
});
const PREVIEW = {
  unitId: 'u1', siteId: 's1', timezone: 'Asia/Tehran', candidateVersionId: 'u1-v2', scheduledSeconds: 259200,
  instances: [instance('2026-11-01'), instance('2026-11-02'), instance('2026-11-03')], warnings: [], diff: { added: [], removed: [], changed: [], unchangedCount: 3 },
};

describe('page 52 — calendar version page', () => {
  let calls: V2Call[];
  let preview: typeof PREVIEW;
  beforeEach(() => {
    actAs('SuperAdmin');
    preview = PREVIEW;
    const reads = readsOf(world());
    calls = stubV2Fetch((call) => (call.method === 'POST' && call.url.pathname.endsWith('/calendars/preview') ? jsonResponse(200, preview) : reads(call)));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header (owner 14 Dec 2026): "Shifts & rates › <calendar> · Version n", the parent opening the list as it was left; no breadcrumb', async () => {
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    const heading = await screen.findByRole('heading', { level: 1, name: 'HDPE Extruder 1 · own calendar · Version 2' });
    const header = heading.closest('header') as HTMLElement;
    expect(within(header).getByTestId('page-parent')).toHaveTextContent('Shifts & rates');
    expect(within(header).getByTestId('page-parent')).toHaveAttribute('href', '/setup/calendars?unitId=u1');
    expect(within(header).getByTestId('in-force')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(screen.queryByText('Back to Calendars & crews')).toBeNull();
    expect(screen.queryByText('Back to calendars')).toBeNull();
  });

  it('the version dropdown top right, newest first, opens another version with back kept', async () => {
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    const header = (await screen.findByRole('heading', { level: 1, name: /Version 2$/ })).closest('header') as HTMLElement;
    const select = within(header).getByRole('combobox', { name: 'Version' }) as HTMLSelectElement;
    await waitFor(() => expect([...select.options].map((o) => o.textContent)).toEqual(['Version 2 · Published', 'Version 1 · Published']));
    expect(screen.queryByTestId('calendar-version-band')).toBeNull();
    fireEvent.change(select, { target: { value: 'u1-v1' } });
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe(`/planning/calendars/u1-v1?${BACK}`));
  });

  it('version card: label and value rows: the calendar, clock, day start and days with the year, who drafted and published and when; no inputs; New version from this top right for writers', async () => {
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    const version = card('Version 2');
    // UI review 52.5 (51.4): each fact once: the state is in the title line only
    expect(within(version).queryByTestId('version-state')).toBeNull();
    expect(within(version).queryByTestId('in-force')).toBeNull();
    expect(within(version).getByTestId('published-line')).toHaveTextContent('Drafted byBahramPublished byRezaPublished28 Oct 2026');
    // UI review 52.8: the date and its time never break apart
    expect(within(version).getByTestId('published-line').textContent).toContain('28 Oct 2026\u00a010:05');
    expect(version).toHaveAttribute('data-testid', 'calendar-immutable');
    const facts = within(version).getByTestId('published-line');
    expect(facts).toHaveTextContent('Asia/Tehran');
    expect(facts).toHaveTextContent('00:00');
    expect(facts).toHaveTextContent('28 Oct 2026 – open-ended');
    expect(version.querySelector('input')).toBeNull();
    const header = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
    expect(within(header).getByTestId('calendar-new-from')).toBeTruthy();
  });

  it('title line: a published version that is not in force keeps "Published"', async () => {
    openAt('/planning/calendars/u1-v1');
    const header = (await screen.findByRole('heading', { level: 1, name: /Version 1$/ })).closest('header') as HTMLElement;
    expect(within(header).getByTestId('version-state')).toHaveTextContent('Published');
    expect(within(header).queryByTestId('in-force')).toBeNull();
  });

  // owner D27, UI review 52.2: how the version was published, in words; never the stored code
  it('version card: a daily calendar reads "with loss accounting policy version 2"; a re-publish adds its reason; no code shows', async () => {
    vi.unstubAllGlobals();
    const daily = { ...EXT_V2, createdBy: 'user-reza', republishReason: 'loss_accounting daily calendar', publishedWithPolicyVersion: 2, publishedAgainReason: null };
    const again = { ...EXT_V2, id: 'u1-v9', republishReason: 'Holiday added after review', publishedWithPolicyVersion: null, publishedAgainReason: 'Holiday added after review' };
    stubV2Fetch(readsOf(world({ versions: { 'u1-v2': daily, 'u1-v9': again } })));
    const view = openAt('/planning/calendars/u1-v2');
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    expect(within(card('Version 2')).getByTestId('published-line')).toHaveTextContent('Drafted byRezaPublished byReza with loss accounting policy version 2Published28 Oct 2026');
    expect(document.body.textContent).not.toContain('loss_accounting');
    expect(document.body.textContent).not.toContain('Published again');
    view.unmount();
    openAt('/planning/calendars/u1-v9');
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    expect(within(card('Version 2')).getByTestId('published-line')).toHaveTextContent('Published againHoliday added after review');
  });

  it('readers get no "New version from this"', async () => {
    actAs('production_accountant');
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    expect(screen.queryByTestId('calendar-new-from')).toBeNull();
  });

  it('"End this override" (7.2a, T09): on the unit version in force only; it opens a new version ending on the next production day', async () => {
    const view = openAt(`/planning/calendars/u1-v2?${BACK}`);
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    fireEvent.click(screen.getByRole('button', { name: 'End this override' }));
    await waitFor(() => expect(screen.getByTestId('address').textContent).toContain('/planning/calendars/new?from=u1-v2&endOverride=1'));
    await waitFor(() => expect(document.getElementById('calTo')).toHaveValue('2026-11-15'));
    expect(document.getElementById('calFrom')).toHaveValue('2026-10-28');
    view.unmount();
    const other = openAt('/planning/calendars/u1-v1');
    await screen.findByRole('heading', { level: 2, name: 'Version 1' });
    expect(screen.queryByRole('button', { name: 'End this override' })).toBeNull();
    other.unmount();
    openAt('/planning/calendars/site-v1');
    await screen.findByRole('heading', { level: 2, name: 'Version 1' });
    expect(screen.queryByRole('button', { name: 'End this override' })).toBeNull();
  });

  it('readers get no "End this override"', async () => {
    actAs('production_accountant');
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    expect(screen.queryByRole('button', { name: 'End this override' })).toBeNull();
  });

  it('shifts card: the 24 h shift reads "00:00 next day (24 h)" and "Every day"; days in the plant week order', async () => {
    vi.unstubAllGlobals();
    const v = { ...EXT_V2, shiftTemplates: [EXT_V2.shiftTemplates[0], { name: 'W', startLocal: '06:00', endLocal: '14:00', daysOfWeek: [6, 7, 1, 2, 3] }] };
    stubV2Fetch(readsOf(world({ versions: { 'u1-v2': v } })));
    openAt('/planning/calendars/u1-v2');
    await screen.findByRole('heading', { level: 2, name: 'Shifts' });
    const shifts = card('Shifts');
    expect(within(shifts).getByText('00:00 next day (24 h)')).toBeTruthy();
    expect(within(shifts).getByText('Every day')).toBeTruthy();
    expect(within(shifts).getByText('Sat, Sun, Mon, Tue, Wed')).toBeTruthy();
  });

  // UI review 52.3: one line instead of two empty panels; a single empty list reads one line under its caption
  it('holidays card: one muted line when both lists are empty, with no empty-state panel', async () => {
    openAt('/planning/calendars/u1-v2');
    await screen.findByRole('heading', { level: 2, name: 'Holidays and exclusions' });
    const holidays = card('Holidays and exclusions');
    expect(within(holidays).getByTestId('holidays-none')).toHaveTextContent('No holidays or exclusions.');
    expect(within(holidays).queryByRole('table')).toBeNull();
    expect(within(holidays).queryByText('No holidays.')).toBeNull();
    expect(holidays.querySelector('[data-state="empty"]')).toBeNull();
  });

  it('holidays card: with exclusions only, "Holidays" captions "No holidays." and the exclusions show as a table', async () => {
    vi.unstubAllGlobals();
    const withExclusion = { ...EXT_V2, exclusions: [{ from: '2026-11-01T06:30:00.000Z', to: '2026-11-01T10:30:00.000Z', kind: 'planned_shutdown' as const, reason: 'Inspection' }] };
    stubV2Fetch(readsOf(world({ versions: { 'u1-v2': withExclusion } })));
    openAt('/planning/calendars/u1-v2');
    await screen.findByRole('heading', { level: 2, name: 'Holidays and exclusions' });
    const holidays = card('Holidays and exclusions');
    const list = within(holidays).getByTestId('holidays');
    expect(list).toHaveTextContent('Holidays');
    expect(within(list).getByText('No holidays.')).toBeTruthy();
    expect(within(list).queryByRole('table')).toBeNull();
    expect(within(within(holidays).getByTestId('exclusions')).getByRole('table', { name: 'Exclusions' })).toBeTruthy();
  });

  // UI review 52.6: the button, then its reason, aligned with it; the days are asked for once
  it('preview: unit and days in the card head, "Preview" at its end with its reason on hover; the empty line reads "No preview yet." alone', async () => {
    openAt('/planning/calendars/u1-v2');
    const panel = await screen.findByTestId('calendar-preview');
    const head = card('Preview');
    const run = within(head).getByTestId('calendar-preview-run');
    expect(run).toBeDisabled();
    expect(within(head).getByTestId('disabled-reason')).toHaveTextContent('Enter the first and last production days.');
    expect(within(head).getByRole('combobox', { name: 'Unit' })).toHaveValue('u1');
    expect(within(panel).getByTestId('preview-empty').textContent).toBe('No preview yet.');
  });

  it('preview: one Preview button posts the stored version; only non-zero differences; the offset once when it never changes', async () => {
    openAt('/planning/calendars/u1-v2');
    await screen.findByTestId('calendar-preview');
    const head = card('Preview');
    expect(within(head).getAllByRole('button', { name: 'Preview' })).toHaveLength(1);
    await pick(head, 'First production day', '2026-11-01');
    await pick(head, 'Last production day', '2026-11-03');
    fireEvent.click(within(head).getByTestId('calendar-preview-run'));
    const line = await screen.findByTestId('preview-scheduled');
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ unitId: 'u1', candidateVersionId: 'u1-v2', localFrom: '2026-11-01', localTo: '2026-11-03' });
    expect(line.textContent).toMatch(/^Scheduled 3(\.0)? d over 3 shifts \(Asia\/Tehran, \+03:30\) · No change from what is stored$/);
    expect(screen.queryByRole('columnheader', { name: 'UTC offset' })).toBeNull();
  });

  it('preview differences and a changing offset: "3 added" only, and the UTC offset column', async () => {
    preview = { ...PREVIEW, instances: [instance('2026-11-01'), instance('2026-11-02', 270)], diff: { added: [instance('a'), instance('b'), instance('c')], removed: [], changed: [], unchangedCount: 0 } as unknown as typeof PREVIEW.diff };
    openAt('/planning/calendars/u1-v2');
    await screen.findByTestId('calendar-preview');
    const head = card('Preview');
    await pick(head, 'First production day', '2026-11-01');
    await pick(head, 'Last production day', '2026-11-02');
    fireEvent.click(within(head).getByTestId('calendar-preview-run'));
    const line = await screen.findByTestId('preview-scheduled');
    expect(line.textContent).toMatch(/· 3 added$/);
    expect(line.textContent).not.toContain('+03:30');
    expect(screen.getByRole('columnheader', { name: 'UTC offset' })).toBeTruthy();
  });

  it('phone: no band summary button; the title names the calendar and version', async () => {
    narrow();
    openAt('/planning/calendars/u1-v2');
    expect(await screen.findByRole('heading', { level: 1, name: 'HDPE Extruder 1 · own calendar · Version 2' })).toBeTruthy();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });
});
