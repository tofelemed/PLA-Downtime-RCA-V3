import { expect, type Page } from '@playwright/test';
import { findRule } from '../../test-utils/codes-world';
import { revealStep } from '../../test-utils/step-form';

/**
 * UI steps of `/master-data/codes-rules` and `/finance` after the T5 redesign: one library at a time (`?library=`),
 * a tree that starts collapsed (deep codes are found with the search, `?q=`), a page per code
 * (`/master-data/codes-rules/:library/:id`), per rule (`/master-data/codes-rules/rules/:id`)
 * and per policy version (`/finance/policies/:id`); destructive and approving actions ask first.
 */
export type Library = 'reason-codes' | 'impact-codes';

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
  // the shared label reads "name · code" (ux-kit codeNameLabel); journeys still name codes as "code — name"
  const pair = /^(\S+) — (.+)$/.exec(label);
  const shown = pair ? `${pair[2]} · ${pair[1]}` : label;
  await field.getByRole('combobox').fill(pair ? pair[1] : label);
  await field.getByRole('option', { name: shown, exact: true }).or(field.getByRole('option', { name: label, exact: true })).first().click();
}

/** Opens a view of a code or rule page (page 50 rulings 17, 26: the view row's links replace the old tabs). */
export async function openView(page: Page, row: 'Views of this code' | 'Views of this rule', view: string): Promise<void> {
  const link = page.getByRole('navigation', { name: row }).getByRole('link', { name: view, exact: true });
  // a click right after a save can land while the page re-renders: again until the view is the current one
  await expect(async () => {
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page', { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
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
  // a step form in the dialog: Next until Create, then "View code" on its result
  await revealStep(page.getByTestId('code-create-submit'));
  await page.getByTestId('code-create-submit').click();
  await page.getByTestId('code-created-view').click({ timeout: 20_000 });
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

/** "Edit" on the code's page: Move under and the editable parts sit in its edit view (owner 14 Dec 2026). */
export async function startCodeEdit(page: Page): Promise<void> {
  await page.getByTestId('code-edit').click();
  await expect(page.getByTestId('code-move')).toBeVisible({ timeout: 20_000 });
}

/** "Move under" on the code's page. */
export async function moveCode(page: Page, library: Library, code: string, targetLabel: string): Promise<void> {
  await openCode(page, library, code);
  await startCodeEdit(page);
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
  // by the fields' own names ("Starts date" / "Starts time"): a legend group can hold a nested date field
  await page.getByRole('textbox', { name: `${legend} date`, exact: true }).fill(date);
  await page.getByRole('textbox', { name: `${legend} time`, exact: true }).fill(time.slice(0, 5));
}

/** The row of a rule version in the Versions tab (its rollback button sits in another cell of the row). */
export const ruleVersionRow = (page: Page, version: number) =>
  page.getByRole('row').filter({ has: page.locator(`[data-testid="rule-version"][data-version="${version}"]`) });

/** The rule step form (Rule → Conditions → Actions → Review): Review shows the server's live check; then Create / Save draft. */
export async function saveRuleForm(page: Page): Promise<void> {
  await revealStep(page.getByTestId('rule-form-submit'));
  await expect(page.getByTestId('rule-editor')).toHaveAttribute('data-valid', 'true', { timeout: 20_000 });
  await page.getByTestId('rule-form-submit').click();
}

/** A new rule's result: "View rule" opens its page. */
export async function viewCreatedRule(page: Page): Promise<void> {
  await page.getByTestId('rule-created-view').click({ timeout: 20_000 });
}

/** Edit on the rule page, a new action value on the Actions step, Save draft, back to the rule. */
export async function editRuleAction(page: Page, value: string): Promise<void> {
  await page.getByTestId('rule-edit').click();
  await revealStep(page.getByTestId('action-value'));
  await page.getByTestId('action-value').selectOption(value);
  await saveRuleForm(page);
  await page.getByTestId('rule-saved-back').click({ timeout: 20_000 });
}
