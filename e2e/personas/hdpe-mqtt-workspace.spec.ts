import { test, expect, type Page } from '@playwright/test';
import { API, signIn } from './support/admin-helpers';
import { CONSOLE_ADMIN } from './support/integration-world';

const connectionPath = '/connectivity/connections/cb40dc90-2fc9-4dd1-83a6-169380242689';

/** Horizontal overflow of the page in CSS pixels (at most 1 is rounding). */
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/**
 * The HDPE MQTT connection page (no tabs since 12 Dec 2026: the Subscription card and the connection test) fits the
 * desktop and the phone width and writes nothing on render; an old `?tab=gateway-health` link opens the same page.
 * Runs on the isolated HDPE UI database only (the connection id is that database's).
 */
test.describe('HDPE MQTT connection page and responsive state', () => {
  test.beforeEach(() => test.skip(!API.includes(':4006/'), 'Run against the isolated HDPE UI database on port 4006.'));
  for (const width of [1280, 390]) {
    test(`connection page fits at ${width}px and writes nothing`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
      await signIn(page, CONSOLE_ADMIN);
      const errors: string[] = [];
      const writes: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('request', (request) => {
        if (request.url().includes('/v2/connections/') && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(request.method())) writes.push(request.method());
      });

      await page.goto(`${connectionPath}?tab=gateway-health`);
      await expect(page.getByTestId('mqtt-status')).toBeVisible({ timeout: 60_000 });
      await expect(page.getByRole('navigation', { name: 'Connection tabs' })).toHaveCount(0);
      for (const fact of ['mqtt-last-pla', 'mqtt-last-downtime', 'mqtt-received', 'mqtt-rejected']) await expect(page.getByTestId(fact)).toBeVisible();
      expect(await overflow(page), 'connection page overflow').toBeLessThanOrEqual(1);
      await page.screenshot({ path: test.info().outputPath(`subscription-${width}.png`), fullPage: true });
      expect(errors).toEqual([]);
      expect(writes).toEqual([]);
    });
  }
});
