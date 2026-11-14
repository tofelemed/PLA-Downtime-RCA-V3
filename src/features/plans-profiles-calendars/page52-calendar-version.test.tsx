import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

  it('header: the eyebrow and "Calendar version"; no breadcrumb and no back buttons', async () => {
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    const heading = await screen.findByRole('heading', { level: 1, name: 'Calendar version' });
    expect(within(heading.closest('header') as HTMLElement).getByText('Configuration')).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
    expect(screen.queryByText('Back to Calendars & crews')).toBeNull();
    expect(screen.queryByText('Back to calendars')).toBeNull();
  });

  it('band: the calendar read-only, the version select newest first opening another version with back kept, "All calendars" at the end', async () => {
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    const band = await screen.findByTestId('calendar-version-band');
    expect(await within(band).findByRole('textbox', { name: 'Calendar' })).toHaveTextContent('HDPE Extruder 1 · own calendar');
    const select = within(band).getByRole('combobox', { name: 'Version' }) as HTMLSelectElement;
    await waitFor(() => expect([...select.options].map((o) => o.textContent)).toEqual(['Version 2 · Published', 'Version 1 · Published']));
    const exit = within(band).getByTestId('calendar-list-exit');
    expect(exit).toHaveTextContent('All calendars');
    expect(exit.querySelector('[data-exit-glyph]')).toBeTruthy();
    expect(exit).toHaveAttribute('href', '/setup/calendars?unitId=u1');
    fireEvent.change(select, { target: { value: 'u1-v1' } });
    await waitFor(() => expect(screen.getByTestId('address').textContent).toBe(`/planning/calendars/u1-v1?${BACK}`));
  });

  it('version card: state and "In force", who drafted and published and when, the facts with the year, no inputs; New version from this for writers', async () => {
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    const version = card('Version 2');
    expect(within(version).getByTestId('version-state')).toBeTruthy();
    expect(within(version).getByTestId('in-force')).toBeTruthy();
    expect(within(version).getByTestId('published-line')).toHaveTextContent('Drafted by Bahram · Published by Reza · 28 Oct 2026 10:05');
    const facts = within(version).getByTestId('calendar-immutable');
    expect(facts).toHaveTextContent('Asia/Tehran');
    expect(facts).toHaveTextContent('00:00');
    expect(facts).toHaveTextContent('28 Oct 2026 – open-ended');
    expect(version.querySelector('input')).toBeNull();
    expect(within(version).getByTestId('calendar-new-from')).toBeTruthy();
  });

  it('readers get no "New version from this"', async () => {
    actAs('production_accountant');
    openAt(`/planning/calendars/u1-v2?${BACK}`);
    await screen.findByRole('heading', { level: 2, name: 'Version 2' });
    expect(screen.queryByTestId('calendar-new-from')).toBeNull();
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

  it('holidays card: "No holidays." and "No exclusions." when both lists are empty', async () => {
    openAt('/planning/calendars/u1-v2');
    await screen.findByRole('heading', { level: 2, name: 'Holidays and exclusions' });
    const holidays = card('Holidays and exclusions');
    expect(within(holidays).getByText('No holidays.')).toBeTruthy();
    expect(within(holidays).getByText('No exclusions.')).toBeTruthy();
  });

  it('preview: one Preview button posts the stored version; only non-zero differences; the offset once when it never changes', async () => {
    openAt('/planning/calendars/u1-v2');
    const panel = await screen.findByTestId('calendar-preview');
    expect(within(panel).getAllByRole('button', { name: 'Preview' })).toHaveLength(1);
    const from = within(panel).getByLabelText(/^First production day/);
    const to = within(panel).getByLabelText(/^Last production day/);
    fireEvent.change(from, { target: { value: '2026-11-01' } });
    fireEvent.blur(from);
    fireEvent.change(to, { target: { value: '2026-11-03' } });
    fireEvent.blur(to);
    fireEvent.click(within(panel).getByTestId('calendar-preview-run'));
    const line = await screen.findByTestId('preview-scheduled');
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({ unitId: 'u1', candidateVersionId: 'u1-v2', localFrom: '2026-11-01', localTo: '2026-11-03' });
    expect(line.textContent).toMatch(/^Scheduled 3(\.0)? d over 3 shifts \(Asia\/Tehran, \+03:30\) · No change from what is stored$/);
    expect(screen.queryByRole('columnheader', { name: 'UTC offset' })).toBeNull();
  });

  it('preview differences and a changing offset: "3 added" only, and the UTC offset column', async () => {
    preview = { ...PREVIEW, instances: [instance('2026-11-01'), instance('2026-11-02', 270)], diff: { added: [instance('a'), instance('b'), instance('c')], removed: [], changed: [], unchangedCount: 0 } as unknown as typeof PREVIEW.diff };
    openAt('/planning/calendars/u1-v2');
    const panel = await screen.findByTestId('calendar-preview');
    for (const [label, value] of [[/^First production day/, '2026-11-01'], [/^Last production day/, '2026-11-02']] as const) {
      const field = within(panel).getByLabelText(label);
      fireEvent.change(field, { target: { value } });
      fireEvent.blur(field);
    }
    fireEvent.click(within(panel).getByTestId('calendar-preview-run'));
    const line = await screen.findByTestId('preview-scheduled');
    expect(line.textContent).toMatch(/· 3 added$/);
    expect(line.textContent).not.toContain('+03:30');
    expect(screen.getByRole('columnheader', { name: 'UTC offset' })).toBeTruthy();
  });

  it('phone: the band is one button "HDPE Extruder 1 · Version 2", the number never broken off', async () => {
    narrow();
    openAt('/planning/calendars/u1-v2');
    expect(await screen.findByRole('button', { name: /HDPE Extruder 1 · Version\u00a02/ })).toBeTruthy();
  });
});
