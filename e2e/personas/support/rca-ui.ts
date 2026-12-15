import { expect, type Page } from '@playwright/test';
import { revealStep } from '../../test-utils/step-form';

/**
 * The reshaped RCA screens (owner P03 RCA analysis, 14–15 Dec 2026) as e2e steps: Start investigation and Add action are
 * step forms ending on a result screen, linked records sit on Evidence behind "Link a record…", each action has its own
 * page, and the workflow moves are header buttons whose words are asked in a dialog.
 */

/**
 * On `/rca/new?eventId=` (opened from the event's Investigation dialog): checks the frozen evidence package, opens a new
 * investigation with `title` (and the link note) and ends on the opened investigation.
 */
export async function startFromEvent(page: Page, title: string, linkNote?: string): Promise<void> {
  await expect(page).toHaveURL(/\/rca\/new\?eventId=/);
  const evidence = page.getByTestId('evidence-package').first();
  await expect(evidence).toBeVisible({ timeout: 60_000 });
  await expect(evidence).toContainText('Approved impact');
  await revealStep(page.locator('#case-title'));
  await page.locator('#case-title').fill(title);
  if (linkNote) await page.locator('#link-reason').fill(linkNote);
  const submit = page.getByTestId('start-steps-submit');
  await revealStep(submit);
  await submit.click();
  await page.getByTestId('start-open-case').click();
  await expect(page.getByRole('combobox', { name: 'Investigation' })).toHaveAttribute('placeholder', title, { timeout: 60_000 });
}

export interface ActionInput {
  title: string;
  /** the owner's user id: Add action presets no owner (owner P03 D11) */
  ownerId?: string;
  due?: string;
  windowStart?: string;
  windowEnd?: string;
  baseline?: 'recurrences' | 'downtime_seconds';
  /** claimed avoided loss, sent in USD (owner decision 9) */
  claim?: string;
}

/**
 * From the investigation's Actions tab: Add action (Action · Verification plan · Claim · Review), then "Open action" on
 * the result: the action's page, even though the Actions tab's list was cached before the save (fixed 15 Dec 2026).
 */
export async function addAction(page: Page, input: ActionInput): Promise<void> {
  await page.getByTestId('add-action-link').click();
  const form = page.getByTestId('action-form');
  await form.locator('#action-title').fill(input.title);
  if (input.ownerId) await form.locator('#action-owner').selectOption(input.ownerId);
  if (input.due) await form.locator('#action-due').fill(input.due);
  if (input.windowStart || input.windowEnd || input.baseline) await revealStep(form.locator('#action-window-start'));
  if (input.windowStart) await form.locator('#action-window-start').fill(input.windowStart);
  if (input.windowEnd) await form.locator('#action-window-end').fill(input.windowEnd);
  if (input.baseline) await form.locator('#action-baseline').selectOption(input.baseline);
  if (input.claim) {
    await revealStep(form.locator('#action-claim'));
    await form.locator('#action-claim').fill(input.claim);
  }
  const submit = page.getByTestId('action-form-submit');
  await revealStep(submit);
  await submit.click();
  const result = page.getByTestId('step-result-success');
  await expect(result).toContainText('Action added');
  await page.getByTestId('action-created-open').click();
  await expect(page.getByTestId('action-record')).toBeVisible({ timeout: 30_000 });
}

/** Add evidence (a step form) with a title and a source; ends on the saved item's page. */
export async function addEvidence(page: Page, caseId: string, title: string, source: string): Promise<void> {
  await page.goto(`/rca/${caseId}/evidence/new`);
  await page.locator('#ev-title').fill(title);
  await page.locator('#ev-source').fill(source);
  const submit = page.getByTestId('evidence-form-submit');
  await revealStep(submit);
  await submit.click();
  await page.getByRole('link', { name: 'Open the evidence item' }).click();
  await expect(page.getByTestId('evidence-detail')).toContainText(source);
}

/** On Evidence: "Link a record…" › Advanced: link by reference; waits for "Linked." and closes the dialog. */
export async function linkByReference(page: Page, type: string, reference: string): Promise<void> {
  await page.getByTestId('link-record').click();
  const dialog = page.getByTestId('link-record-dialog');
  const raw = dialog.getByTestId('raw-reference');
  await raw.getByText('Advanced: link by reference').click();
  await raw.getByLabel('Reference type', { exact: true }).selectOption(type);
  await raw.getByLabel('Reference', { exact: true }).fill(reference);
  await raw.getByRole('button', { name: 'Link reference' }).click();
  await expect(dialog.getByTestId('add-link').getByRole('status')).toHaveText('Linked.');
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toHaveCount(0);
}

/** The header move "Request closure": the residual risk is asked in its dialog. */
export async function requestClosure(page: Page, residualRisk: string): Promise<void> {
  await page.getByTestId('workflow-move-closure-review').click();
  const dialog = page.getByTestId('workflow-dialog-closure-review');
  await dialog.locator('#workflow-residual-risk').fill(residualRisk);
  await dialog.getByTestId('workflow-confirm-closure-review').click();
  await expect(page.getByTestId('case-status')).toHaveText('Closure review');
}
