import { test, expect, type Browser, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { PLANTS, PREFIX, USERS, apiLogin, call, expectToast, note, selectPlant, signIn, signOut, type ApiErrorBody } from './support/admin-helpers';

/**
 * Admin persona — journeys 5 and 6: Admin panel / application-wide settings and the audit log.
 * Helena changes the branding subtitle (application-wide setting) and sets it back; Isabel (OrgAdmin) is
 * refused both on the screen and on the API; the actions of the earlier journeys show in /audit with
 * their actor; an OrgAdmin cannot edit or delete an audit row (403); a SuperAdmin edit is possible.
 */
interface Branding {
  appName?: string;
  appSubtitle?: string;
}

interface UnitRecord {
  id: string;
  code: string;
  name: string;
  tenantId: string;
}

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  userId: string;
}

const PROBE_SUFFIX = '(P-ADM check)';
/** The Branding tab: a link of the Admin panel's tab row (page 62 ruling 2). */
const brandingTab = (page: Page) => page.getByRole('navigation', { name: 'Admin panel' }).getByRole('link', { name: 'Branding', exact: true });
const PROBE_SUBTITLE = `Production loss accounting ${PROBE_SUFFIX}`;

/** The subtitle shows on the sign-in page only (upper case); the app shell header names the plant and the user. */
async function expectSignInSubtitle(browser: Browser, subtitle: string): Promise<void> {
  const guest = await browser.newPage({ baseURL: test.info().project.use.baseURL });
  try {
    await guest.goto('/dashboard'); // signed out, every address shows the sign-in page
    await expect(guest.getByText(subtitle.toUpperCase(), { exact: true })).toBeVisible({ timeout: 60_000 });
  } finally {
    await guest.close();
  }
}

/** The branding as `PUT /v2/branding` takes it: the view without its stored-state fields (the DTO refuses extra fields). */
function brandingBody(view: Branding & Record<string, unknown>, appSubtitle: string): Record<string, unknown> {
  const { isStored: _isStored, updatedAt: _updatedAt, ...body } = view;
  return { ...body, appSubtitle };
}

/** Puts the application-wide subtitle back even when an assertion failed half-way (shared live setting). */
async function restoreSubtitle(token: string, subtitle: string): Promise<void> {
  const current = await call<Branding & Record<string, unknown>>(token, 'GET', '/v2/branding');
  if (current.status !== 200 || current.body.appSubtitle === subtitle) return;
  const saved = await call(token, 'PUT', '/v2/branding', brandingBody(current.body, subtitle));
  expect(saved.status, 'the subtitle is restored').toBe(200);
}

test.describe('ADM-05 admin panel and application-wide settings', () => {
  test('ADM-05a SuperAdmin changes the branding subtitle and sets it back', async ({ page, browser }) => {
    test.setTimeout(180_000);
    const helena = await apiLogin(USERS.helena);
    await signIn(page, USERS.helena);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Admin panel', level: 1 })).toBeVisible({ timeout: 60_000 });
    // page 62: the Admin panel's tabs are links of its tab row
    await brandingTab(page).click();
    const subtitle = page.getByLabel('Subtitle');
    await expect(subtitle).toBeVisible();
    // retry-safe: a previous attempt may have left the probe value behind
    const original = (await subtitle.inputValue()).replace(` ${PROBE_SUFFIX}`, '');
    try {
      await subtitle.fill(PROBE_SUBTITLE);
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expectToast(page, 'Branding saved');
      await expect.poll(async () => (await call<Branding>(helena.token, 'GET', '/v2/branding')).body.appSubtitle, { timeout: 30_000 }).toBe(PROBE_SUBTITLE);
      await expectSignInSubtitle(browser, PROBE_SUBTITLE);
      await page.screenshot({ path: test.info().outputPath('adm-05a-branding-changed.png') });

      await brandingTab(page).click();
      await page.getByLabel('Subtitle').fill(original);
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expectToast(page, 'Branding saved');
      // the first save's toast may still show: wait for the stored value instead
      await expect.poll(async () => (await call<Branding>(helena.token, 'GET', '/v2/branding')).body.appSubtitle, { timeout: 30_000 }).toBe(original);
      if (original) await expectSignInSubtitle(browser, original);
    } finally {
      await restoreSubtitle(helena.token, original);
    }
  });

  test('ADM-05b OrgAdmin reaches the plant tabs of the admin panel but not the application-wide ones, and the API refuses', async ({ page }) => {
    await signIn(page, USERS.isabel);
    await page.goto('/admin');
    // page 62 (owner D24): an OrgAdmin reaches the Admin panel for its plant; Branding (application-wide) is not a tab for it
    await expect(page.getByRole('heading', { name: 'Admin panel', level: 1 })).toBeVisible({ timeout: 60_000 });
    const tabs = page.getByRole('navigation', { name: 'Admin panel' });
    await expect(tabs.getByRole('link', { name: 'Plant settings', exact: true })).toBeVisible();
    await expect(brandingTab(page)).toHaveCount(0);
    const isabel = await apiLogin(USERS.isabel);
    const current = await call<Branding & Record<string, unknown>>(isabel.token, 'GET', '/v2/branding');
    expect(current.status).toBe(200); // readable by every signed-in user
    const tampered = brandingBody(current.body, 'P-ADM must not apply');
    // the branding is written only by PUT /v2/branding, for super administrators
    const viaV2 = await call<ApiErrorBody>(isabel.token, 'PUT', '/v2/branding', tampered);
    expect(viaV2.status).toBe(403);
    // the generic settings routes never write the branding, whoever asks (settings audit, 21 Oct 2026)
    const viaPut = await call<ApiErrorBody>(isabel.token, 'PUT', '/app-settings/branding', { value: tampered });
    expect(viaPut.status).toBe(422);
    expect(viaPut.body.code).toBe('SETTING_V2_ONLY');
    const viaSet = await call<ApiErrorBody>(isabel.token, 'POST', '/app-settings/branding/value', { value: tampered });
    expect(viaSet.status).toBe(422);
    expect(viaSet.body.code).toBe('SETTING_V2_ONLY');
    const unchanged = await call<Branding>(isabel.token, 'GET', '/v2/branding');
    expect(unchanged.body.appSubtitle).toBe(current.body.appSubtitle);
    note(
      test.info(),
      'observation',
      'TenantAdmin is not an admin-persona user; its refusal on application-wide settings is covered by the TenantAdmin persona agent.',
    );
  });
});

test.describe('ADM-06 audit log', () => {
  test('ADM-06a the admin actions appear in /audit with their actor', async ({ page }) => {
    test.setTimeout(180_000);
    const helena = await apiLogin(USERS.helena);
    const units = await call<UnitRecord[]>(helena.token, 'GET', '/units');
    const unit = units.body.find((row) => row.code.startsWith(`${PREFIX}U-`) && row.tenantId === PLANTS.demo2.id);
    expect(unit, 'ADM-03a created a P-ADM unit in Demo Plant 2').toBeTruthy();
    // a fresh v1 write by Helena on the Demo Plant 2 unit, so the row is inside the page's 30-day window
    const touched = await call<UnitRecord>(helena.token, 'PUT', `/units/${unit?.id}`, { description: `audit journey ${new Date().toISOString()}` });
    expect(touched.status).toBe(200);
    // audit reads are scoped to the acting plant (X-Tenant-Id, else the token's): the row lives in Demo Plant 2
    const rows = await call<AuditRow[]>(helena.token, 'GET', `/audit-logs?entityType=Unit&entityId=${unit?.id}&limit=20`, undefined, { 'X-Tenant-Id': PLANTS.demo2.id });
    expect(rows.status).toBe(200);
    expect(rows.body.some((row) => row.action === 'UPDATE' && row.userId === helena.user.id)).toBe(true);

    await signIn(page, USERS.helena);
    await selectPlant(page, PLANTS.demo2);
    await page.goto('/audit');
    await expect(page.getByRole('heading', { name: 'Audit log', level: 1 })).toBeVisible({ timeout: 60_000 });
    await page.getByLabel('Search actions, records and details').fill(unit?.id ?? '');
    const row = page.locator('tbody tr').first();
    await expect(row).toBeVisible();
    await expect(row).toContainText('Unit');
    await expect(row).toContainText(/Changed|Created/);
    await page.screenshot({ path: test.info().outputPath('adm-06a-audit-dp2.png'), fullPage: true });
    // the actor column shows the SuperAdmin who acted on Demo Plant 2
    await expect(row.locator('td').nth(1)).toContainText(/Helena Fischer|helena\.fischer/);
  });

  test('ADM-06b the request log is append-only: nobody edits or deletes an audit row, not even a SuperAdmin (page 63 Ask 63.3, owner D24)', async () => {
    const helena = await apiLogin(USERS.helena);
    const probe = await call<AuditRow>(helena.token, 'POST', '/audit-logs', {
      action: 'P-ADM-PROBE',
      entityType: 'P-ADM-Probe',
      entityId: randomUUID(),
      details: JSON.stringify({ userName: helena.user.name, message: 'audit edit/delete probe of the admin persona journey' }),
    });
    expect(probe.status).toBe(201);
    expect(probe.body.userId).toBe(helena.user.id); // identity comes from the token, never from the body

    // the edit and delete routes are retired: an OrgAdmin and a SuperAdmin both find no such route
    const isabel = await apiLogin(USERS.isabel);
    for (const token of [isabel.token, helena.token]) {
      const edit = await call<ApiErrorBody>(token, 'PUT', `/audit-logs/${probe.body.id}`, { action: 'P-ADM-TAMPERED' });
      expect(edit.status).toBe(404);
      const remove = await call<ApiErrorBody>(token, 'DELETE', `/audit-logs/${probe.body.id}`);
      expect(remove.status).toBe(404);
    }
    const still = await call<AuditRow>(helena.token, 'GET', `/audit-logs/${probe.body.id}`);
    expect(still.status).toBe(200);
    expect(still.body.action).toBe('P-ADM-PROBE');
  });

  test('ADM-06c OrgAdmin reaches /audit of its own plant; the audit menu is hidden from an Operator', async ({ page }) => {
    await signIn(page, USERS.ravi);
    await page.goto('/audit');
    await expect(page.getByRole('heading', { name: 'Audit log', level: 1 })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('table', { name: 'Audit entries' })).toBeVisible();
    await signOut(page);
    await signIn(page, USERS.liam);
    await expect(page.getByRole('link', { name: /Audit/ })).toHaveCount(0);
  });
});
