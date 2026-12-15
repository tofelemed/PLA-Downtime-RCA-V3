import { expect, type Locator } from '@playwright/test';

/**
 * Step forms (ux-kit `StepForm`, owner 13 Dec 2026) show one step at a time: Next moves on once the step is
 * complete. This clicks Next until `target` shows, so a journey fills each field in step order without naming
 * the steps. It fails when Next is closed (the step is incomplete) before `target` appears.
 */
export async function revealStep(target: Locator, max = 6): Promise<void> {
  const page = target.page();
  await expect(page.getByTestId('step-indicator').first()).toBeVisible({ timeout: 30_000 });
  const next = page.getByRole('button', { name: 'Next', exact: true });
  for (let i = 0; i < max; i += 1) {
    if (await target.isVisible()) return;
    // a picker that just closed (a popover hides the page from the accessibility tree) lets Next back in a moment later
    await next.or(target).first().waitFor({ state: 'visible', timeout: 5_000 }).catch(() => undefined);
    if (await target.isVisible()) return;
    if (!(await next.isVisible())) break;
    // a step re-checks its fields after a change (e.g. a picked code): wait for Next to open, then move on
    await expect(next, 'Next stays closed: the step is incomplete').toBeEnabled({ timeout: 10_000 });
    await next.click();
    await target.waitFor({ state: 'visible', timeout: 2_000 }).catch(() => undefined);
  }
  await expect(target).toBeVisible();
}

/** Clicks Next until the last step's submit button (named `label`) shows, then returns it. */
export async function submitButton(scope: Locator | import('@playwright/test').Page, label: string | RegExp): Promise<Locator> {
  const button = scope.getByRole('button', { name: label });
  await revealStep(button.first());
  return button.first();
}
