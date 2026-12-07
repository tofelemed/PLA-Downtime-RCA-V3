import { test, expect, type Page } from '@playwright/test';
import { loginViaUI } from '../test-utils/auth-helpers';
import { policiesOf, type PolicySummary } from '../test-utils/finance-world';
import { confirmDialog, fillDateTime } from './support/codes-finance-ui';
import { api, itemsOf, post } from './support/manager-api';
import { expectRefused } from './support/hidden-controls';
import { ADMINS, PREFIX, sessionOf, shortId, type Session } from './support/manager-users';
import { ensureFinanceUsers, FINANCE_APPROVER, FINANCE_MAINTAINER, financePage, type FinanceUsers } from '../test-utils/finance-users';

/**
 * Manager approver persona — journeys 6 and 7:
 * 6. Finance (`/finance`, plan 2.6 UI; SME V1 14 Oct 2026, finance roles; USD only, owner decision 9):
 *    Mei and Oliver (manager approvers) see no draft button and are refused policy writes with 403
 *    FORBIDDEN_ROLE. The E2E finance maintainer (registered by Anna, granted `finance_maintainer`) drafts a
 *    2099 policy version without an approve control; the E2E finance approver signs it off (author/approver
 *    SoD is covered by finance-valuation.spec.ts). Demo Plant's approved policy versions stay as they were.
 * 7. Feature flags: no screen exists for them (the frontend only reads flags), so Anna switches a flag
 *    that is already on through the API (a no-op, never off) and the audit log shows the entry; the
 *    flag-gated menu entries stay visible.
 * Data: policy version notes `P-MGR-policy …` — kept.
 */
let mei: Session;
let oliver: Session;
let anna: Session;
let finance: FinanceUsers = { maintainer: '', approver: '' };
let policiesBefore: PolicySummary[] = [];
const suffix = shortId();
const policyNotes = `${PREFIX}policy ${suffix}`;

test.describe.configure({ mode: 'serial', timeout: 180_000 });

/** The policy version's page (looked up by its notes through the API). */
async function openPolicy(page: Page, token: string, notes: string): Promise<void> {
  const id = (await policiesOf(token)).find((p) => p.notes === notes)?.id;
  expect(id, `policy ${notes}`).toBeDefined();
  await page.goto(`/finance/policies/${id}`);
  await expect(page.getByTestId('policy-detail')).toBeVisible({ timeout: 60_000 });
}

test.describe('Manager persona — finance approvals and feature flags', () => {
  test.beforeAll(async () => {
    [mei, oliver, anna] = await Promise.all([sessionOf(ADMINS.mei), sessionOf(ADMINS.oliver), sessionOf(ADMINS.anna)]);
    // Anna (TenantAdmin) registers the E2E finance users and grants their finance roles in Demo Plant
    finance = await ensureFinanceUsers(anna.token, anna.token, { tenantId: anna.tenantId, organizationId: anna.organizationId });
    policiesBefore = await policiesOf(mei.token);
  });

  test('J6a SME V1: Mei (manager approver) no longer drafts policies: no button, 403 FORBIDDEN_ROLE', async ({ page }) => {
    await loginViaUI(page, ADMINS.mei.email, ADMINS.mei.password);
    await expect(page.locator('a[href="/finance"]').first()).toBeVisible();
    await page.goto('/finance?tab=policies');
    await expect(page.getByTestId('policies-tab')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('policy-new')).toHaveCount(0);
    const policy = { defaultBasis: 'contribution_margin', timeBasisRule: 'exclusive', reportingCurrencies: ['USD'], effectiveFrom: '2099-01-01T00:00:00Z' };
    expectRefused(await post(mei.token, '/v2/valuation-policies', policy), 'FORBIDDEN_ROLE');
  });

  test('J6b valuation policy: the finance maintainer drafts, Oliver cannot approve (403 FORBIDDEN_ROLE), the finance approver approves; older versions unchanged', async ({ browser }) => {
    const author = await financePage(browser, FINANCE_MAINTAINER);
    await author.goto('/finance');
    // page 55: the banner shows only while the plant has no approved policy version (`data-approved="false"`)
    await expect(author.getByTestId('policies-tab')).toBeVisible({ timeout: 60_000 });
    if (policiesBefore.some((policy) => policy.approved)) await expect(author.getByTestId('policy-banner')).toHaveCount(0);
    else await expect(author.getByTestId('policy-banner')).toHaveAttribute('data-approved', 'false');
    await author.getByTestId('policy-new').click();
    await fillDateTime(author, 'Starts', '2099-01-01T00:00');
    await author.fill('#policyNotes', policyNotes);
    await author.getByTestId('policy-save').click();
    await author.getByRole('dialog', { name: /^Version \d+ saved \(not approved\)$/ }).getByRole('link', { name: 'View policy version' }).click({ timeout: 20_000 });
    await expect(author.getByTestId('policy-detail')).toHaveAttribute('data-status', 'unapproved', { timeout: 20_000 });
    // a maintainer never signs off (SME V1): no approve control
    await expect(author.getByTestId('policy-approve-start')).toHaveCount(0);
    const drafted = (await policiesOf(finance.maintainer)).find((p) => p.notes === policyNotes);
    expectRefused(await post(oliver.token, `/v2/valuation-policies/${drafted?.id}/approve`, {}), 'FORBIDDEN_ROLE');
    expect((await policiesOf(oliver.token)).find((p) => p.notes === policyNotes)?.approved).toBe(false);
    await author.context().close();

    const approver = await financePage(browser, FINANCE_APPROVER);
    await openPolicy(approver, finance.approver, policyNotes);
    await approver.getByTestId('policy-approve-start').click();
    await confirmDialog(approver, `Approve version ${drafted?.version}`);
    await expect(approver.getByTestId('policy-detail')).toHaveAttribute('data-status', 'approved', { timeout: 20_000 });
    const after = await policiesOf(oliver.token);
    expect(after.find((p) => p.notes === policyNotes)?.approved).toBe(true);
    expect(after.filter((p) => p.notes !== policyNotes)).toEqual(policiesBefore); // the owner's versions are untouched
    await approver.context().close();
  });

  test('J7 feature flags: no screen; Anna sets an already-on flag on through the API (no-op, audited); menu entries stay', async ({ page }) => {
    const flags = await api<{ items: Array<{ key: string; enabled: boolean }> }>(anna.token, 'GET', '/v2/feature-flags');
    expect(flags.status).toBe(200);
    expect(flags.body.items.every((flag) => flag.enabled)).toBe(true);
    const rca = flags.body.items.find((flag) => flag.key === 'v2.rca');
    expect(rca?.enabled).toBe(true);
    const since = new Date().toISOString();
    const set = await api<{ key: string; enabled: boolean }>(anna.token, 'PUT', '/v2/feature-flags/v2.rca', { enabled: true });
    expect([set.status, set.body.enabled]).toEqual([200, true]);
    const again = await api<{ items: Array<{ key: string; enabled: boolean }> }>(anna.token, 'GET', '/v2/feature-flags');
    expect(again.body.items.every((flag) => flag.enabled)).toBe(true);

    interface AuditRow { action: string; entityType: string; details: string | null; userId: string | null }
    const flagAudit = async (): Promise<AuditRow | null> => {
      const logs = await api<AuditRow[]>(anna.token, 'GET', `/audit-logs?userId=${anna.userId}&startDate=${encodeURIComponent(since)}&limit=50`);
      return itemsOf(logs.body).find((log) => (log.details ?? '').includes('feature-flags/v2.rca')) ?? null;
    };
    await expect.poll(flagAudit, { timeout: 15_000 }).not.toBeNull(); // the global interceptor logs the mutating request
    const entry = await flagAudit();
    expect(entry?.action).toBe('UPDATE');
    expect(entry?.userId).toBe(anna.userId);

    await loginViaUI(page, ADMINS.anna.email, ADMINS.anna.password);
    // page 43: /master-data redirects to the Setup guide, the menu's Setup entry
    for (const href of ['/downtime', '/planning', '/equipment-setup', '/finance']) await expect(page.locator(`nav a[href="${href}"]`)).toBeVisible();
    await expect(page.locator('nav a[href="/admin"]')).toBeVisible(); // Admin Panel: plant-level tabs for a TenantAdmin
  });
});
