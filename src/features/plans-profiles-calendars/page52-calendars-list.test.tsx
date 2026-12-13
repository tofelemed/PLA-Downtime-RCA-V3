import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { actAs } from '@/test/acting-user';
import { stubV2Fetch } from '@/test/v2-fetch';
import { REFS, EXT_V1, SITE_V1, narrow, openAt, readsOf, world, type CalendarWorld } from './page52-test-kit';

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

const start = (w: CalendarWorld = world()) => stubV2Fetch(readsOf(w));

describe('page 52 — Calendars & crews list', () => {
  beforeEach(() => {
    actAs('SuperAdmin');
    expect(REFS.timezone).toBe('Asia/Tehran');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('header: the eyebrow "Configuration" above the title; no note and no button in the header', async () => {
    start();
    openAt('/setup/calendars');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Calendars & crews' });
    const header = heading.closest('header') as HTMLElement;
    expect(within(header).getByText('Configuration')).toBeTruthy();
    expect(screen.queryByTestId('decision-banner')).toBeNull();
    expect(header.querySelector('[data-testid="calendar-new"]')).toBeNull();
  });

  it('views: Calendar versions (current) and Crews; no foot strip on either view (owner 9 Dec 2026)', async () => {
    start();
    openAt('/setup/calendars');
    const row = await screen.findByRole('navigation', { name: 'Views' });
    expect(within(row).getByRole('link', { current: 'page' })).toHaveTextContent('Calendar versions');
    expect(screen.queryByTestId('calendars-foot')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    fireEvent.click(within(row).getByRole('link', { name: 'Crews' }));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/setup/calendars?view=crews'));
    expect(screen.queryByTestId('calendars-foot')).toBeNull();
  });

  // UI review 52.4: page 51's unit search field, "Site calendar" first; the URL key stays `unitId`
  it('band: a group "Calendar" with the search field "Calendar of" reading "Plant calendar"; a unit from the address', async () => {
    start();
    const view = openAt('/setup/calendars');
    const band = await screen.findByRole('group', { name: 'Calendar' });
    expect(within(band).getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'Plant calendar');
    view.unmount();
    openAt('/setup/calendars?unitId=u1');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'HDPE Extruder 1 · EXT1'));
  });

  it('a plant with two sites names the site calendar (owner 11 Dec 2026)', async () => {
    start(world({ site: [], unit: {}, own: [], sites: [{ id: 's1', name: 'HDPE plant', isDefault: true }, { id: 's2', name: 'North yard', isDefault: false }] }));
    openAt('/setup/calendars');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'Site calendar'));
    expect(await screen.findByText(/^No site calendar version yet/)).toBeTruthy();
    expect(await screen.findByText('Every unit uses the site calendar.')).toBeTruthy();
  });

  it('band below 640 px: one control, so the band does not fold; the field shows', async () => {
    narrow();
    start();
    openAt('/setup/calendars');
    expect(await screen.findByRole('combobox', { name: 'Calendar of' })).toBeTruthy();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });

  it('crews band below 640 px: the one crew select shows, with no summary button', async () => {
    narrow();
    start();
    openAt('/setup/calendars?view=crews');
    expect(await screen.findByRole('combobox', { name: 'Crew' })).toBeTruthy();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });

  it('card: "Calendar versions" with "New calendar version" (unit and back kept) and its help last; viewers get the Read-only hint', async () => {
    start();
    const view = openAt('/setup/calendars?unitId=u1');
    const card = (await screen.findByRole('heading', { level: 2, name: 'Calendar versions' })).closest('section') as HTMLElement;
    const add = within(card).getByTestId('calendar-new');
    expect(add.getAttribute('href')).toContain('/planning/calendars/new?unitId=u1');
    expect(add.getAttribute('href')).toContain('back=');
    expect(within(card).getByRole('button', { name: 'About this card: Calendar versions' })).toBeTruthy();
    view.unmount();
    actAs('viewer');
    openAt('/setup/calendars');
    await screen.findByRole('heading', { level: 2, name: 'Calendar versions' });
    expect(screen.queryByTestId('calendar-new')).toBeNull();
    expect(screen.getByTestId('read-only-hint')).toBeTruthy();
  });

  // UI review 52.5 (51.4): "In force" takes the state badge's place; a published version not in force keeps "Published"
  it('columns: Version · Effective · Shifts; "Version 1" with "In force" in place of its state; short dates; a foreign zone brings Time zone back', async () => {
    start();
    const view = openAt('/setup/calendars');
    const row = await screen.findByTestId('calendar-version-row');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Version', 'Effective', 'Shifts']);
    const cell = row.closest('td') as HTMLElement;
    expect(within(cell).queryByTestId('version-state')).toBeNull();
    expect(within(cell).getByTestId('in-force')).toHaveTextContent('In force');
    expect(within(cell).getByTestId('in-force')).toHaveAttribute('data-state', 'published');
    const effective = screen.getByText('17 Oct – open-ended');
    expect(effective).toHaveAttribute('title', '17 Oct 2026 – open-ended');
    expect(screen.getByText('3 shifts')).toBeTruthy();
    view.unmount();
    start(world({ site: [{ ...SITE_V1, timezone: 'Europe/Berlin' }] }));
    openAt('/setup/calendars');
    expect(await screen.findByRole('columnheader', { name: 'Time zone' })).toBeTruthy();
  });

  it('a published version the server marks superseded reads "Superseded", not "Published" (P4 follow-up 4)', async () => {
    const v2 = { ...SITE_V1, id: 'site-v2', version: 2, inForce: true, superseded: false };
    start(world({ site: [v2, { ...SITE_V1, inForce: false, superseded: true }] }));
    openAt('/setup/calendars');
    const rows = await screen.findAllByTestId('calendar-version-row');
    const first = rows.find((row) => row.getAttribute('data-version') === '1')?.closest('td') as HTMLElement;
    expect(within(first).getByTestId('version-state')).toHaveTextContent('Superseded');
    expect(within(first).getByTestId('version-state')).toHaveAttribute('data-state', 'superseded');
  });

  it('own calendars (Ask 52.2): the site view names the units on their own calendar; a failed read shows Retry (UI review 52.7)', async () => {
    start();
    const view = openAt('/setup/calendars');
    const line = await screen.findByTestId('own-calendar-line');
    expect(line).toHaveTextContent('Own calendar: HDPE Extruder 1');
    expect(within(line).getByRole('link', { name: 'HDPE Extruder 1' }).getAttribute('href')).toContain('unitId=u1');
    view.unmount();
    vi.unstubAllGlobals();
    start(world({ own: null }));
    openAt('/setup/calendars');
    await screen.findByTestId('calendar-version-row');
    const failed = await screen.findByTestId('own-calendar-line');
    expect(failed).toHaveTextContent('The units on their own calendar could not be loaded.');
    expect(within(failed).getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(failed).not.toHaveTextContent('Every unit uses the plant calendar.');
  });

  it('own calendars before the plant has a published site calendar: a neutral line, no error and no Retry (Task 1.4)', async () => {
    start(world({ site: [], unit: {}, own: [], ownAsOf: null }));
    openAt('/setup/calendars');
    const line = await screen.findByTestId('own-calendar-line');
    expect(line).toHaveTextContent('No plant calendar is published yet.');
    expect(within(line).queryByRole('button', { name: 'Retry' })).toBeNull();
    expect(line).not.toHaveTextContent('could not be loaded');
    expect(line).not.toHaveTextContent('Every unit uses the plant calendar.');
  });

  it('empty texts say what applies; a failed list shows its error and Retry, never the empty text', async () => {
    start(world({ site: [], unit: {} }));
    const site = openAt('/setup/calendars');
    expect(await screen.findByText('No plant calendar version yet: units without their own calendar get no shifts until one is published.')).toBeTruthy();
    site.unmount();
    const unit = openAt('/setup/calendars?unitId=u2');
    expect(await screen.findByText('HDPE Extruder 2 has no calendar of its own: the plant calendar applies.')).toBeTruthy();
    unit.unmount();
    vi.unstubAllGlobals();
    start(world({ failList: true }));
    openAt('/setup/calendars?unitId=u1');
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeTruthy();
    expect(screen.queryByText(/has no calendar of its own/)).toBeNull();
  });

  it('phone rows: one column; the stacked cell holds the version, its badges, the days and the shift count', async () => {
    narrow();
    start();
    openAt('/setup/calendars');
    const stacked = await screen.findByTestId('calendar-version-stacked');
    expect(stacked).toHaveTextContent('Version 1');
    expect(within(stacked).getByTestId('in-force')).toBeTruthy();
    expect(stacked).toHaveTextContent('17 Oct – open-ended');
    expect(stacked).toHaveTextContent('3 shifts');
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
  });

  it('crews view: the band chooses a crew into the address; Add crew (outline) and Add rotation (primary) in the card head; cycle words', async () => {
    start();
    const view = openAt('/setup/calendars?view=crews');
    const select = (await screen.findByRole('combobox', { name: 'Crew' })) as HTMLSelectElement;
    expect(screen.getByTestId('crew-add')).toBeTruthy();
    expect(screen.getByTestId('rotation-add').className).not.toContain('border-input');
    await waitFor(() => expect(select.options.length).toBe(4));
    fireEvent.change(select, { target: { value: 'crew-a' } });
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('crewId=crew-a'));
    const row = await screen.findByTestId('rotation-row');
    const tr = row.closest('tr') as HTMLElement;
    expect(tr).toHaveTextContent('17 Oct – open-ended');
    expect(tr).toHaveTextContent('A, B, C');
    view.unmount();
    start(world({ crews: [] }));
    openAt('/setup/calendars?view=crews');
    await waitFor(() => expect(screen.getByTestId('rotation-add')).toBeDisabled());
    expect(await screen.findByText('Add a crew first.')).toBeTruthy();
  });

  it('help: the versions help says what reduced hours do now, not the stale note', async () => {
    start();
    openAt('/setup/calendars');
    fireEvent.click(await screen.findByRole('button', { name: 'About this card: Calendar versions' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('keeps only the working windows entered');
    expect(dialog).not.toHaveTextContent('does not shorten the shifts');
    expect(EXT_V1.inForce).toBe(false);
  });
});
