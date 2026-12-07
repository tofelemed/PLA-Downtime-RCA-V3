import { test, expect } from '@playwright/test';
import {
  PLANTS,
  PREFIX,
  USERS,
  apiLogin,
  call,
  selectPlant,
  signIn,
  suffix,
  type ApiSession,
  type Plant,
} from './support/admin-helpers';

/**
 * Admin persona — journey 7: one version of every screen (feature flags were removed, P6 6.7a).
 * Lucas (Partner OrgAdmin) sees the v2 Event Hub, creates a v1 API event and keeps it, and sees the one
 * RCA module; Connectivity is closed to him (owner 18 Oct 2026: Integration is SuperAdmin-only). An
 * "E2E Test Tenant …" plant also gets the v2 hub (ADM-07b).
 */
interface V1Event {
  id: string;
  description: string;
  tenantId: string;
  unitId: string;
  source: string;
}

const EVENT_DESCRIPTION = `${PREFIX}v1 event ${suffix()}`;

/** The v1 "Production Output" create: the only v1 event type that needs no impact / OEE / reason codes. */
async function createV1EventViaApi(lucas: ApiSession): Promise<void> {
  const units = await call<Array<{ id: string; name: string }>>(lucas.token, 'GET', '/units');
  const unit = units.body.find((row) => row.name === 'Partner Line 1');
  expect(unit).toBeTruthy();
  const created = await call<V1Event>(lucas.token, 'POST', '/production-events', {
    eventId: `MAN-${Date.now()}`,
    unitId: unit?.id,
    description: EVENT_DESCRIPTION,
    startTime: new Date(Date.now() - 60 * 60_000).toISOString(),
    source: 'Manual',
    status: 'Open',
    tenantId: PLANTS.partner.id,
    eventType: 'ProductionOutput',
    quantity: 10,
    operatorName: 'Lucas Ferreira',
    shift: 'Day',
    crew: 'P-ADM crew',
  });
  expect(created.status).toBe(201);
}

/** The first "E2E Test Tenant …" plant (by name) with its organisation name for the plant selector; null when none exists. */
async function firstE2ePlant(helena: ApiSession): Promise<Plant | null> {
  const tenants = await call<Array<{ id: string; name: string; organizationId: string }>>(helena.token, 'GET', '/tenants');
  const organizations = await call<Array<{ id: string; name: string }>>(helena.token, 'GET', '/organizations');
  expect(tenants.status).toBe(200);
  expect(organizations.status).toBe(200);
  const candidates = tenants.body.filter((tenant) => tenant.name.startsWith('E2E Test Tenant')).sort((a, b) => a.name.localeCompare(b.name));
  for (const tenant of candidates) {
    const org = organizations.body.find((organization) => organization.id === tenant.organizationId)?.name;
    if (org) return { id: tenant.id, name: tenant.name, org };
  }
  return null;
}

test.describe('ADM-07 legacy screens on Partner Plant', () => {
  test('ADM-07a /events shows the one (v2) Event Hub; a v1 API event is created and kept', async ({ page }) => {
    test.setTimeout(180_000);
    const lucas = await apiLogin(USERS.lucas);
    await signIn(page, USERS.lucas);
    await page.goto('/events');
    // owner decision: one version of the application; the v1 Event Hub page was retired
    await expect(page.getByTestId('event-hub-v2')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'Event Hub', level: 1 })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('adm-07a-event-hub.png'), fullPage: true });
    await createV1EventViaApi(lucas);
    // the v1 list answers one page, newest first (plan 1.6)
    const events = await call<{ items: V1Event[] }>(lucas.token, 'GET', `/production-events?tenantId=${PLANTS.partner.id}&pageSize=200`);
    expect(events.status).toBe(200);
    const kept = events.body.items.find((event) => event.description === EVENT_DESCRIPTION);
    expect(kept).toBeTruthy();
    expect(kept?.tenantId).toBe(PLANTS.partner.id);
    expect(kept?.source).toBe('Manual');
  });

  test('ADM-07b an E2E test plant also gets the v2 hub and its event form page (no v1 dialog)', async ({ page }) => {
    test.setTimeout(180_000);
    const helena = await apiLogin(USERS.helena);
    const legacyPlant = await firstE2ePlant(helena);
    test.skip(!legacyPlant, 'no "E2E Test Tenant" plant exists');
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(String(error)));
    await signIn(page, USERS.helena);
    await selectPlant(page, legacyPlant!);
    await page.goto('/events');
    await expect(page.getByTestId('event-hub-v2')).toBeVisible({ timeout: 60_000 });
    await page.getByRole('link', { name: 'New event' }).click();
    await expect(page.getByTestId('event-form')).toBeVisible();
    await expect(page).toHaveURL(/\/events\/new/);
    await page.goBack();
    await expect(page.getByTestId('event-hub-v2')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('ADM-07c /rca has one version; /connectivity is closed to the OrgAdmin', async ({ page }) => {
    await signIn(page, USERS.lucas);
    // RCA has one version (owner decision): the v2 case list
    await page.goto('/rca');
    await expect(page.getByTestId('rca-v2')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole('heading', { name: 'RCA analysis', level: 1 })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('adm-07c-rca.png'), fullPage: true });
    // owner 18 Oct 2026: Integration is SuperAdmin-only; Lucas (OrgAdmin) has no menu entry and a direct visit shows no console
    await expect(page.locator('nav a[href="/connectivity"]')).toHaveCount(0);
    await page.goto('/connectivity');
    await expect(page.getByRole('heading', { name: 'Connectivity', level: 1 })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('integration-console')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('adm-07c-connectivity.png'), fullPage: true });
  });
});
