import { test, expect, type Page } from '@playwright/test';
import { PLANTS, PREFIX, USERS, apiLogin, call, expectToast, note, selectPlant, signIn, suffix } from './support/admin-helpers';
import { backFromRefusal, openPlantEquipmentList, openRecordFromList, startEdit, submitCreate, viewCreated } from './support/plant-equipment-ui';
import { revealStep } from '../test-utils/step-form';

/**
 * Admin persona — journey 3: Master Data (/master-data/units, /master-data/products). Helena (SuperAdmin) creates a unit and a
 * product for Demo Plant 2 with the `P-ADM-` prefix, hits the duplicate-code validation first, edits
 * both, finds them through the search box, and verifies each through the v1 GET. Nothing is deleted.
 */
interface UnitRecord {
  id: string;
  name: string;
  code: string;
  description?: string;
  tenantId: string;
}

interface ProductRecord {
  id: string;
  name: string;
  code: string;
  description?: string;
  organizationId?: string | null;
  tenantId?: string | null;
}

/** A list of Configuration › Plant & equipment: the page title is the entry's, each list has its own search field. */
const SEARCH_OF: Record<string, string> = { '/master-data/units': 'Search units', '/master-data/products': 'Search products' };
const openSection = (page: Page, path: string) => openPlantEquipmentList(page, path, SEARCH_OF[path]);

/** Opens a record from its list by searching its code; its page's title is its name, Edit opens the form. */
async function openFromList(page: Page, search: string, code: string, name: string): Promise<void> {
  await openRecordFromList(page, search, code, name);
  await startEdit(page);
}

test.describe('ADM-03 Master data for Demo Plant 2', () => {
  test('ADM-03a create, edit, search and verify a unit', async ({ page }) => {
    test.setTimeout(180_000);
    const id = suffix();
    const name = `${PREFIX}Unit ${id}`;
    const code = `${PREFIX}U-${id}`;
    await signIn(page, USERS.helena);
    await selectPlant(page, PLANTS.demo2);
    await openSection(page, '/master-data/units');
    await page.getByRole('link', { name: 'New unit' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'New unit' })).toBeVisible();
    // the create form names the plant chosen in the header
    await expect(page.getByText('Demo Plant 2').first()).toBeVisible();

    // validation: a code that already exists in the plant is refused; Back returns to the code field with the message
    await page.locator('#name').fill(name);
    await page.locator('#code').fill('DP2-LINE-1');
    await submitCreate(page, 'Create unit');
    await backFromRefusal(page);
    await expect(page.getByText(/This code is already used/).first()).toBeVisible();

    await page.locator('#code').fill(code);
    await page.locator('#description').fill('created by the admin persona journey');
    await submitCreate(page, 'Create unit');
    await viewCreated(page, name);

    const helena = await apiLogin(USERS.helena);
    const units = await call<UnitRecord[]>(helena.token, 'GET', '/units');
    const created = units.body.find((unit) => unit.code === code);
    expect(created).toBeTruthy();
    expect(created?.tenantId).toBe(PLANTS.demo2.id);
    expect(created?.name).toBe(name);

    // edit: description changes, code and plant stay
    await openSection(page, '/master-data/units');
    await openFromList(page, 'Search units', code, name);
    await page.locator('#description').fill('edited by the admin persona journey');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expectToast(page, 'Unit updated successfully');
    const byId = await call<UnitRecord>(helena.token, 'GET', `/units/${created?.id}`);
    expect(byId.status).toBe(200);
    expect(byId.body.description).toBe('edited by the admin persona journey');
    expect(byId.body.code).toBe(code);

    // persists after reload
    await page.reload();
    await expect(page.getByText('edited by the admin persona journey').first()).toBeVisible({ timeout: 30_000 }); // the Details card shows the stored value
    await page.screenshot({ path: test.info().outputPath('adm-03a-unit.png'), fullPage: true });
  });

  test('ADM-03b create, edit, search and verify a product', async ({ page }) => {
    test.setTimeout(180_000);
    const id = suffix();
    const name = `${PREFIX}Product ${id}`;
    const code = `${PREFIX}P-${id}`;
    await signIn(page, USERS.helena);
    await selectPlant(page, PLANTS.demo2);
    await openSection(page, '/master-data/products');
    await page.getByRole('link', { name: 'New product' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'New product' })).toBeVisible();

    // validation: duplicate code (a product of Demo Plant 2 seeded by the persona seeder)
    await page.locator('#name').fill(name);
    await page.locator('#code').fill('DP2-PROD-A');
    // page 49 (Ask 49.2): no availability is preselected; Next waits for one
    const organizationWide = page.getByRole('radio', { name: /^All plants of the organization/ });
    await revealStep(organizationWide);
    await organizationWide.click();
    await submitCreate(page, 'Create product');
    await backFromRefusal(page);
    await expect(page.getByText(/This code is already used/).first()).toBeVisible();

    await page.locator('#code').fill(code);
    await revealStep(page.locator('#description'));
    await page.locator('#description').fill('created by the admin persona journey');
    await submitCreate(page, 'Create product');
    await viewCreated(page, name);

    const helena = await apiLogin(USERS.helena);
    const products = await call<ProductRecord[]>(helena.token, 'GET', '/products');
    const created = products.body.find((product) => product.code === code);
    expect(created).toBeTruthy();
    expect(created?.organizationId).toBeTruthy();
    note(
      test.info(),
      'observation',
      `"All plants of the organization" stores the product on the organisation of the selected plant (organizationId=${created?.organizationId}, tenantId=${created?.tenantId ?? 'null'}); "This plant only" keeps it to Demo Plant 2. Since page 49 neither is preselected.`,
    );

    await openSection(page, '/master-data/products');
    await openFromList(page, 'Search products', code, name);
    await page.locator('#description').fill('edited by the admin persona journey');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await expectToast(page, 'Product updated successfully');
    const byId = await call<ProductRecord>(helena.token, 'GET', `/products/${created?.id}`);
    expect(byId.status).toBe(200);
    expect(byId.body.description).toBe('edited by the admin persona journey');
    expect(byId.body.name).toBe(name);

    await page.reload();
    await expect(page.getByText('edited by the admin persona journey').first()).toBeVisible({ timeout: 30_000 }); // the Details card shows the stored value
    await page.screenshot({ path: test.info().outputPath('adm-03b-product.png'), fullPage: true });
  });

  test('ADM-03c OrgAdmin of Partner Org reaches Master Data but only its own hierarchy', async ({ page }) => {
    await signIn(page, USERS.lucas);
    await openSection(page, '/master-data/units');
    await expect(page.getByRole('cell', { name: 'Partner Line 1', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'DP2-LINE-1', exact: true })).toHaveCount(0);
    const lucas = await apiLogin(USERS.lucas);
    const units = await call<UnitRecord[]>(lucas.token, 'GET', '/units');
    expect(units.status).toBe(200);
    expect(units.body.every((unit) => unit.tenantId === PLANTS.partner.id)).toBe(true);
  });
});
