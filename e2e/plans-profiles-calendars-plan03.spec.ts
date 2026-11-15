import { test, expect, type Browser, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { expectHidden, expectRefused } from './personas/support/hidden-controls';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call } from './test-utils/downtime-world';
import { chooseCalendarOf, fillPlantDateTime, plantLocal, plantZoneOf, seedPlanningWorld, type PlanningWorld } from './test-utils/planning-world';
import { secondApproverPage } from './test-utils/second-approver';

/**
 * Plan 3.4 exit tests — PLAN03 preview and CAL preview on the v2 Plans, profiles & calendars screen
 * (flag `v2.plansProfilesCalendars` switched on for the demo tenant through the API; it stays on so the
 * owner can use the screens). Data: new "E2E PLAN / CAL …" units and an "E2E PLAN …" product seeded
 * through the API (planning-world.ts); the plan day is five days ahead. The manager drafts in the UI; its
 * own approve controls are disabled (D06 separation of duties) and the second approver approves. Its own calendar
 * drafts are published by the second approver too, a calendar writer (page 52, owner D24: never the drafter).
 */
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };
const FLAG = 'v2.plansProfilesCalendars';
const DST_DAY = '2026-10-24'; // Europe/Berlin falls back on 25 Oct 2026 03:00: the night shift of the 24th lasts 9 h

let manager = '';
let world: PlanningWorld;
let timezone = 'UTC';

test.describe.configure({ mode: 'serial' });

async function openTab(page: Page, tab: 'plans' | 'profiles' | 'calendars'): Promise<void> {
  await page.goto(`/planning?tab=${tab}`);
  // first visit compiles the lazy page chunk on the dev server
  await expect(page.getByTestId('planning-page')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId(`${tab}-tab`)).toBeVisible({ timeout: 60_000 });
}

const local = (utc: string) => plantLocal(utc, timezone);
const periods = (page: Page) => page.getByTestId('period-preview').getByTestId('preview-period');

async function previewTargets(page: Page): Promise<string[]> {
  await page.getByTestId('plan-preview').click();
  await expect(periods(page)).toHaveCount(3);
  return periods(page).evaluateAll((rows) => rows.map((row) => row.getAttribute('data-target') ?? ''));
}

async function openPlan(page: Page): Promise<void> {
  await openTab(page, 'plans');
  await page.selectOption('#planUnitFilter', { label: world.planUnitName });
  await page.getByTestId('plan-row').filter({ hasText: `E2E PLAN ${world.suffix}` }).click();
  await expect(page.getByTestId('plan-detail')).toBeVisible();
}

/** The second approver on the profile of the plan unit. */
async function approverOnProfile(browser: Browser): Promise<Page> {
  const page = await secondApproverPage(browser);
  await openTab(page, 'profiles');
  await page.selectOption('#profileUnitFilter', { label: world.planUnitName });
  await page.locator(`[data-testid="profile-row"][data-profile-id="${world.profileId}"]`).click();
  return page;
}

/**
 * Page 52 (owner D24, Ask 52.3): the drafter's "Publish…" is disabled with its reason; the second approver, a calendar
 * writer, opens the stored draft at the drafter's address and publishes it through the confirmation.
 */
async function publishAsSecondWriter(drafter: Page, browser: Browser): Promise<void> {
  await expect(drafter.getByTestId('calendar-publish')).toBeDisabled();
  await expect(drafter.getByText('You drafted this version: another calendar writer publishes it (separation of duties).')).toBeVisible();
  const publisher = await secondApproverPage(browser);
  await publisher.goto(drafter.url());
  await expect(publisher.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'draft', { timeout: 60_000 });
  await publisher.getByTestId('calendar-publish').click();
  await publisher.getByRole('alertdialog').getByRole('button', { name: 'Publish version', exact: true }).click();
  await expect(publisher.getByTestId('save-result-dialog')).toContainText('Published:', { timeout: 15_000 }); // result dialog (DECISIONS 2026-10-22)
  await publisher.keyboard.press('Escape');
  await expect(publisher.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'published', { timeout: 15_000 });
  await publisher.context().close();
  await drafter.reload(); // the drafter's address of the draft opens the published version, read-only
}

async function editWindow(page: Page, from: string, to: string): Promise<void> {
  await page.getByTestId('plan-edit').click();
  await fillPlantDateTime(page, 'Window start', local(from));
  await fillPlantDateTime(page, 'Window end', local(to)); // page 35: "(exclusive)" is the field's hint now
  await page.getByTestId('plan-save').click();
  await expect(page.getByTestId('plan-form')).toBeHidden();
  await expect(page.getByTestId('plan-detail')).toBeVisible();
}

test.describe('Plans, profiles & calendars — PLAN03 / CAL preview (plan 3.4)', () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    const session = await authenticate(MANAGER.email, MANAGER.password);
    manager = session.accessToken;
    const flag = await call(manager, 'PUT', `/v2/feature-flags/${FLAG}`, { enabled: true });
    expect(flag.status).toBe(200);
    world = await seedPlanningWorld(manager, (session.user as { tenantId: string }).tenantId);
    timezone = await plantZoneOf(manager); // page 33: the scope header that showed the plant clock is gone
  });

  test.afterAll(async () => {
    // decision for the owner's demo: the screens stay switched on for Demo Plant
    await call(manager, 'PUT', `/v2/feature-flags/${FLAG}`, { enabled: true });
  });

  test('CAL: a fall-back day previews 25 h with a DST warning row; publish (by a second writer) makes the version immutable', async ({ page, browser }) => {
    await page.setViewportSize({ width: 1024, height: 768 }); // tablet (UX07)
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    await openTab(page, 'calendars');
    await expect(page.locator('nav a[href="/planning"]')).toBeVisible();
    // page 52: the calendar note moved into the Calendar versions card's help
    await expect(page.getByRole('button', { name: 'About this card: Calendar versions', exact: true })).toBeVisible();
    await chooseCalendarOf(page, world.calUnitName); // page 52: the band's unit search field (was the #calendarScope select)
    await page.getByTestId('calendar-new').click();
    await page.fill('#calTimezone', 'Europe/Berlin');
    await page.fill('#calFrom', '2026-10-01');
    // page 52 ruling 20: one "Preview" button (`calendar-preview-run`, inside the kept `calendar-preview-submit`), enabled once unit and days are set
    await page.selectOption('#previewUnit', { label: world.calUnitName });
    await page.fill('#previewFrom', DST_DAY);
    await page.fill('#previewTo', DST_DAY);
    await page.getByTestId('calendar-preview-run').click();
    await expect(page.getByTestId('preview-scheduled')).toHaveAttribute('data-seconds', '90000');
    await expect(page.getByTestId('preview-scheduled')).toContainText('25 h');
    await expect(page.getByTestId('dst-warning')).toHaveAttribute('data-code', 'dst_repeat');
    const dstRow = page.locator('[data-testid="preview-instance"][data-dst="true"]');
    await expect(dstRow).toHaveCount(1);
    await expect(dstRow).toHaveAttribute('data-duration', '32400');
    await expect(page.locator('tr', { has: dstRow })).toContainText('+02:00 → +01:00');

    await page.getByTestId('calendar-save').click();
    await expect(page.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'draft');
    await publishAsSecondWriter(page, browser);
    await expect(page.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'published', { timeout: 15_000 });
    await expect(page.getByTestId('calendar-immutable')).toBeVisible();
    await expect(page.locator('#calTimezone')).toHaveCount(0); // page 52 ruling 16: a published version is read-only cards, no inputs
    await expect(page.getByTestId('calendar-save')).toHaveCount(0);
    await expect(page.getByTestId('calendar-new-from')).toBeVisible();
  });

  test('rates: the author cannot approve; an overlapping sustained version is refused with the conflicting version; supersede closes it', async ({ page, browser }) => {
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    await openTab(page, 'profiles');
    // page 53: the rates-and-valuation note moved into the Profiles card's help
    await expect(page.getByRole('button', { name: 'About this card: Profiles', exact: true })).toBeVisible();
    await page.selectOption('#profileUnitFilter', { label: world.planUnitName });
    await page.locator(`[data-testid="profile-row"][data-profile-id="${world.profileId}"]`).click();
    await expect(page.getByTestId('rate-row')).toHaveCount(2);
    await page.getByTestId('rate-add').click();
    await page.selectOption('#rateKind', 'sustained');
    await page.fill('#rate', '70');
    const from = new Date(Date.parse(`${world.planDay}T00:00:00Z`) + 30 * 86_400_000).toISOString();
    await fillPlantDateTime(page, 'Effective from', local(from));
    await page.getByTestId('rate-save').click();
    const authored = page.locator('[data-testid="rate-row"][data-kind="sustained"][data-version="2"]');
    await expect(authored).toHaveAttribute('data-state', 'draft');
    await expect(authored.getByTestId('approve-version')).toBeDisabled();

    const approver = await approverOnProfile(browser);
    const draft = approver.locator('[data-testid="rate-row"][data-kind="sustained"][data-version="2"]');
    // page 53 ruling 10: "Approve…" asks first; the refusal and the supersede choice are inside the confirmation, which stays open
    const confirm = approver.getByRole('alertdialog');
    await draft.getByTestId('approve-version').click();
    await confirm.getByRole('button', { name: 'Approve rate version', exact: true }).click();
    const refusal = confirm.getByTestId('refusal');
    await expect(refusal).toHaveAttribute('data-code', 'VERSION_OVERLAP');
    await expect(refusal.getByTestId('refusal-conflict')).toContainText('Version 1');
    await confirm.getByTestId('supersede').click();
    await confirm.getByRole('button', { name: 'Approve rate version', exact: true }).click();
    await expect(draft).toHaveAttribute('data-state', 'approved');
    const first = approver.locator('[data-testid="rate-row"][data-kind="sustained"][data-version="1"]');
    await expect(first).toHaveAttribute('data-state', 'approved');
    await expect(approver.locator('tr', { has: first })).not.toContainText('open-ended');
    await approver.context().close();
  });

  test('roles: an engineer is not offered Retire on an approved rate; the server refuses it (403 FORBIDDEN_ROLE)', async ({ page }) => {
    await loginViaUI(page, 'engineer@acme.com', 'demo123');
    await openTab(page, 'profiles');
    await page.selectOption('#profileUnitFilter', { label: world.planUnitName });
    await page.locator(`[data-testid="profile-row"][data-profile-id="${world.profileId}"]`).click();
    const row = page.locator('[data-testid="rate-row"][data-kind="planning"][data-version="1"]');
    await expect(row).toHaveAttribute('data-state', 'approved');
    // page 53: "Retire…" sits in the row's Actions cell, outside the marker of a reader's row; look in the whole table row
    await expectHidden(page.locator('tr', { has: row }).getByRole('button', { name: 'Retire…' }));
    const engineer = (await authenticate('engineer@acme.com', 'demo123')).accessToken;
    const rates = await call<{ items: Array<{ id: string; rateKind: string; version: number }> }>(engineer, 'GET', `/v2/profiles/${world.profileId}/rates`);
    const planning = rates.body.items.find((rate) => rate.rateKind === 'planning' && rate.version === 1);
    expectRefused(await call(engineer, 'POST', `/v2/rates/${planning?.id}/retire`, {}, { 'Idempotency-Key': randomUUID() }), 'FORBIDDEN_ROLE');
    await expect(row).toHaveAttribute('data-state', 'approved');
  });

  test('PLAN03: preview 300/300/400 with Σ = header; an excluded shift redistributes; no eligible time is a 422; approval freezes', async ({ page, browser }) => {
    test.setTimeout(180_000);
    const dayStart = `${world.planDay}T06:00:00.000Z`;
    const nextDay = new Date(Date.parse(dayStart) + 86_400_000).toISOString();
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    await openTab(page, 'plans');
    await page.selectOption('#planUnitFilter', { label: world.planUnitName });
    await page.getByTestId('plan-new').click();
    await page.fill('#planName', `E2E PLAN ${world.suffix}`);
    await page.selectOption('#planUnit', { label: world.planUnitName });
    await fillPlantDateTime(page, 'Window start', local(dayStart));
    await fillPlantDateTime(page, 'Window end', local(nextDay));
    await page.fill('#headerTarget', '1000');
    await page.selectOption('#slice-0-product', { label: `${world.productName} (E2E-PP-${world.suffix})` });
    await page.getByTestId('plan-save').click();
    await expect(page.getByTestId('plan-detail')).toBeVisible();
    expect(await previewTargets(page)).toEqual(['300', '300', '400']);
    await expect(page.getByTestId('sum-badge')).toHaveAttribute('data-match', 'true');
    await test.info().attach('plan-preview.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });

    // exclude shift B through a new calendar version (published versions are immutable)
    await openTab(page, 'calendars');
    await chooseCalendarOf(page, world.planUnitName);
    await page.locator('[data-testid="calendar-version-row"][data-version="1"]').click();
    await page.getByTestId('calendar-new-from').click();
    await page.fill('#calFrom', world.planDay);
    await page.getByRole('button', { name: 'Add exclusion' }).click();
    await fillPlantDateTime(page, 'Start of exclusion 1', `${world.planDay}T12:00`);
    await fillPlantDateTime(page, 'End of exclusion 1', `${world.planDay}T18:00`);
    await page.getByLabel('Reason of exclusion 1').fill('E2E no demand');
    await page.selectOption('#exclusion-0-kind', 'no_demand');
    await page.getByTestId('calendar-save').click();
    await expect(page.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'draft');
    await publishAsSecondWriter(page, browser);
    await expect(page.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'published', { timeout: 15_000 });

    await openPlan(page);
    expect(await previewTargets(page)).toEqual(['428.57142857', '0', '571.42857143']);
    await expect(periods(page).nth(1)).toHaveAttribute('data-excluded', 'true');
    await expect(page.getByTestId('sum-badge')).toHaveAttribute('data-match', 'true');

    // only the excluded shift in the window: the server refuses a positive target without eligible time
    await editWindow(page, `${world.planDay}T12:00:00.000Z`, `${world.planDay}T18:00:00.000Z`);
    await page.getByTestId('plan-preview').click();
    await expect(page.getByTestId('open-version-actions').getByTestId('refusal').first()).toHaveAttribute('data-code', 'NO_ELIGIBLE_TIME');

    await editWindow(page, dayStart, nextDay);
    await page.getByTestId('plan-generate').click();
    await expect(page.getByTestId('generation-status')).toHaveAttribute('data-state', 'completed', { timeout: 60_000 });
    await expect(page.getByTestId('periods-generated')).toHaveText(/^Generated /, { timeout: 15_000 }); // page 34: "Generated <plant time>"
    // the author's approve control is disabled (D06); the second approver approves
    await expect(page.getByTestId('approve-plan-submit')).toBeDisabled();
    const approver = await secondApproverPage(browser);
    await openPlan(approver);
    await approver.getByTestId('approve-plan-submit').click();
    await approver.getByRole('alertdialog').getByRole('button', { name: 'Approve version' }).click();
    await expect(approver.getByTestId('frozen-version')).toBeVisible({ timeout: 15_000 });
    await approver.context().close();
    // the plan has its own URL: a reload shows the approved version
    await page.reload();
    await expect(page.getByTestId('frozen-version')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('plan-detail').getByTestId('version-state').first()).toHaveAttribute('data-state', 'approved');
    await expect(page.getByTestId('plan-edit')).toHaveCount(0);
    await expect(page.getByTestId('plan-new-version')).toBeVisible();
    await expect(page.locator('[data-testid="history-row"][data-version="1"]')).toHaveAttribute('data-state', 'approved');
  });
});
