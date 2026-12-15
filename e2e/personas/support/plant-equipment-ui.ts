import { expect, type Page } from '@playwright/test';
import { revealStep } from '../../test-utils/step-form';

/**
 * Configuration › Plant & equipment (owner 14 Dec 2026): one page title ("Plant & equipment") with the lists as tabs
 * top right; "New unit / asset / product" opens a step form; a record opens read-only with Edit top right.
 */
export const PLANT_EQUIPMENT = 'Plant & equipment';

/** Opens a list of Plant & equipment (units, assets, products) and waits for its search field. */
export async function openPlantEquipmentList(page: Page, path: string, search: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1, name: PLANT_EQUIPMENT })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('searchbox', { name: search })).toBeVisible({ timeout: 30_000 });
}

/** Opens a record from its list by searching its code; the record page's title is its name. */
export async function openRecordFromList(page: Page, search: string, code: string, name: string): Promise<void> {
  await page.getByRole('searchbox', { name: search }).fill(code);
  // the whole row opens the record (owner rule: rows are clickable; the name is a plain cell); the search re-renders
  // the table, so a click on a row that is being replaced is tried again
  const title = page.getByRole('heading', { level: 1, name });
  await expect(async () => {
    if (!(await title.isVisible())) await page.getByRole('cell', { name, exact: true }).first().click({ timeout: 5_000 });
    await expect(title).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 45_000 });
}

/** Next until the create form's submit (e.g. "Create unit"), click it; the result screen or the refusal follows. */
export async function submitCreate(page: Page, label: string): Promise<void> {
  const submit = page.getByRole('button', { name: label, exact: true });
  await revealStep(submit);
  await submit.click();
}

/** A refused create (e.g. a duplicate code): the failure screen, then back to the step with the refused field. */
export async function backFromRefusal(page: Page): Promise<void> {
  await page.getByTestId('create-refused-back').click({ timeout: 20_000 });
}

/** "View …" on the created screen: the new record's page. */
export async function viewCreated(page: Page, name: string): Promise<void> {
  await page.getByTestId('created-view').click({ timeout: 20_000 });
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 30_000 });
}

/** Edit on a record page turns its Details card into the form. */
export async function startEdit(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
}
