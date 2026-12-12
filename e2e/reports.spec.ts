import { test, expect } from '@playwright/test';
import { loginViaAPI } from './test-utils/auth-helpers';

test.describe('Reports Module', () => {
  test.beforeEach(async ({ page }) => {
    await loginViaAPI(page);
  });

  test('reports opens on four type cards; a card opens its own page', async ({ page }) => {
    await page.goto('/reports');
    await expect(page.getByTestId('reports-landing')).toBeVisible({ timeout: 15000 });
    for (const type of ['pla', 'downtime', 'reliability', 'management']) await expect(page.getByTestId(`report-type-${type}`)).toBeVisible();
    await page.getByTestId('open-report-type-downtime').click();
    await expect(page).toHaveURL(/\/reports\/downtime/);
    await expect(page.getByRole('heading', { name: 'Downtime', level: 1 })).toBeVisible({ timeout: 15000 });
  });

  test('the OEE and downtime report loads; an older ?view= link lands on its type page', async ({ page }) => {
    await page.goto('/reports?view=production');
    await expect(page).toHaveURL(/\/reports\/downtime\?.*view=production/);
    await expect(page.getByTestId('reports-v2')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('report-oee')).toBeVisible({ timeout: 15000 });
  });

  test('the report dropdown opens each report of the type and keeps it in the URL', async ({ page }) => {
    const views = [['pla', 'reconciliation'], ['pla', 'value'], ['management', 'exports'], ['downtime', 'production']] as const;
    for (const [type, view] of views) {
      await page.goto(`/reports/${type}`);
      await expect(page.getByTestId('reports-v2')).toBeVisible({ timeout: 15000 });
      await page.getByTestId('report-view').selectOption(view);
      await expect(page).toHaveURL(new RegExp(`view=${view}`));
    }
  });

  test('audit page loads as dedicated page', async ({ page }) => {
    await page.goto('/audit');
    await expect(page).toHaveURL(/\/audit$/);
    await expect(page.getByRole('heading', { name: 'Audit log', level: 1 })).toBeVisible({ timeout: 15000 });
  });
});
