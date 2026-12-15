import { test, expect, type Page } from '@playwright/test';
import { loginViaUI } from '../test-utils/auth-helpers';
import { api, itemsOf } from './support/manager-api';
import { chooseCalendarOf, createProfileDraft, fillPlantDateTime, saveCalendarDraft } from '../test-utils/planning-world';
import { revealStep } from '../test-utils/step-form';
import { addRateDraft, loadPlantZone, local, openCrews, openPlanOfUnit, openPlanningTab, openProfile, previewPeriods, previewTargets, rateLine, rateRow } from './support/manager-planning';
import { asUser, MANAGERS, PREFIX, sessionOf, utcDate, type Session } from './support/manager-users';
import { seedPlanningUnit, type PlanningUnit } from './support/manager-world';
import { zonedInstant } from '../test-utils/plant-time';
import { clearEarlierE2eRotations, endCrewRotationOn } from './support/e2e-rotations';

/**
 * Manager approver persona — journeys 1 and 2 on `/planning` (plan 3.4):
 * 1. plan lifecycle: Jonas (Manager) drafts a plan in the UI (a validation error first), previews and
 *    generates; Fatima (another Manager) approves it; the version is frozen (no edit in the UI, the API
 *    answers 409 VERSION_NOT_DRAFT); verified through GET /v2/production-plans (PLAN03 pattern).
 * 2. calendars and rates: Erik drafts a unit calendar, Laura publishes it (page 52, owner D24: never the
 *    drafter; immutable afterwards) and Erik adds a crew with a rotation; Erik drafts a profile and a planning
 *    rate, Laura approves both; an overlapping planning version is refused with 409 VERSION_OVERLAP and approved
 *    with "supersede", which closes version 1.
 * Data: units `P-MGR-PLAN …` / `P-MGR-CAL …`, product `P-MGR-product …`, plan `P-MGR-PLAN …` — kept.
 * J2c (rotation with days off) runs last so that a failure there never blocks J2b.
 */
const DAY = 86_400_000;

let jonas: Session;
let planUnit: PlanningUnit;
let calUnit: PlanningUnit;
let planId = '';
let planName = '';
let profileId = '';
let crewName = '';
const planDay = utcDate(5);
// P1: the operational day starts at 06:00 plant time (set once the plant zone is read)
let dayStart = '';
let nextDay = '';

test.describe.configure({ mode: 'serial', timeout: 180_000 });

async function findPlanId(token: string, unitId: string, name: string): Promise<string> {
  const list = await api<{ items: Array<{ id: string; name: string }> }>(token, 'GET', `/v2/production-plans?unitId=${unitId}&limit=50`);
  expect(list.status).toBe(200);
  return itemsOf(list.body).find((plan) => plan.name === name)?.id ?? '';
}

async function versionState(token: string, id: string): Promise<{ state: string; rowVersion: number; approvedBy: string | null }> {
  const version = await api<{ approvalState: string; rowVersion: number; approvedBy?: string | null }>(token, 'GET', `/v2/production-plans/${id}/versions/1`);
  expect(version.status).toBe(200);
  return { state: version.body.approvalState, rowVersion: version.body.rowVersion, approvedBy: version.body.approvedBy ?? null };
}

/** The plan step's fields (name, unit, window); the targets and products come after Next. */
async function fillPlanStep(page: Page, to: string): Promise<void> {
  await page.fill('#planName', planName);
  await page.selectOption('#planUnit', { label: planUnit.unitName });
  await fillPlantDateTime(page, 'Window start', local(dayStart));
  await fillPlantDateTime(page, 'Window end', local(to)); // page 35: "(exclusive)" is the field's hint now
}

/** The later steps (target, product), then Create version and "Open plan" on the result. */
async function finishPlanForm(page: Page): Promise<void> {
  await revealStep(page.locator('#headerTarget'));
  await page.fill('#headerTarget', '2160');
  await revealStep(page.locator('#slice-0-product'));
  await page.selectOption('#slice-0-product', { label: `${planUnit.productName} · ${planUnit.productCode}` });
  await revealStep(page.getByTestId('plan-form-submit'));
  await page.getByTestId('plan-form-submit').click();
  await page.getByTestId('plan-saved-open').click();
}

test.describe('Manager persona — plans, calendars and rates (/planning)', () => {
  test.beforeAll(async () => {
    test.setTimeout(240_000);
    jonas = await sessionOf(MANAGERS.jonas);
    const zone = await loadPlantZone(jonas.token);
    dayStart = new Date(zonedInstant(planDay, '06:00', zone)).toISOString();
    nextDay = new Date(Date.parse(dayStart) + DAY).toISOString();
    planUnit = await seedPlanningUnit(jonas.token, jonas.tenantId, 'PLAN');
    calUnit = await seedPlanningUnit(jonas.token, jonas.tenantId, 'CAL', { bare: true });
    planName = `${PREFIX}PLAN ${planUnit.unitCode.slice(-8)}`;
    crewName = `${PREFIX}crew ${calUnit.unitCode.slice(-8)}`;
  });

  test('J1a Jonas drafts a plan: a window ending before it starts is refused, then preview 720/720/720 and generation', async ({ page }) => {
    if (test.info().retry) planName = `${planName}-r${test.info().retry}`; // a retried draft is a plan of its own
    await loginViaUI(page, MANAGERS.jonas.email, MANAGERS.jonas.password);
    await expect(page.locator('nav a[href="/planning"]')).toBeVisible();
    await openPlanningTab(page, 'plans');
    await page.selectOption('#planUnitFilter', { label: planUnit.unitName });
    await page.getByTestId('plan-new').click();
    await fillPlanStep(page, dayStart); // to == from: Next stays closed and says why, nothing saved
    await expect(page.getByTestId('plan-form-next')).toBeDisabled();
    await expect(page.getByTestId('plan-form-next')).toHaveAccessibleDescription(/after/);
    expect(await findPlanId(jonas.token, planUnit.unitId, planName)).toBe('');

    await fillPlantDateTime(page, 'Window end', local(nextDay));
    await finishPlanForm(page);
    await expect(page.getByTestId('plan-detail')).toBeVisible();
    // 3 × 8 h at the approved planning rate of 90 t/h = 720 t per shift, Σ = header
    expect(await previewTargets(page)).toEqual(['720', '720', '720']);
    await expect(page.getByTestId('sum-badge')).toHaveAttribute('data-match', 'true');
    await expect(previewPeriods(page).first()).not.toHaveAttribute('data-excluded', 'true');
    await page.getByTestId('plan-generate').click();
    await expect(page.getByTestId('generation-status')).toHaveAttribute('data-state', 'completed', { timeout: 60_000 });
    await expect(page.getByTestId('periods-generated')).toHaveText(/^Generated /, { timeout: 15_000 }); // page 34: "Generated <plant time>"
    planId = await findPlanId(jonas.token, planUnit.unitId, planName);
    expect(planId).not.toBe('');
    expect((await versionState(jonas.token, planId)).state).not.toBe('approved');
    await page.screenshot({ path: test.info().outputPath('manager-plan-draft.png'), fullPage: true });
  });

  test('J1b Fatima approves: the version is frozen in the UI, the API refuses an edit (409 VERSION_NOT_DRAFT), state persists', async ({ page }) => {
    await loginViaUI(page, MANAGERS.fatima.email, MANAGERS.fatima.password);
    await openPlanOfUnit(page, planUnit.unitName, planName);
    await page.getByTestId('approve-plan-submit').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Approve version' }).click();
    await expect(page.getByTestId('frozen-version')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('plan-detail').getByTestId('version-state').first()).toHaveAttribute('data-state', 'approved');
    await expect(page.getByTestId('plan-edit')).toHaveCount(0);
    await expect(page.getByTestId('plan-new-version')).toBeVisible();
    await expect(page.locator('[data-testid="history-row"][data-version="1"]')).toHaveAttribute('data-state', 'approved');

    // the author's edit is refused by the server, the plan is unchanged
    const version = await versionState(jonas.token, planId);
    expect(version.state).toBe('approved');
    const edit = await api<{ code: string }>(jonas.token, 'PATCH', `/v2/production-plans/${planId}/versions/1`, { headerTarget: '2161' }, { 'If-Match': `"${version.rowVersion}"` });
    expect([edit.status, edit.body.code]).toEqual([409, 'VERSION_NOT_DRAFT']);
    const plan = await api<{ currentVersion: number | null; name: string }>(jonas.token, 'GET', `/v2/production-plans/${planId}`);
    expect([plan.status, plan.body.currentVersion, plan.body.name]).toEqual([200, 1, planName]);

    // persists after a reload
    await page.reload();
    await expect(page.getByTestId('plan-detail').getByTestId('version-state').first()).toHaveAttribute('data-state', 'approved', { timeout: 60_000 });
    await openPlanOfUnit(page, planUnit.unitName, planName);
    await expect(page.getByTestId('plan-detail').getByTestId('version-state').first()).toHaveAttribute('data-state', 'approved');
  });

  test('J2a Erik drafts a unit calendar, Laura publishes it (immutable afterwards); Erik adds a crew with a rotation', async ({ page, browser }) => {
    test.setTimeout(480_000); // rotation saves and deletes re-assign shift instances in the request (about 100 s each on the dev data)
    await loginViaUI(page, MANAGERS.erik.email, MANAGERS.erik.password);
    await openPlanningTab(page, 'calendars');
    await chooseCalendarOf(page, calUnit.unitName); // page 52: the band's unit search field (was the #calendarScope select)
    await page.getByTestId('calendar-new').click();
    // P1: the zone is the plant's (prefilled) and a unit's day starts with the site calendar's; a change enables "Save"
    await page.fill('#calDayStart', '07:00');
    await expect(page.getByTestId('calendar-editor-next')).toBeDisabled(); // no effective date: Next closed, nothing stored
    await page.fill('#calFrom', utcDate(-1));
    await page.fill('#calDayStart', '06:00'); // back to the site day start (DAY_START_DIFFERS_FROM_SITE otherwise)
    await saveCalendarDraft(page);
    // page 52 (owner D24, Ask 52.3): the drafter cannot publish its version; another calendar writer (Laura) publishes it
    await expect(page.getByTestId('calendar-publish')).toBeDisabled();
    await expect(page.getByText('You drafted this version: another calendar writer publishes it (separation of duties).')).toBeVisible();
    const laura = await asUser(browser, MANAGERS.laura);
    await laura.goto(page.url());
    await expect(laura.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'draft', { timeout: 60_000 });
    await laura.getByTestId('calendar-publish').click();
    await laura.getByRole('alertdialog').getByRole('button', { name: 'Publish version', exact: true }).click(); // page 52: "Publish…" asks first
    await expect(laura.getByTestId('save-result-dialog')).toContainText('Published:', { timeout: 180_000 }); // result dialog (DECISIONS 2026-10-22)
    await laura.keyboard.press('Escape');
    await expect(laura.getByTestId('calendar-editor')).toHaveAttribute('data-state', 'published', { timeout: 15_000 });
    await expect(laura.getByTestId('calendar-immutable')).toBeVisible();
    await expect(laura.locator('#calTimezone')).toHaveCount(0); // page 52 ruling 16: a published version is read-only cards, no inputs
    await expect(laura.getByTestId('calendar-editor-submit')).toHaveCount(0);
    await expect(laura.getByTestId('calendar-new-from')).toBeVisible();
    await laura.context().close();
    const versions = await api<{ items: Array<{ state: string }> }>(jonas.token, 'GET', `/v2/calendar-versions?unitId=${calUnit.unitId}&limit=20`);
    expect(itemsOf(versions.body).map((v) => v.state)).toEqual(['published']);

    await openCrews(page);
    // "Add crew" / "Add rotation" in the Rotations card's head open dialogs that close on success
    await page.getByTestId('crew-add').click();
    const crewDialog = page.getByRole('dialog', { name: 'Add crew' });
    await crewDialog.locator('#crewName').fill(crewName);
    await crewDialog.getByRole('button', { name: 'Add crew' }).click();
    await expect(crewDialog).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator('#crewSelect')).toHaveValue(/.+/, { timeout: 15_000 });
    // P7 7.2b: no two crews of the site on one shift — earlier runs' crews are cleared and this one starts on the next free date
    const firstDate = await clearEarlierE2eRotations(jonas.token);
    await page.getByTestId('rotation-add').click();
    const rotationDialog = page.getByRole('dialog', { name: 'Add rotation' });
    await rotationDialog.locator('#rotationCycle').fill('A,A,B,B,C,C');
    await rotationDialog.locator('#rotationAnchor').fill(firstDate);
    await rotationDialog.locator('#rotationFrom').fill(firstDate);
    await rotationDialog.getByRole('button', { name: 'Add rotation' }).click();
    await expect(rotationDialog).toHaveCount(0, { timeout: 180_000 }); // the server re-assigns future shift instances inside the request (about 95 s on the dev data)
    await expect(page.getByTestId('rotation-row')).toHaveCount(1, { timeout: 60_000 }); // the server re-assigns future shift instances
    await expect(page.getByTestId('rotation-list').locator('tbody tr').first()).toContainText('A, A, B, B, C, C'); // page 52: "Shift cycle" in words
    const crews = await api<{ items: Array<{ name: string }> }>(jonas.token, 'GET', '/v2/crews?limit=200');
    expect(crews.status).toBe(200);
    expect(itemsOf(crews.body).map((crew) => crew.name)).toContain(crewName);

  });

  test('J2b Erik drafts a profile and rate, Laura approves; an overlapping version is a 409 shown; supersede closes it', async ({ browser }) => {
    const from = `${utcDate(-10)}T00:00:00Z`;
    const erik = await asUser(browser, MANAGERS.erik);
    await openPlanningTab(erik, 'profiles');
    await erik.getByTestId('profile-new').click();
    await createProfileDraft(erik, { unitId: calUnit.unitId, productId: calUnit.productId }, local(from)); // no product: Next stays closed
    await expect(erik.getByTestId('profile-editor')).toBeHidden({ timeout: 20_000 });
    const profiles = await api<{ items: Array<{ id: string; state: string }> }>(jonas.token, 'GET', `/v2/profiles?unitId=${calUnit.unitId}&limit=20`);
    expect(itemsOf(profiles.body)).toHaveLength(1);
    profileId = itemsOf(profiles.body)[0].id;
    expect(itemsOf(profiles.body)[0].state).toBe('draft');
    await openProfile(erik, calUnit.unitName, profileId);
    await addRateDraft(erik, 'planning', '50', from);
    await expect(rateRow(erik, 'planning', 1)).toHaveAttribute('data-state', 'draft');

    const laura = await asUser(browser, MANAGERS.laura);
    await openProfile(laura, calUnit.unitName, profileId);
    // page 53 ruling 10: "Approve…" asks first; the confirmation's button approves
    await laura.getByTestId('profile-actions').getByTestId('approve-version').click();
    await laura.getByRole('alertdialog').getByRole('button', { name: 'Approve profile version', exact: true }).click();
    await expect(laura.getByTestId('profile-actions').getByTestId('approve-version')).toHaveCount(0, { timeout: 20_000 });
    await rateRow(laura, 'planning', 1).getByTestId('approve-version').click();
    await laura.getByRole('alertdialog').getByRole('button', { name: 'Approve rate version', exact: true }).click();
    await expect(rateRow(laura, 'planning', 1)).toHaveAttribute('data-state', 'approved', { timeout: 20_000 });

    // a second open-ended planning version 30 days later overlaps version 1
    await openProfile(erik, calUnit.unitName, profileId);
    await addRateDraft(erik, 'planning', '55', new Date(Date.parse(dayStart) + 30 * DAY).toISOString());
    await expect(rateRow(erik, 'planning', 2)).toHaveAttribute('data-state', 'draft');
    await openProfile(laura, calUnit.unitName, profileId);
    const draft = rateRow(laura, 'planning', 2);
    // page 53 ruling 10: the refusal and the supersede choice are inside the confirmation, which stays open on a refusal
    const confirm = laura.getByRole('alertdialog');
    await draft.getByTestId('approve-version').click();
    await confirm.getByRole('button', { name: 'Approve rate version', exact: true }).click();
    await expect(confirm.getByTestId('refusal')).toHaveAttribute('data-code', 'VERSION_OVERLAP', { timeout: 20_000 });
    await expect(confirm.getByTestId('refusal').getByTestId('refusal-conflict')).toContainText('Version 1');
    await confirm.getByTestId('supersede').click();
    await confirm.getByRole('button', { name: 'Approve rate version', exact: true }).click();
    await expect(draft).toHaveAttribute('data-state', 'approved', { timeout: 20_000 });
    await expect(rateRow(laura, 'planning', 1)).toHaveAttribute('data-state', 'approved');
    await expect(rateLine(laura, 'planning', 1)).not.toContainText('open-ended');
    const rates = await api<{ items: Array<{ version: number; state: string; effectiveTo: string | null }> }>(jonas.token, 'GET', `/v2/profiles/${profileId}/rates?limit=20`);
    const planning = itemsOf(rates.body).filter((rate) => rate.state === 'approved');
    expect(planning.map((rate) => rate.version).sort()).toEqual([1, 2]);
    expect(planning.find((rate) => rate.version === 1)?.effectiveTo).not.toBeNull();
    await erik.context().close();
    await laura.context().close();
  });

  test('J2c a crew rotation with days off ("-" = off, as the field says) can be saved', async ({ page }) => {
    await loginViaUI(page, MANAGERS.erik.email, MANAGERS.erik.password);
    await openCrews(page); // page 52: crews belong to the site, so the Crews view has no calendar scope
    await page.selectOption('#crewSelect', { label: crewName });
    await expect(page.getByTestId('rotation-row')).toHaveCount(1, { timeout: 20_000 });
    // P7 7.2b: one crew's rotations never overlap — the J2a rotation ends where this one starts
    await endCrewRotationOn(jonas.token, crewName, utcDate(30));
    await page.getByTestId('rotation-add').click();
    const rotationDialog = page.getByRole('dialog', { name: 'Add rotation' });
    await rotationDialog.locator('#rotationCycle').fill('A,A,B,B,C,C,-,-');
    await rotationDialog.locator('#rotationAnchor').fill(utcDate(30));
    await rotationDialog.locator('#rotationFrom').fill(utcDate(30));
    await rotationDialog.getByRole('button', { name: 'Add rotation' }).click();
    await expect(rotationDialog).toHaveCount(0, { timeout: 180_000 }); // the server re-assigns future shift instances inside the request (about 95 s on the dev data)
    // POST /v2/crew-rotations accepts `cycle: Array<string | null>` (null = day off, what the screen sends for "-")
    await expect(page.getByTestId('rotation-row')).toHaveCount(2, { timeout: 60_000 });
  });
});
