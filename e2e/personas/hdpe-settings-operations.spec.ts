import { test, expect, type Locator, type Page } from '@playwright/test';
import type { NotificationView } from '../../src/api/v2/types/notifications';
import { apiLogin, call, PLANTS, signIn } from './support/admin-helpers';

const MANAGER = 'jonas.weber@demo.acme.com';
const PLANT_PATH = `/v2/tenants/${PLANTS.demo.id}`;
/** The demo showcase seeds a rolling window (30 days back from the seed day): read fifteen whole days inside it. */
const DAY_MS = 86_400_000;
const TODAY = Math.floor(Date.now() / DAY_MS) * DAY_MS;
const WINDOW = { from: new Date(TODAY - 20 * DAY_MS).toISOString(), to: new Date(TODAY - 5 * DAY_MS).toISOString() };
interface DisplaySettings {
  calendarSystem: 'gregorian' | 'persian';
  digits: 'latin' | 'persian';
  weekStart: 'saturday' | 'monday';
  timezone: string;
}
interface Unit { id: string; code: string; }
interface WeeklyReport { data: { groups: Array<{ key: string }> }; }
interface ValueReport { data: { total: { currencies: Array<{ currency: string; amount: string | null }> } }; }

test.setTimeout(90_000);

/** Plant settings' edit dialogs (owner 14 Dec 2026): the options of their selects and the words of the card rows. */
const CALENDAR_OPTION = { gregorian: /^Gregorian/, persian: /^Persian, Jalali/ } as const;
const CALENDAR_NAME = { gregorian: 'Gregorian', persian: 'Persian (Jalali / Shamsi)' } as const;
const DIGIT_OPTION = { latin: /^Latin digits/, persian: /^Persian digits/ } as const;
const WEEK_NAME = { saturday: 'Saturday', monday: 'Monday' } as const;

async function pickOption(page: Page, dialog: Locator, field: RegExp, option: RegExp | string): Promise<void> {
  await dialog.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option, exact: typeof option === 'string' }).click();
}

/** Save the dialog when something changed (one PATCH per changed setting), else cancel it; it closes either way. */
async function saveDialog(page: Page, dialog: Locator): Promise<void> {
  const button = dialog.getByRole('button', { name: 'Save', exact: true });
  if (!(await button.isEnabled())) {
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    return;
  }
  const response = page.waitForResponse((r) => r.url().endsWith(`${PLANT_PATH}/display-settings`) && r.request().method() === 'PATCH');
  await button.click();
  expect((await response).status()).toBe(200);
  await expect(dialog).toBeHidden();
}

async function assertWeeklyBuckets(token: string, unitId: string, day: number): Promise<void> {
  const query = new URLSearchParams({ ...WINDOW, unitIds: unitId, groupBy: 'week', approvedOnly: 'false' });
  const report = await call<WeeklyReport>(token, 'GET', `/v2/reports/oee?${query}`);
  expect(report.status).toBe(200);
  expect(report.body.data.groups.length).toBeGreaterThan(0);
  for (const group of report.body.data.groups) {
    // The public contract uses ISO week numbers on Monday and Saturday dates for Iranian weeks.
    if (day === 1) expect(group.key).toMatch(/^\d{4}-W\d{2}$/);
    else expect(new Date(`${group.key}T12:00:00Z`).getUTCDay()).toBe(6);
  }
}

/** Month names of the short plant form (src/lib/dates/short-date.ts): Gregorian three letters, Persian in full. */
const SHORT_MONTHS = {
  gregorian: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  persian: ['Farvardin', 'Ordibehesht', 'Khordad', 'Tir', 'Mordad', 'Shahrivar', 'Mehr', 'Aban', 'Azar', 'Dey', 'Bahman', 'Esfand'],
} as const;

/**
 * Loss accounting rules (`/setup/loss-accounting`): a plant rule's approver line is a short plant form in text
 * ("Approved by … · 30 Nov 10:42" / "· ۹ Azar ۱۰:۴۲"), the year only outside the plant year; the month name says the
 * calendar, the digits the digits. (It replaced the Source priority page's version line, removed 12 Dec 2026.)
 */
async function assertPlantDate(page: Page, settings: DisplaySettings): Promise<void> {
  await page.goto('/setup/loss-accounting');
  // owner 14 Dec 2026: the approver line is in the hover of the card head's version badge ("v2 · Signed off")
  const badges = page.getByTestId('policy-version');
  await expect(badges.first()).toBeVisible({ timeout: 30_000 });
  const line = page.getByTestId('policy-version-details').getByText(/^Approved by .+ · /).first();
  for (let i = 0; i < (await badges.count()); i += 1) {
    await badges.nth(i).hover();
    if (await line.isVisible({ timeout: 2_000 }).catch(() => false)) break;
  }
  await expect(line).toBeVisible({ timeout: 10_000 });
  const month = (calendar: DisplaySettings['calendarSystem']) => new RegExp(`\\b(?:${SHORT_MONTHS[calendar].join('|')})\\b`);
  await expect(line).toContainText(month(settings.calendarSystem));
  await expect(line).not.toContainText(month(settings.calendarSystem === 'persian' ? 'gregorian' : 'persian'));
  if (settings.digits === 'persian') await expect(line).toContainText(/[۰-۹]/);
  else await expect(line).not.toContainText(/[۰-۹]/);
}

test('plant calendar, digits and reporting week propagate to dates and server weekly buckets', async ({ page }) => {
  const manager = await apiLogin(MANAGER);
  const original = await call<DisplaySettings>(manager.token, 'GET', PLANT_PATH);
  expect(original.status).toBe(200);
  const units = await call<{ items: Unit[] }>(manager.token, 'GET', '/v2/units?limit=200');
  expect(units.status).toBe(200);
  const unit = units.body.items.find((row) => row.code === 'unit100');
  expect(unit).toBeDefined();
  await signIn(page, MANAGER);
  try {
    for (const preference of [
      { calendarSystem: 'persian', digits: 'persian', weekStart: 'monday', weekday: 1 },
      { calendarSystem: 'gregorian', digits: 'latin', weekStart: 'saturday', weekday: 6 },
    ] as const) {
      await page.goto('/setup/plant-settings');
      await page.getByRole('button', { name: 'Edit date and number display' }).click();
      const display = page.getByTestId('display-settings-dialog');
      await pickOption(page, display, /^Calendar/, CALENDAR_OPTION[preference.calendarSystem]);
      await pickOption(page, display, /^Digits/, DIGIT_OPTION[preference.digits]);
      await saveDialog(page, display);
      await page.getByRole('button', { name: 'Edit reporting week' }).click();
      const week = page.getByTestId('reporting-week-dialog');
      await pickOption(page, week, /First day of the week/, WEEK_NAME[preference.weekStart]);
      await saveDialog(page, week);
      const saved = await call<DisplaySettings>(manager.token, 'GET', PLANT_PATH);
      expect(saved.status).toBe(200);
      expect(saved.body).toMatchObject({ calendarSystem: preference.calendarSystem, digits: preference.digits, weekStart: preference.weekStart });
      await assertPlantDate(page, saved.body);
      await assertWeeklyBuckets(manager.token, unit!.id, preference.weekday);
      await page.goto('/setup/plant-settings');
      await expect(page.getByTestId('display-settings-values')).toContainText(CALENDAR_NAME[preference.calendarSystem]);
      await expect(page.getByTestId('reporting-week-values')).toContainText(WEEK_NAME[preference.weekStart]);
    }
  } finally {
    const { calendarSystem, digits, weekStart } = original.body;
    const restored = await call<DisplaySettings>(manager.token, 'PATCH', `${PLANT_PATH}/display-settings`, { calendarSystem, digits, weekStart });
    expect(restored.status, 'restore original HDPE display settings').toBe(200);
    expect(restored.body).toMatchObject({ calendarSystem, digits, weekStart });
  }
});

test('money is USD only: the loss value report shows one USD column and no currency switch (owner decision 9)', async ({ page }) => {
  await signIn(page, MANAGER);
  const response = page.waitForResponse((r) => r.url().includes('/v2/reports/loss-value?') && r.status() === 200);
  await page.goto(`/reports?${new URLSearchParams({ ...WINDOW, window: 'HDPE settings audit', approved: '0', view: 'value' })}`);
  const report = await (await response).json() as ValueReport;
  expect(report.data.total.currencies.map((row) => row.currency)).toEqual(['USD']);
  const card = page.getByTestId('report-loss-value');
  await expect(card.getByRole('columnheader', { name: /^Value \(USD\)/ })).toBeVisible();
  await expect(card.getByRole('columnheader', { name: /IRR/ })).toHaveCount(0);
  await expect(page.getByTestId('display-currency-toggle')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Display currency' })).toHaveCount(0);
});

test('in-app notifications support opening one unread item and marking all read', async ({ page }, info) => {
  let candidate: { email: string; token: string } | undefined;
  for (const email of [MANAGER, 'fatima.haddad@demo.acme.com', 'sara.nouri@demo.acme.com']) {
    const session = await apiLogin(email);
    const list = await call<{ items: NotificationView[] }>(session.token, 'GET', '/v2/notifications?limit=20');
    expect(list.status).toBe(200);
    if (list.body.items.filter((item) => !item.read).length >= 2) {
      candidate = { email, token: session.token };
      break;
    }
  }
  test.skip(!candidate, 'No persona has two unread notifications among the newest 20 seeded items.');
  info.annotations.push({ type: 'persona', description: candidate!.email });
  await signIn(page, candidate!.email);
  await page.getByTestId('notification-bell').click();
  const first = page.locator('[data-testid="notification"][data-read="false"]').first();
  await expect(first).toBeVisible();
  const one = page.waitForResponse((r) => /\/notifications\/[^/]+\/read$/.test(r.url()) && r.request().method() === 'POST');
  await first.locator('a, button').first().click();
  const marked = await one;
  expect(marked.ok()).toBe(true);
  const id = new URL(marked.url()).pathname.split('/').at(-2);
  const list = await call<{ items: NotificationView[] }>(candidate!.token, 'GET', '/v2/notifications?limit=20');
  expect(list.body.items.find((item) => item.id === id)?.read).toBe(true);
  // Opening an item closes the list and navigates, which can close a list reopened too early: reopen and press
  // Mark all read until the press lands.
  const readAll = page.getByTestId('notification-read-all');
  const all = page.waitForResponse((r) => r.url().endsWith('/notifications/read-all') && r.request().method() === 'POST');
  await expect(async () => {
    if (!(await readAll.isVisible())) await page.getByTestId('notification-bell').click();
    await readAll.click({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  expect((await all).ok()).toBe(true);
  await expect(page.getByTestId('notification-unread')).toHaveCount(0);
  const count = await call<{ unread: number }>(candidate!.token, 'GET', '/v2/notifications/unread-count');
  expect(count.status).toBe(200);
  expect(count.body.unread).toBe(0);
});
