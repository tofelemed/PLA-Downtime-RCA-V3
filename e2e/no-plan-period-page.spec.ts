import { test, expect, type Page } from '@playwright/test';
import { loginViaUI } from './test-utils/auth-helpers';

/**
 * A period without a plan has its own page (owner, 8 Dec 2026): HDPE-TRAIN's 29 Oct day of HDPE Extruder 1
 * (c1adfd56…) takes its planned figure from the OT feed (`targetSource: declared`) and has no plan version, so it opens
 * at `/periods/<id>` with an info note instead of under a borrowed plan. Read-only: every mutating request is aborted in
 * the browser. Skips when the plant password (`MARUN_E2E_PASSWORD`) is not set or the API is unreachable.
 */
const PASSWORD = process.env.MARUN_E2E_PASSWORD ?? '';
const API = process.env.VITE_API_BASE_URL || 'http://localhost:4004/api';
const BASE_URL = process.env.E2E_BASE_URL;
const DAY_29_OCT = 'c1adfd56-08f3-4002-9734-b697909d7bc3';
const TABS = ['Reconciliation', 'Actuals & quality', 'Review & close', 'Value', 'History & exports'];

test.describe.configure({ mode: 'serial', timeout: 120_000 });
test.skip(!PASSWORD, 'Set MARUN_E2E_PASSWORD to open the 29 Oct period of the Marun HDPE plant.');
if (BASE_URL) test.use({ baseURL: BASE_URL });

let blocked: string[] = [];

async function signInReadOnly(page: Page, name: string): Promise<void> {
  blocked = [];
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method()) || /\/auth\/(login|refresh)$/.test(request.url())) return route.continue();
    blocked.push(`${request.method()} ${new URL(request.url()).pathname}`);
    return route.abort();
  });
  await loginViaUI(page, `${name}@hdpe-train.mpc`, PASSWORD);
}

test.beforeAll(async () => {
  let reachable = false;
  try {
    reachable = (await fetch(`${API}/health`)).ok;
  } catch {
    reachable = false;
  }
  test.skip(!reachable, 'The API is not reachable.');
});

test.afterEach(() => {
  expect(blocked, 'no page may write to the server on render').toEqual([]);
});

test('manager: /periods/<29 Oct> shows the OT-feed notice and the five tabs, without a borrowed plan', async ({ page }) => {
  await signInReadOnly(page, 'reza');
  await page.goto(`/periods/${DAY_29_OCT}`);
  await expect(page.getByTestId('period-detail')).toBeVisible({ timeout: 60_000 });
  await expect(page).toHaveURL(new RegExp(`/periods/${DAY_29_OCT}$`));
  const notice = page.getByTestId('no-plan-notice');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('Planned figure from the OT feed — this day has no production plan.');
  await expect(notice).toContainText(/Target 240(\.00)? t declared by the source on 29 Oct 06:00 \(plant time\)\./);
  const tabs = page.getByRole('navigation', { name: 'Period sections' });
  for (const name of TABS) await expect(tabs.getByRole('link', { name })).toBeVisible();
  await expect(page.getByTestId('period-foot-strip')).not.toContainText('outside the plan');
  await expect(page.getByTestId('loss-statement')).toBeVisible({ timeout: 60_000 });
  await tabs.getByRole('link', { name: 'Review & close' }).click();
  await expect(page).toHaveURL(new RegExp(`/periods/${DAY_29_OCT}/review`));
  await expect(notice).toBeVisible();
});

test('an old address under a plan opens the period’s own page, keeping the tab and the hash', async ({ page }) => {
  await signInReadOnly(page, 'reza');
  await page.goto(`/plans/00000000-0000-4000-8000-000000000000/periods/${DAY_29_OCT}/value#statement`);
  await expect(page).toHaveURL(new RegExp(`/periods/${DAY_29_OCT}/value#statement$`), { timeout: 60_000 });
  await expect(page.getByTestId('no-plan-notice')).toBeVisible();
});
