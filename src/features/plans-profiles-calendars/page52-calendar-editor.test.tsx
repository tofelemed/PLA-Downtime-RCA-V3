import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { hdpeClockView } from '@/test/plant-clock-view';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { DRAFT_V3, openAt, readsOf, world } from './page52-test-kit';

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

/** the HDPE plant clock: these pages wait for the server's production day (1.9 review fix 13) */
const CLOCK = { plantClock: hdpeClockView() };
const EDIT = '/planning/calendars/d3/edit';
const daysGroup = () => screen.getByRole('group', { name: 'Days of shift 1' });

describe('page 52 — editing a draft and a new version', () => {
  let calls: V2Call[];
  beforeEach(() => {
    actAs('manager_approver', 'user-reza');
    const reads = readsOf(world());
    calls = stubV2Fetch((call) => {
      if (call.method === 'PATCH') return jsonResponse(200, { ...DRAFT_V3, ...call.body, rowVersion: 2 });
      if (call.method === 'POST' && call.url.pathname.endsWith('/publish')) return jsonResponse(200, { version: { ...DRAFT_V3, state: 'published' }, materialization: [] });
      return reads(call);
    }, CLOCK);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('details card: titled parts at 40 px with the new labels; header "Edit draft"', async () => {
    openAt(EDIT);
    expect(await screen.findByRole('heading', { level: 1, name: 'Edit draft' })).toBeTruthy();
    const details = (await screen.findByRole('heading', { level: 2, name: 'Details' })).closest('section') as HTMLElement;
    for (const part of ['Calendar', 'Shifts', 'Holidays', 'Exclusions']) expect(within(details).getByRole('group', { name: new RegExp(`^${part}`) })).toBeTruthy();
    for (const input of within(details).getAllByRole('textbox')) expect(input).toHaveClass('h-10');
    for (const label of [/^Production day starts at/, /^Effective from/, /^Effective to/]) expect(within(details).getByLabelText(label)).toBeTruthy();
  });

  it('days: Every day on for a shift with no days; seven toggles from Saturday; Sat + Sun saves [6, 7]; Every day again saves no list', async () => {
    openAt(EDIT);
    await screen.findByRole('heading', { level: 2, name: 'Details' });
    const every = within(daysGroup()).getByRole('checkbox', { name: 'Every day' });
    expect(every).toBeChecked();
    fireEvent.click(every);
    const toggles = within(daysGroup()).getAllByRole('button');
    expect(toggles.map((t) => t.textContent)).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    fireEvent.click(screen.getByTestId('calendar-save'));
    expect(await screen.findByText('Choose at least one day, or Every day.')).toBeTruthy();
    fireEvent.click(toggles[0]);
    fireEvent.click(toggles[1]);
    fireEvent.click(screen.getByTestId('calendar-save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH')?.body as { shiftTemplates: Array<{ daysOfWeek?: number[] }> };
    expect(patch.shiftTemplates[0].daysOfWeek).toEqual([6, 7]);
  });

  it('days: turning Every day back on stores no list', async () => {
    openAt(EDIT);
    await screen.findByRole('heading', { level: 2, name: 'Details' });
    const every = within(daysGroup()).getByRole('checkbox', { name: 'Every day' });
    fireEvent.click(every);
    fireEvent.click(within(daysGroup()).getAllByRole('button')[2]);
    fireEvent.click(within(daysGroup()).getByRole('checkbox', { name: 'Every day' }));
    fireEvent.change(screen.getByLabelText(/^Production day starts at/), { target: { value: '01:00' } });
    fireEvent.click(screen.getByTestId('calendar-save'));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH')?.body as { shiftTemplates: Array<Record<string, unknown>> };
    expect('daysOfWeek' in patch.shiftTemplates[0]).toBe(false);
  });

  it('buttons: one primary "Save draft", disabled with its reason until a field changes; Cancel goes back', async () => {
    openAt(`${EDIT}?back=${encodeURIComponent('/setup/calendars?unitId=u1')}`);
    const save = await screen.findByTestId('calendar-save');
    expect(save).toBeDisabled();
    expect(document.getElementById(save.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Nothing to save yet.');
    expect(screen.getByTestId('calendar-cancel')).toHaveAttribute('href', '/setup/calendars?unitId=u1');
    fireEvent.change(screen.getByLabelText(/^Production day starts at/), { target: { value: '01:00' } });
    expect(save).not.toBeDisabled();
  });

  it('publish card: waits for a save, asks first with what publishing does, then publishes', async () => {
    openAt(EDIT);
    const publish = await screen.findByTestId('calendar-publish');
    expect(publish).toHaveTextContent('Publish…');
    expect(publish).not.toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^Production day starts at/), { target: { value: '01:00' } });
    expect(publish).toBeDisabled();
    expect(document.getElementById(publish.getAttribute('aria-describedby') ?? '')).toHaveTextContent('Save the draft first: publishing uses the stored draft.');
    fireEvent.change(screen.getByLabelText(/^Production day starts at/), { target: { value: '00:00' } });
    await waitFor(() => expect(publish).not.toBeDisabled());
    fireEvent.click(publish);
    const confirm = await screen.findByRole('alertdialog', { name: 'Publish calendar version 3?' });
    expect(confirm).toHaveTextContent('Version 3 becomes the calendar of HDPE Extruder 1 from 20 Nov. Shifts are generated up to 90 days ahead; past days keep their shifts. A published version never changes.');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Publish version' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname.endsWith('/calendar-versions/d3/publish'))).toBe(true));
    expect(await screen.findByRole('dialog', { name: 'Calendar published' })).toBeTruthy();
  });

  it('publish card: the drafter cannot publish (separation of duties); a SuperAdmin drafter can', async () => {
    actAs('manager_approver', 'user-bahram');
    const view = openAt(EDIT);
    const publish = await screen.findByTestId('calendar-publish');
    expect(publish).toBeDisabled();
    expect(document.getElementById(publish.getAttribute('aria-describedby') ?? '')).toHaveTextContent('You drafted this version: another calendar writer publishes it (separation of duties).');
    view.unmount();
    actAs('SuperAdmin', 'user-bahram');
    openAt(EDIT);
    await waitFor(() => expect(screen.getByTestId('calendar-publish')).not.toBeDisabled());
  });

  it('new mode: "New calendar version", the band names the calendar without a version select, no Publish card', async () => {
    openAt('/planning/calendars/new?unitId=u1');
    expect(await screen.findByRole('heading', { level: 1, name: 'New calendar version' })).toBeTruthy();
    const band = screen.getByTestId('calendar-version-band');
    expect(within(band).getByRole('textbox', { name: 'Calendar' })).toHaveTextContent('HDPE Extruder 1 · own calendar');
    expect(within(band).queryByRole('combobox')).toBeNull();
    expect(screen.queryByTestId('calendar-publish')).toBeNull();
    expect((await screen.findByTestId('preview-empty')).textContent).toBe('No preview yet.');
  });
});
