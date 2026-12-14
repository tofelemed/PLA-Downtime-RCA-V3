import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { PLANT, stubAdmin, type AdminWorld } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { errorBody, type V2Call } from '@/test/v2-fetch';
import { SettingsPage } from './settings-page';
import { READ_ONLY_REASON } from './week-start-choices';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const PLANT_ZONE = { timezone: 'Asia/Tehran', source: 'plant', loading: false };
const zone = vi.hoisted(() => ({ value: { timezone: 'Asia/Tehran', source: 'plant', loading: false } }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => zone.value }));

let calls: V2Call[];

function show(role: string, id = 'user-1', world: AdminWorld = {}) {
  actAs(role, id);
  calls = stubAdmin(world);
  return renderAt(<SettingsPage />, '/setup/plant-settings', '/setup/plant-settings');
}
const card = async (title: string) => (await screen.findByRole('heading', { name: title, level: 2 })).closest('section') as HTMLElement;
/** The value of a label/value row: the `dd` after the `dt` reading `term`. */
const valueOf = (scope: HTMLElement, term: string) => within(scope).getByText(term, { selector: 'dt' }).nextElementSibling as HTMLElement;
const patches = () => calls.filter((call) => call.method === 'PATCH');
async function pick(dialog: HTMLElement, field: RegExp, option: RegExp) {
  fireEvent.keyDown(within(dialog).getByRole('combobox', { name: field }), { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  zone.value = PLANT_ZONE;
  actAs('SuperAdmin');
});

describe('Plant settings on the CPA standard (owner 14 Dec 2026)', () => {
  it('header: the eyebrow, the entry title "Plant setup" and the entry tabs top right; three cards, no "?" and no tab row', async () => {
    show('SuperAdmin');
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Configuration')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Plant setup' })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Plant settings' })).toBeInTheDocument();
    for (const title of ['Date and number display', 'Reporting week', 'Plant']) await card(title);
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Date and number display', 'Reporting week', 'Plant']);
    expect(screen.queryByRole('button', { name: /About this card/ })).toBeNull();
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
  });

  it('cards are label/value rows with "Edit" at the head’s end; the preview has no zone suffix', async () => {
    show('SuperAdmin');
    const display = await card('Date and number display');
    expect(valueOf(display, 'Calendar')).toHaveTextContent('Gregorian');
    expect(valueOf(display, 'Digits')).toHaveTextContent('Latin');
    expect(valueOf(display, 'Preview').textContent).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    expect(valueOf(display, 'Preview').textContent).not.toMatch(/Asia\/Tehran|\+03:30/);
    const week = await card('Reporting week');
    await waitFor(() => expect(valueOf(week, 'First day of the week')).toHaveTextContent('Saturday'));
    expect(valueOf(week, 'Weekend days')).toHaveTextContent('Thursday, Friday');
    for (const [scope, name] of [[display, 'Edit date and number display'], [week, 'Edit reporting week']] as const) {
      const edit = within(scope).getByRole('button', { name });
      expect(edit).toBeEnabled();
      expect(edit).toHaveClass('h-7');
    }
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('display: Edit opens the dialog; Save stays closed until a change; a month-close refusal reads in words', async () => {
    const message = 'The month calendar cannot change while a month close is open (1405-08). Lock those months first.';
    show('SuperAdmin', 'user-1', { displaySettings: { status: 409, body: errorBody('MONTH_CLOSE_OPEN', message, { months: ['1405-08'] }) } });
    fireEvent.click(within(await card('Date and number display')).getByRole('button', { name: 'Edit date and number display' }));
    const dialog = await screen.findByTestId('display-settings-dialog');
    const save = within(dialog).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    expect(within(dialog).getByText('No change to save.')).toBeInTheDocument();
    await pick(dialog, /^Calendar/, /^Persian, Jalali/);
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('The month calendar cannot change while a month close is open');
    expect(alert).toHaveTextContent('1405-08');
    expect(patches()[0]?.body).toEqual({ calendarSystem: 'persian', digits: 'latin' });
  });

  it('week: one dialog; Save sends only what changed, by the same two calls (weekStart, then weekendDays)', async () => {
    show('SuperAdmin', 'user-1', { plant: { ...PLANT, weekendDays: [6, 7] }, displaySettings: { status: 200, body: { ...PLANT, weekStart: 'monday', weekendDays: [6, 7] } } });
    const week = await card('Reporting week');
    fireEvent.click(await within(week).findByRole('button', { name: 'Edit reporting week' }));
    const dialog = await screen.findByTestId('reporting-week-dialog');
    await pick(dialog, /First day of the week/, /^Monday$/);
    const weekend = within(dialog).getByRole('group', { name: /Weekend days/ });
    for (const day of ['Thursday', 'Friday', 'Saturday', 'Sunday']) fireEvent.click(within(weekend).getByRole('checkbox', { name: day }));
    fireEvent.click(within(dialog).getByTestId('save-reporting-week'));
    await waitFor(() => expect(patches()).toHaveLength(2));
    expect(patches().map((call) => call.url.pathname)).toEqual(['/api/v2/tenants/tenant-a/display-settings', '/api/v2/tenants/tenant-a/display-settings']);
    expect(patches().map((call) => call.body)).toEqual([{ weekStart: 'monday' }, { weekendDays: [4, 5] }]);
    await waitFor(() => expect(screen.queryByTestId('reporting-week-dialog')).toBeNull());
  });

  it('week: seven weekend days are refused and Save stays closed; Cancel sends nothing', async () => {
    show('SuperAdmin');
    fireEvent.click(await within(await card('Reporting week')).findByRole('button', { name: 'Edit reporting week' }));
    const dialog = await screen.findByTestId('reporting-week-dialog');
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Saturday', 'Sunday']) fireEvent.click(within(dialog).getByRole('checkbox', { name: day }));
    expect(within(dialog).getByText('Leave at least one working day', { selector: '[role="alert"]' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('save-reporting-week')).toBeDisabled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByTestId('reporting-week-dialog')).toBeNull());
    expect(patches()).toHaveLength(0);
  });

  it('a production accountant reads the values; each Edit is closed with the reason on hover', async () => {
    show('production_accountant', 'sara');
    const display = await card('Date and number display');
    const edit = within(display).getByRole('button', { name: 'Edit date and number display' });
    expect(edit).toBeDisabled();
    expect(edit).toHaveAccessibleDescription(READ_ONLY_REASON);
    const week = await card('Reporting week');
    await waitFor(() => expect(valueOf(week, 'First day of the week')).toHaveTextContent('Saturday'));
    expect(within(week).getByRole('button', { name: 'Edit reporting week' })).toBeDisabled();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('plant: organization, code and zone; "Edit" opens the plant’s edit page for who may edit it', async () => {
    show('SuperAdmin', 'user-1', { plant: { ...PLANT, canEdit: true } });
    const plant = await card('Plant');
    await waitFor(() => expect(valueOf(plant, 'Organization')).toHaveTextContent('Marun'));
    expect(valueOf(plant, 'Code')).toHaveTextContent('HDPE-TRAIN');
    expect(valueOf(plant, 'Time zone')).toHaveTextContent(/^Asia\/Tehran$/);
    await waitFor(() => expect(within(plant).getByRole('link', { name: 'Edit plant' })).toHaveAttribute('href', '/setup/plants/tenant-a/edit?from=settings'));
    expect(within(plant).queryByTestId('plant-notice')).toBeNull();
  });

  it('plant: a manager approver gets the closed Edit; a missing code reads "Not set"', async () => {
    show('manager_approver', 'reza', { plant: { ...PLANT, code: null } });
    const plant = await card('Plant');
    await waitFor(() => expect(valueOf(plant, 'Code')).toHaveTextContent('Not set'));
    expect(within(plant).getByRole('button', { name: 'Edit plant' })).toBeDisabled();
    expect(within(plant).queryByRole('link')).toBeNull();
  });

  it('while the plant clock loads the zone reads "Loading…"; a plant with no zone shows UTC and its "!" (1.9 fix 10, 62.6)', async () => {
    zone.value = { timezone: 'UTC', source: 'loading', loading: true };
    const { unmount } = show('SuperAdmin');
    expect(within(await card('Plant')).getByTestId('plant-timezone')).toHaveTextContent(/^Loading…$/);
    unmount();
    zone.value = { timezone: 'UTC', source: 'utc-fallback', loading: false };
    show('SuperAdmin');
    const plant = await card('Plant');
    expect(within(plant).getByTestId('plant-timezone')).toHaveTextContent(/^UTC$/);
    expect(within(plant).getByTestId('plant-notice')).toHaveAccessibleName('No plant time zone is set; times show in UTC.');
  });
});
