import { test, expect, type Page } from '@playwright/test';
import { API, signIn } from './support/admin-helpers';
import { CONSOLE_ADMIN } from './support/integration-world';

const connectionPath = '/connectivity/connections/cb40dc90-2fc9-4dd1-83a6-169380242689';

/** Horizontal overflow of the page in CSS pixels (at most 1 is rounding). */
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/**
 * The HDPE MQTT gateway connection's tabs (P3 3.10 / 3.11) fit the desktop and the phone width and write nothing on
 * render: Gateway health, Message types (the HDPE topic prefix), Code aliases, and the Subscription details. Runs on
 * the isolated HDPE UI database only (the connection id is that database's).
 */
test.describe('HDPE MQTT gateway tabs and responsive state', () => {
  test.beforeEach(() => test.skip(!API.includes(':4006/'), 'Run against the isolated HDPE UI database on port 4006.'));
  for (const width of [1280, 390]) {
    test(`gateway tabs fit at ${width}px and write nothing`, async ({ page }) => {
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
      await expect(page.getByTestId('gateway-health')).toBeVisible({ timeout: 60_000 });
      expect(await overflow(page), 'gateway health overflow').toBeLessThanOrEqual(1);
      await page.screenshot({ path: test.info().outputPath(`gateway-health-${width}.png`), fullPage: true });

      const tabs = page.getByRole('navigation', { name: 'Connection tabs' });
      await tabs.getByRole('link', { name: 'Message types', exact: true }).click();
      await expect(page.getByTestId('gateway-message-types')).toContainText('proact/marun/hdpe/pla');
      expect(await overflow(page), 'message types overflow').toBeLessThanOrEqual(1);
      await page.screenshot({ path: test.info().outputPath(`message-types-${width}.png`), fullPage: true });

      await tabs.getByRole('link', { name: 'Code aliases', exact: true }).click();
      await expect(page.getByTestId('gateway-code-aliases')).toBeVisible();
      expect(await overflow(page), 'code aliases overflow').toBeLessThanOrEqual(1);
      await page.screenshot({ path: test.info().outputPath(`code-aliases-${width}.png`), fullPage: true });

      await tabs.getByRole('link', { name: 'Subscription', exact: true }).click();
      await page.getByTestId('mqtt-technical-details').locator('summary').click();
      await expect(page.getByTestId('mqtt-client-id')).toBeVisible();
      expect(await overflow(page), 'subscription overflow').toBeLessThanOrEqual(1);
      await page.screenshot({ path: test.info().outputPath(`subscription-${width}.png`), fullPage: true });
      expect(errors).toEqual([]);
      expect(writes).toEqual([]);
    });
  }
});
