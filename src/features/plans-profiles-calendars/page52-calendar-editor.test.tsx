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
const EDITING = `${EDIT}?edit=1`;
const daysGroup = () => screen.getByRole('group', { name: 'Days of shift 1' });
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next' }));
const reasonOf = (button: HTMLElement) => document.getElementById(button.getAttribute('aria-describedby') ?? '')?.textContent;

/** From the Shifts step to the Review step, then "Save draft". */
async function saveFromShifts() {
  next();
  next();
  fireEvent.click(await screen.findByRole('button', { name: 'Save draft' }));
}

describe('page 52 — a draft and a new version (owner 14 Dec 2026: read first, the step form to change)', () => {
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

  it('a draft reads first: "Shifts & rates › <calendar> · Version 3", Draft, the dropdown, Publish… and Edit (primary) top right', async () => {
    openAt(EDIT);
    const heading = await screen.findByRole('heading', { level: 1, name: 'HDPE Extruder 1 · own calendar · Version 3' });
    const header = heading.closest('header') as HTMLElement;
    expect(within(header).getByTestId('version-state')).toHaveTextContent('Draft');
    expect(within(header).getByTestId('calendar-publish')).toHaveTextContent('Publish…');
    expect(within(header).getByTestId('calendar-edit')).toHaveTextContent('Edit');
    expect(within(header).getByRole('combobox', { name: 'Version' })).toBeTruthy();
    expect(await screen.findByRole('heading', { level: 2, name: 'Version 3' })).toBeTruthy();
    expect(screen.queryByTestId('calendar-step-calendar')).toBeNull();
  });

  it('Edit opens the steps Calendar · Shifts · Holidays & exclusions · Review; the calendar step at 32 px with its labels', async () => {
    openAt(EDIT);
    fireEvent.click(await screen.findByTestId('calendar-edit'));
    const step = await screen.findByTestId('calendar-step-calendar');
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('edit=1'));
    for (const label of ['Calendar', 'Shifts', 'Holidays & exclusions', 'Review']) expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(within(step).getByRole('group', { name: 'Calendar' })).toHaveTextContent('HDPE Extruder 1 · own calendar');
    for (const input of within(step).getAllByRole('textbox')) expect(input).toHaveClass('h-8');
    for (const label of [/^Production day starts at/, /^Effective from/, /^Effective to/]) expect(within(step).getByLabelText(label)).toBeTruthy();
    expect(screen.queryByTestId('calendar-publish')).toBeNull();
  });

  it('days: Every day on for a shift with no days; seven toggles from Saturday; no day closes Next with the reason; Sat + Sun saves [6, 7]', async () => {
    openAt(EDITING);
    await screen.findByTestId('calendar-step-calendar');
    next();
    const every = within(daysGroup()).getByRole('checkbox', { name: 'Every day' });
    expect(every).toBeChecked();
    fireEvent.click(every);
    const toggles = within(daysGroup()).getAllByRole('button');
    expect(toggles.map((t) => t.textContent)).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    const nextButton = screen.getByRole('button', { name: 'Next' });
    expect(nextButton).toBeDisabled();
    expect(reasonOf(nextButton)).toBe('Shift 1: Choose at least one day, or Every day.');
    fireEvent.click(toggles[0]);
    fireEvent.click(toggles[1]);
    await saveFromShifts();
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH')?.body as { shiftTemplates: Array<{ daysOfWeek?: number[] }> };
    expect(patch.shiftTemplates[0].daysOfWeek).toEqual([6, 7]);
    expect(await screen.findByTestId('step-result-success')).toHaveTextContent('Calendar draft saved');
    fireEvent.click(screen.getByRole('button', { name: 'Back to the draft' }));
    await waitFor(() => expect(screen.getByTestId('address')).not.toHaveTextContent('edit=1'));
  });

  it('days: turning Every day back on stores no list', async () => {
    openAt(EDITING);
    await screen.findByTestId('calendar-step-calendar');
    fireEvent.change(screen.getByLabelText(/^Production day starts at/), { target: { value: '01:00' } });
    next();
    const every = within(daysGroup()).getByRole('checkbox', { name: 'Every day' });
    fireEvent.click(every);
    fireEvent.click(within(daysGroup()).getAllByRole('button')[2]);
    fireEvent.click(within(daysGroup()).getByRole('checkbox', { name: 'Every day' }));
    await saveFromShifts();
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    const patch = calls.find((c) => c.method === 'PATCH')?.body as { shiftTemplates: Array<Record<string, unknown>> };
    expect('daysOfWeek' in patch.shiftTemplates[0]).toBe(false);
  });

  it('review: "Save draft" closed with its reason until a field changes; Cancel returns to reading the draft', async () => {
    openAt(EDITING);
    await screen.findByTestId('calendar-step-calendar');
    next();
    next();
    next();
    const save = await screen.findByRole('button', { name: 'Save draft' });
    expect(save).toBeDisabled();
    expect(reasonOf(save)).toBe('Nothing to save yet.');
    expect(await screen.findByTestId('calendar-review-facts')).toHaveTextContent('HDPE Extruder 1 · own calendar');
    expect((await screen.findByTestId('preview-empty')).textContent).toBe('No preview yet.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('address')).not.toHaveTextContent('edit=1'));
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });

  it('publish: asks first with what publishing does, then publishes', async () => {
    openAt(EDIT);
    const publish = await screen.findByTestId('calendar-publish');
    await waitFor(() => expect(publish).not.toBeDisabled());
    fireEvent.click(publish);
    const confirm = await screen.findByRole('alertdialog', { name: 'Publish calendar version 3?' });
    expect(confirm).toHaveTextContent('Version 3 becomes the calendar of HDPE Extruder 1 · own calendar from 20 Nov. Shifts are generated up to 90 days ahead; past days keep their shifts. A published version never changes.');
    fireEvent.click(within(confirm).getByRole('button', { name: 'Publish version' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST' && c.url.pathname.endsWith('/calendar-versions/d3/publish'))).toBe(true));
    expect(await screen.findByRole('dialog', { name: 'Calendar published' })).toBeTruthy();
  });

  it('publish: the drafter cannot publish (separation of duties, reason on hover); a SuperAdmin drafter can', async () => {
    actAs('manager_approver', 'user-bahram');
    const view = openAt(EDIT);
    const publish = await screen.findByTestId('calendar-publish');
    expect(publish).toBeDisabled();
    expect(reasonOf(publish)).toBe('You drafted this version: another calendar writer publishes it (separation of duties).');
    view.unmount();
    actAs('SuperAdmin', 'user-bahram');
    openAt(EDIT);
    await waitFor(() => expect(screen.getByTestId('calendar-publish')).not.toBeDisabled());
  });

  it('new: "Shifts & rates › New calendar version", the calendar read-only in its first step, no version dropdown, no Publish', async () => {
    openAt('/planning/calendars/new?unitId=u1');
    expect(await screen.findByRole('heading', { level: 1, name: 'New calendar version' })).toBeTruthy();
    const step = await screen.findByTestId('calendar-step-calendar');
    expect(within(step).getByRole('group', { name: 'Calendar' })).toHaveTextContent('HDPE Extruder 1 · own calendar');
    expect(screen.queryByRole('combobox', { name: 'Version' })).toBeNull();
    expect(screen.queryByTestId('calendar-publish')).toBeNull();
    expect(screen.getByTestId('page-parent')).toHaveTextContent('Shifts & rates');
  });
});
