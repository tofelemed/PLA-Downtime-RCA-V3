import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { PROTECTED_ROUTES } from '@/app/routes';
import { CrumbReachFromRoutes } from '@/app/routes/crumb-reach-from-routes';
import { DECLARED, IN_FORCE, PLANT, PROPOSED, stubAdmin, version, VERSIONS, type AdminWorld } from '@/features/admin/page62-test-fixtures';
import { renderAt } from '@/features/users/page60-test-world';
import { actAs } from '@/test/acting-user';
import { errorBody, type V2Call } from '@/test/v2-fetch';
import { DISPLAY_INFO } from './settings-help';
import { LossAccountingRulesPage } from './loss-accounting-rules-page';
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
  vi.stubGlobal('ResizeObserver', class { observe = vi.fn(); unobserve = vi.fn(); disconnect = vi.fn(); });
  return renderAt(
    <CrumbReachFromRoutes routes={PROTECTED_ROUTES}>
      {/* the two pages of the old Plant settings tab (10 Dec 2026), in the tab's old card order */}
      <LossAccountingRulesPage />
      <SettingsPage />
    </CrumbReachFromRoutes>,
    '/setup/plant-settings',
    '/setup/plant-settings',
  );
}
const card = async (title: string) => (await screen.findByRole('heading', { name: title })).closest('section') as HTMLElement;
/** The value of a label/value row: the `dd` after the `dt` reading `term`. */
const valueOf = (scope: HTMLElement, term: string) => {
  const label = within(scope).getByText(term, { selector: 'dt' });
  return label.nextElementSibling as HTMLElement;
};
const EPOCH = '1970-01-01T00:00:00.000Z';

afterEach(() => {
  vi.unstubAllGlobals();
  zone.value = PLANT_ZONE;
  actAs('SuperAdmin');
});

describe('page 62: Loss accounting rules and Plant settings (split 10 Dec 2026)', () => {
  it('Loss accounting rules: Loss accounting, the PLA cadence (4.10b), the seven plant rules (P6); Plant settings: display, week and plant; each with one help button', async () => {
    show('SuperAdmin');
    const rules = ['Month close', 'Reconciliation deadlines', 'Coverage gate', 'Tolerance and coding gates', 'OEE rules', 'RCA triggers', 'Work reminders'];
    const order = ['Loss accounting', 'PLA cadence', ...rules, 'Date and number display', 'Reporting week', 'Plant'];
    for (const title of order) {
      expect(within(await card(title)).getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
    }
    // UI review 62.3: the card with accounting weight comes first
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(order);
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Date and number display' }));
    expect(await screen.findByRole('dialog', { name: 'About date and number display' })).toHaveTextContent(DISPLAY_INFO);
  });

  it('the reporting week card saves the weekend: Thu + Fri sends PATCH display-settings { weekendDays: [4, 5] } (Task 1.6)', async () => {
    show('SuperAdmin', 'user-1', { plant: { ...PLANT, weekendDays: [6, 7] } });
    const week = await card('Reporting week');
    const weekend = await within(week).findByRole('group', { name: /Weekend days/ });
    for (const day of ['Thursday', 'Friday', 'Saturday', 'Sunday']) fireEvent.click(within(weekend).getByRole('checkbox', { name: day }));
    fireEvent.click(within(week).getByTestId('save-weekend-days'));
    await waitFor(() => expect(calls.some((call) => call.method === 'PATCH')).toBe(true));
    const patch = calls.find((call) => call.method === 'PATCH');
    expect(patch?.url.pathname).toBe('/api/v2/tenants/tenant-a/display-settings');
    expect(patch?.body).toEqual({ weekendDays: [4, 5] });
  });

  it('a calendar change refused while a month close is open says so in words, naming the months (1.9 review fix 1)', async () => {
    const message = 'The month calendar cannot change while a month close is open (1405-08). Lock those months first.';
    show('SuperAdmin', 'user-1', { displaySettings: { status: 409, body: errorBody('MONTH_CLOSE_OPEN', message, { months: ['1405-08'] }) } });
    const display = await card('Date and number display');
    fireEvent.click(within(display).getByRole('radio', { name: /Persian \(Jalali/ }));
    fireEvent.click(await within(display).findByRole('button', { name: 'Save' }));
    const alert = await within(display).findByRole('alert');
    expect(alert).toHaveTextContent('The month calendar cannot change while a month close is open');
    expect(alert).toHaveTextContent('1405-08');
  });

  it('a disabled Save says "No change to save." until something changes', async () => {
    show('SuperAdmin');
    const display = await card('Date and number display');
    const save = await within(display).findByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    expect(within(display).getByText('No change to save.')).toBeInTheDocument();
    fireEvent.click(within(display).getByRole('radio', { name: /Persian \(Jalali/ }));
    await waitFor(() => expect(save).toBeEnabled());
    expect(within(display).queryByText('No change to save.')).toBeNull();
  });

  it('a production accountant reads display and week as text with a "Read only" badge; the reason only in the help', async () => {
    show('production_accountant', 'sara');
    const display = await card('Date and number display');
    expect(within(display).getByText('Read only')).toBeInTheDocument();
    expect(await within(display).findByTestId('calendar-settings-read-only')).toHaveTextContent('Gregorian');
    // UI review 62.4: Preview and First day of the week are rows of the card's label/value list
    expect(valueOf(display, 'Preview')).toHaveTextContent(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    const week = await card('Reporting week');
    expect(within(week).getByText('Read only')).toBeInTheDocument();
    await waitFor(() => expect(valueOf(week, 'First day of the week')).toHaveTextContent('Saturday'));
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText(READ_ONLY_REASON)).toBeNull();
    fireEvent.click(within(display).getByRole('button', { name: 'About this card: Date and number display' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent(READ_ONLY_REASON);
  });

  it('loss accounting: the facts of the version in force and since when; its help has the tolerance and the cross-check', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    const facts = await within(loss).findByTestId('loss-in-force');
    for (const text of ['Declared by the OT production loss event', 'OT planned figure']) expect(facts).toHaveTextContent(text);
    // UI review 62.4: the version is a row of the same list
    expect(valueOf(facts, 'Version')).toHaveTextContent('2 · in force since 27 Oct 00:00');
    await waitFor(() => expect(facts).toHaveTextContent('HDPE grade A'));
    // P4 4.2b: no accounting period or unit; each unit's PLA cadence decides
    for (const text of ['Accounting period', 'Accounting unit', 'HDPE Extruder 1']) expect(facts).not.toHaveTextContent(text);
    // UI review 62.8 (owner D28): every setting the approver signs off is a row, the tolerance and the cross-check included
    expect(valueOf(facts, 'Identity tolerance (t)')).toHaveTextContent('0.50');
    expect(valueOf(facts, 'Stops cross-check')).toHaveTextContent('On');
    fireEvent.click(within(loss).getByRole('button', { name: 'About this card: Loss accounting' }));
    const help = await screen.findByRole('dialog', { name: 'About loss accounting' });
    expect(help).toHaveTextContent('Stops cross-check');
    // each fact once: the values in force are the rows, the help explains the terms
    expect(help).not.toHaveTextContent('t in force');
  });

  it('the seeded default reads "in force from the start", never 1970, in the card and in Versions (UI review 62.2)', async () => {
    const replaced = version({ id: 'v1', version: 1, inForce: false, effectiveFrom: EPOCH, basedOnId: null });
    show('SuperAdmin', 'user-1', { inForce: { ...IN_FORCE, policyId: 'v1', version: 1, effectiveFrom: EPOCH, policy: DECLARED }, versions: [version({}), replaced] });
    const loss = await card('Loss accounting');
    const facts = await within(loss).findByTestId('loss-in-force');
    expect(valueOf(facts, 'Version')).toHaveTextContent('1 · in force from the start');
    fireEvent.click(within(loss).getByTestId('loss-versions-toggle'));
    const rows = within(await within(loss).findByTestId('loss-versions')).getAllByTestId('loss-version');
    expect(rows[1]).toHaveTextContent('Built-in default (from the start)');
    expect(loss).not.toHaveTextContent('1970');
  });

  it('while the plant clock loads the zone is not shown as the plant’s: no "UTC (from the plant record)" (1.9 review fix 10)', async () => {
    zone.value = { timezone: 'UTC', source: 'loading', loading: true };
    show('SuperAdmin');
    const plant = await card('Plant');
    const shown = within(plant).getByTestId('plant-timezone');
    expect(shown).toHaveTextContent('Loading…');
    expect(shown).not.toHaveTextContent('UTC');
  });

  it('a plant with no time zone says so in two words, "time zone" (UI review 62.6)', async () => {
    zone.value = { timezone: 'UTC', source: 'utc-fallback', loading: false };
    show('SuperAdmin');
    expect(await screen.findByTestId('plant-timezone')).toHaveTextContent('UTC (no plant time zone is set; times show in UTC)');
  });

  it('a proposed version shows open with "Proposed" in info with its glyph, as the inbox; reza decides on its approval page (UI review 62.8, owner D28, fix round 6)', async () => {
    show('manager_approver', 'reza');
    const proposed = await within(await card('Loss accounting')).findByTestId('loss-proposed');
    const badge = within(proposed).getByText('Proposed').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'info');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(proposed).not.toHaveTextContent('Waiting for approval');
    const decide = within(proposed).getByRole('link', { name: /Review and decide/ });
    expect(decide).toHaveAttribute('href', `/approvals/loss-accounting/${PROPOSED.id}`);
    expect(decide.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(within(proposed).queryByRole('button', { name: /Approve/ })).toBeNull();
    expect(within(proposed).queryByRole('button', { name: /Reject/ })).toBeNull();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('the drafter is sent to the same approval page, where separation of duties applies', async () => {
    show('production_accountant', 'mina');
    const proposed = await within(await card('Loss accounting')).findByTestId('loss-proposed');
    expect(within(proposed).getByRole('link', { name: /Review and decide/ })).toBeInTheDocument();
    expect(within(proposed).queryByRole('button', { name: /Approve/ })).toBeNull();
  });

  it('Versions: In force success with its glyph, an older version neutral "Approved" with its start, who drafted and when', async () => {
    show('SuperAdmin');
    const loss = await card('Loss accounting');
    fireEvent.click(await within(loss).findByTestId('loss-versions-toggle'));
    const list = await within(loss).findByTestId('loss-versions');
    const rows = within(list).getAllByTestId('loss-version');
    expect(rows).toHaveLength(VERSIONS.length);
    const inForce = within(rows[1]).getByText('In force').closest('[data-tone]') as HTMLElement;
    expect(inForce).toHaveAttribute('data-tone', 'success');
    expect(inForce.querySelector('svg')).not.toBeNull();
    expect(within(rows[2]).getByText('Approved').closest('[data-tone]')).toHaveAttribute('data-tone', 'neutral');
    expect(rows[2]).toHaveTextContent('From 18 Oct 00:00');
    await waitFor(() => expect(rows[0]).toHaveTextContent('Drafted by Mina · 13 Nov 10:42'));
  });

  it('the plant: organization and code, "Not set" for a missing code, the link to Organizations & plants for administrators', async () => {
    show('SuperAdmin');
    const plant = await card('Plant');
    await waitFor(() => expect(plant).toHaveTextContent('Marun'));
    expect(plant).toHaveTextContent('HDPE-TRAIN');
    const link = within(plant).getByRole('link', { name: /Organizations & plants/ });
    expect(link).toHaveAttribute('href', '/setup/plants');
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
    expect(await card('Loss accounting')).toHaveAttribute('id', 'loss-accounting');
  });

  it('a manager approver gets no link to Organizations & plants; a missing code reads "Not set"', async () => {
    show('manager_approver', 'reza', { plant: { id: 'tenant-a', name: 'HDPE-TRAIN', code: null, organizationName: 'Marun', calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday' } });
    const plant = await card('Plant');
    await waitFor(() => expect(plant).toHaveTextContent('Not set'));
    expect(within(plant).queryByRole('link', { name: /Organizations & plants/ })).toBeNull();
  });
});
