import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { revealStep } from '../../test-utils/step-form';

/**
 * Event Hub screen helpers shared by the persona journeys: the event list is a table (one `<tr>` per
 * event, marked by `[data-testid="event-row"][data-event-id]` in its start cell), an event opens as its
 * own page (`/events/:id`), and the form's plant times are a date + time pair.
 */
export const eventRowOf = (page: Page | Locator, id: string): Locator =>
  page.locator('tr', { has: page.locator(`[data-testid="event-row"][data-event-id="${id}"]`) });

/** Opens the event page from its list row (the start time is the row's link). */
export async function openEventRow(page: Page, id: string): Promise<void> {
  await eventRowOf(page, id).getByRole('link').first().click();
  await expect(page.getByTestId('event-detail')).toBeVisible();
}

/** Back from an event page to the list it was opened from (filters kept in the URL). */
export async function backToList(page: Page): Promise<void> {
  const hub = page.getByTestId('event-hub-v2');
  // an edit leaves its result screen for the event page, so the list can be one or two steps back
  for (let step = 0; step < 3; step += 1) {
    await page.goBack();
    const reached = await hub.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false);
    if (reached) return;
  }
  await expect(hub).toBeVisible();
}

/** Types a plant wall-clock time (`YYYY-MM-DDTHH:mm`) into a date + time field of the event form. */
export async function fillPlantTime(form: Locator, label: 'Start' | 'End (empty = still ongoing)', local: string): Promise<void> {
  await revealStep(form.getByLabel(`${label} date`, { exact: true }));
  await form.getByLabel(`${label} date`, { exact: true }).fill(local.slice(0, 10));
  await form.getByLabel(`${label} time`, { exact: true }).fill(local.slice(11, 16));
}

/**
 * The event form is a step form (Event · Time · Details · Reason · Review): Next until the submit ("Create event" on a
 * new event, "Save" on an edit), click it, and return the save response. The result screen replaces the steps.
 */
export async function submitEventForm(form: Locator, label: 'Create event' | 'Save'): Promise<Response> {
  const submit = form.getByRole('button', { name: label, exact: true });
  await revealStep(submit);
  const saved = form.page().waitForResponse((r) => ['POST', 'PATCH', 'PUT'].includes(r.request().method()) && /\/v2\/production-events(\/[^/?]+)?$/.test(r.url().split('?')[0]));
  await submit.click();
  return saved;
}

/** "Open event" on the form's result screen: the saved event's page. */
export async function openSavedEvent(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Open event', exact: true }).click();
  await expect(page.getByTestId('event-detail')).toBeVisible();
}

/**
 * Picks a reason code in the shared searchable tree picker (FE-04): opens the combobox `trigger`, types
 * `search` (part of the code or name: the picker renders at most 200 rows, so a code of a big library is
 * reached through the search), clicks the code's row in the popover (portalled to the page) and checks
 * the trigger holds it.
 */
export async function pickReasonCode(trigger: Locator, reasonId: string, search: string): Promise<void> {
  const page = trigger.page();
  await trigger.click();
  await page.locator('[cmdk-input]').fill(search);
  await page.locator(`[cmdk-item][data-reason-id="${reasonId}"]`).click();
  await expect(trigger).toHaveAttribute('data-value', reasonId);
}

/**
 * Open stops sit behind the "Current stops: N open" label beside the Window figures title (owner 13 Dec 2026): this
 * waits for at least one open stop and opens the label's popover of stop cards (Open, Close stop, Code).
 */
export async function showCurrentStops(page: Page): Promise<void> {
  const label = page.getByTestId('current-stops');
  await expect(label).toBeVisible({ timeout: 30_000 });
  await expect(label).not.toHaveAttribute('data-empty', 'true', { timeout: 30_000 });
  const list = page.getByRole('list', { name: 'Current stops' });
  if (!(await list.isVisible())) await label.click();
  await expect(list).toBeVisible();
}

/**
 * Codes an event from its page: Edit / code, the reason on the Reason step, Save on the Review (an open stop lists no
 * impacted periods yet), then "Open event" back to the event page.
 */
export async function codeReasonViaForm(page: Page, reasonId: string, search: string): Promise<void> {
  await page.getByTestId('event-detail').getByRole('button', { name: 'Edit / code' }).click();
  const form = page.getByTestId('event-form');
  await revealStep(form.locator('#reasonCodeId'));
  await pickReasonCode(form.locator('#reasonCodeId'), reasonId, search);
  const saved = await submitEventForm(form, 'Save');
  expect(saved.ok(), await saved.text()).toBe(true);
  await openSavedEvent(page);
}

/** Waits until the chosen single unit reached the list's filters: "New event" then carries it (`?unitId=`). */
export async function expectUnitApplied(page: Page): Promise<void> {
  const create = page.getByTestId('new-event');
  if ((await create.count()) > 0) await expect(create).toHaveAttribute('href', /unitId=/, { timeout: 15_000 });
}
