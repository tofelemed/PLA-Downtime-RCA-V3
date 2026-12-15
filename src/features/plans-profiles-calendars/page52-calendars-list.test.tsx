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

  it('header (owner 14 Dec 2026): the eyebrow "Configuration" and "Shifts & rates"; no button in the header', async () => {
    start();
    openAt('/setup/calendars');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Shifts & rates' });
    const header = heading.closest('header') as HTMLElement;
    expect(within(header).getByText('Configuration')).toBeTruthy();
    expect(screen.queryByTestId('decision-banner')).toBeNull();
    expect(header.querySelector('[data-testid="calendar-new"]')).toBeNull();
  });

  it('tabs top right: Calendars (current) · Crews · Profiles & rates · Grade transitions · Streams; no foot strip', async () => {
    start();
    openAt('/setup/calendars');
    const row = await screen.findByRole('navigation', { name: 'Pages of Shifts & rates' });
    expect(within(row).getAllByRole('link').map((link) => link.textContent)).toEqual(['Calendars', 'Crews', 'Profiles & rates', 'Grade transitions', 'Streams']);
    expect(within(row).getByRole('link', { current: 'page' })).toHaveTextContent('Calendars');
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
    fireEvent.click(within(row).getByRole('link', { name: 'Crews' }));
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent('/setup/calendars?view=crews'));
  });

  // UI review 52.4: page 51's unit search field, "Site calendar" first; the URL key stays `unitId`
  it('card head filter: the search field "Calendar of" reading "Plant calendar"; a unit from the address', async () => {
    start();
    const view = openAt('/setup/calendars');
    const card = (await screen.findByRole('heading', { level: 2, name: 'Calendar versions' })).closest('section') as HTMLElement;
    expect(within(card).getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'Plant calendar');
    view.unmount();
    openAt('/setup/calendars?unitId=u1');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'HDPE Extruder 1 · EXT1'));
  });

  it('choosing a unit never leaves the plant calendar\'s versions clickable under its name while its own list loads', async () => {
    const reads = readsOf(world());
    const pending = new Promise<Response>(() => undefined);
    stubV2Fetch((call) => (call.url.searchParams.get('unitId') === 'u1' ? (pending as unknown as Response) : reads(call)));
    openAt('/setup/calendars');
    expect(await screen.findByTestId('calendar-version-row')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Calendar of' }), { target: { value: 'Extruder 1' } });
    fireEvent.click(await screen.findByRole('option', { name: /HDPE Extruder 1/ }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'HDPE Extruder 1 · EXT1'));
    expect(screen.queryByTestId('calendar-version-row')).toBeNull();
  });

  it('a plant with two sites names the site calendar (owner 11 Dec 2026)', async () => {
    start(world({ site: [], unit: {}, own: [], sites: [{ id: 's1', name: 'HDPE plant', isDefault: true }, { id: 's2', name: 'North yard', isDefault: false }] }));
    openAt('/setup/calendars');
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Calendar of' })).toHaveAttribute('placeholder', 'Site calendar'));
    expect(await screen.findByText(/^No site calendar version yet/)).toBeTruthy();
    expect(await screen.findByText('Every unit uses the site calendar.')).toBeTruthy();
  });

  it('below 640 px the card head field shows, with no summary button', async () => {
    narrow();
    start();
    openAt('/setup/calendars');
    expect(await screen.findByRole('combobox', { name: 'Calendar of' })).toBeTruthy();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });

  it('crews below 640 px: the one crew select shows, with no summary button', async () => {
    narrow();
    start();
    openAt('/setup/calendars?view=crews');
    expect(await screen.findByRole('combobox', { name: 'Crew' })).toBeTruthy();
    expect(screen.queryByTestId('band-summary')).toBeNull();
  });

  it('card: "Calendar versions" with its "?" and "New calendar version" (unit and back kept) at the head\'s end; viewers get the Read-only hint', async () => {
    start();
    const view = openAt('/setup/calendars?unitId=u1');
    const card = (await screen.findByRole('heading', { level: 2, name: 'Calendar versions' })).closest('section') as HTMLElement;
    const add = within(card).getByTestId('calendar-new');
    expect(add.getAttribute('href')).toContain('/planning/calendars/new?unitId=u1');
    expect(add.getAttribute('href')).toContain('back=');
    const help = within(card).getByRole('button', { name: 'About this card: Calendar versions' });
    expect(help.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    view.unmount();
    actAs('viewer');
    openAt('/setup/calendars');
    await screen.findByRole('heading', { level: 2, name: 'Calendar versions' });
    expect(screen.queryByTestId('calendar-new')).toBeNull();
    expect(screen.getByTestId('read-only-hint')).toBeTruthy();
  });

  // UI review 52.5 (51.4): "In force" takes the state badge's place; a published version not in force keeps "Published"
  it('columns, one value per cell: Version · State · Day starts · Effective · Shifts; "In force" in place of the state; short dates; a foreign zone brings Time zone back', async () => {
    start();
    const view = openAt('/setup/calendars');
    const row = await screen.findByTestId('calendar-version-row');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Version', 'State', 'Day starts', 'Effective', 'Shifts']);
    const cell = row.closest('tr') as HTMLElement;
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
    const first = rows.find((row) => row.getAttribute('data-version') === '1')?.closest('tr') as HTMLElement;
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

  it('crews: the card head chooses a crew into the address; Add crew (grey) and Add rotation (primary) at its end; cycle words', async () => {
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
    expect(await screen.findByText('Add a crew first.')).toHaveClass('sr-only');
  });

  it('help: the versions "?" holds the rules: reduced hours keep their windows, the scheduled-time formula', async () => {
    start();
    openAt('/setup/calendars');
    fireEvent.click(await screen.findByRole('button', { name: 'About this card: Calendar versions' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('keeps only its working windows');
    expect(dialog).toHaveTextContent('Sustained capacity = sustained rate × scheduled time');
    expect(dialog).not.toHaveTextContent('does not shorten the shifts');
    expect(EXT_V1.inForce).toBe(false);
  });
});
