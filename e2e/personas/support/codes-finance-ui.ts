import { expect, type Page } from '@playwright/test';
import { findRule } from '../../test-utils/codes-world';

/**
 * UI steps of `/master-data/codes-rules` and `/finance` after the T5 redesign: one library at a time (`?library=`),
 * a tree that starts collapsed (deep codes are found with the search, `?q=`), a page per code
 * (`/master-data/codes-rules/:library/:id`), per rule (`/master-data/codes-rules/rules/:id`), per FX rate (`/finance/fx/:id`)
 * and per policy version (`/finance/policies/:id`); destructive and approving actions ask first.
 */
export type Library = 'reason-codes' | 'impact-codes' | 'oee-codes' | 'failure-code-groups' | 'loss-category-defs';

export const adminRefusal = (page: Page) => page.getByTestId('admin-refusal');

/** "View …" in the result dialog of a create (DECISIONS 2026-10-22 "Save feedback"). */
export async function viewSaved(page: Page): Promise<void> {
  await page.getByTestId('save-result-dialog').locator('[data-action="view"]').click({ timeout: 20_000 });
}

/** The library tab of `/master-data/codes-rules`, optionally with a search. */
export async function openLibrary(page: Page, library: Library = 'reason-codes', search = ''): Promise<void> {
  const query = new URLSearchParams({ library, ...(search ? { q: search } : {}) });
  await page.goto(`/master-data/codes-rules?${query.toString()}`);
  // first visit compiles the lazy page chunk on the dev server
  await expect(page.getByTestId('codes-admin')).toBeVisible({ timeout: 60_000 });
}

/**
 * Picks an option of a single search field by its label (page 50 ruling 23: "Parent" and "Move under" are search fields,
 * not native selects): typing filters the list, a click applies the choice.
 */
export async function pickSearchOption(page: Page, testId: string, label: string): Promise<void> {
  const field = page.getByTestId(testId);
  await field.getByRole('combobox').fill(label);
  await field.getByRole('option', { name: label, exact: true }).click();
}

/** Opens a view of a code or rule page (page 50 rulings 17, 26: the view row's links replace the old tabs). */
export async function openView(page: Page, row: 'Views of this code' | 'Views of this rule', view: string): Promise<void> {
  await page.getByRole('navigation', { name: row }).getByRole('link', { name: view, exact: true }).click();
}

/** "New code" from the library page, then "View code" in the result dialog: the new code's page opens. `parentLabel` null = top level, undefined = no parent field. */
export async function createCode(page: Page, library: Library, code: string, name: string, parentLabel?: string | null): Promise<void> {
  await openLibrary(page, library);
  await page.getByTestId('code-new').click();
  await page.fill('#new-code', code);
  await page.fill('#new-name', name);
  // redesign: verify on run (the parent search list opens inside the create dialog)
  if (parentLabel === null) await pickSearchOption(page, 'new-parent', 'Top level');
  else if (parentLabel !== undefined) await pickSearchOption(page, 'new-parent', parentLabel);
  await page.getByTestId('code-create-submit').click();
  await viewSaved(page);
  await expect(page.getByTestId('code-detail')).toHaveAttribute('data-code', code, { timeout: 20_000 });
}

/** Finds the code with the library search and opens its page. */
export async function openCode(page: Page, library: Library, code: string): Promise<void> {
  await openLibrary(page, library, code);
  await page.locator(`[data-testid="code-match"][data-code="${code}"]`).click({ timeout: 30_000 });
  await expect(page.getByTestId('code-detail')).toHaveAttribute('data-code', code, { timeout: 20_000 });
}

/** The search result row of a code says where it sits ("root › child", or "Top level"). */
export async function expectUnder(page: Page, library: Library, code: string, under: string): Promise<void> {
  await openLibrary(page, library, code);
  const row = page.getByRole('row').filter({ has: page.locator(`[data-testid="code-match"][data-code="${code}"]`) });
  await expect(row.getByRole('cell').nth(2)).toHaveText(under, { timeout: 30_000 });
}

/** "Move under" on the code's page. */
export async function moveCode(page: Page, library: Library, code: string, targetLabel: string): Promise<void> {
  await openCode(page, library, code);
  await pickSearchOption(page, 'code-move-target', targetLabel);
  await page.getByTestId('code-move-submit').click();
}

/** The rule's page (looked up by name through the API: the list is paged). */
export async function openRule(page: Page, token: string, name: string): Promise<void> {
  const rule = await findRule(token, name);
  expect(rule, `rule ${name}`).not.toBeNull();
  await page.goto(`/master-data/codes-rules/rules/${rule?.id}`);
  await expect(page.getByTestId('rule-detail')).toBeVisible({ timeout: 60_000 });
}

/** The confirm button of the open confirmation dialog. */
export async function confirmDialog(page: Page, label: string): Promise<void> {
  await page.getByRole('alertdialog').getByRole('button', { name: label }).click();
}

/**
 * Fills a date-time input (tenant calendar Gregorian) by its legend prefix, e.g. "Valid from". The date and the 24-hour
 * time are plant-format text entries (UI review X23) that take a complete value as it is typed.
 */
export async function fillDateTime(page: Page, legend: string, isoLocal: string): Promise<void> {
  const [date, time] = isoLocal.split('T');
  const group = page.getByRole('group').filter({ hasText: legend }).first();
  await group.getByPlaceholder('YYYY-MM-DD').fill(date);
  await group.getByPlaceholder('HH:MM').fill(time.slice(0, 5));
}

/** Adds an exchange rate draft through the dialog; "View rate" in the result dialog opens the new rate's page. */
export async function addFxDraft(page: Page, input: { rate: string; from: string; source: string }): Promise<void> {
  await page.goto('/finance?tab=fx');
  await page.getByTestId('fx-new').click({ timeout: 60_000 });
  await page.fill('#rate', input.rate);
  await fillDateTime(page, 'Valid from', input.from);
  await page.fill('#fxSource', input.source);
  await page.getByTestId('fx-save').click();
  await page.getByRole('dialog', { name: 'Exchange rate draft saved' }).getByRole('link', { name: 'View rate' }).click({ timeout: 20_000 });
  await expect(page.getByTestId('fx-detail')).toBeVisible({ timeout: 20_000 });
}

/** The row of a rule version in the Versions tab (its rollback button sits in another cell of the row). */
export const ruleVersionRow = (page: Page, version: number) =>
  page.getByRole('row').filter({ has: page.locator(`[data-testid="rule-version"][data-version="${version}"]`) });
