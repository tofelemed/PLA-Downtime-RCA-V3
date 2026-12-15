import { test, expect } from '@playwright/test';
import { openPeriodSection } from '../test-utils/period-sections';
import type { MonthCloseView } from '../../src/api/v2/types/month-close';
import { apiLogin, call, command, signIn } from './support/admin-helpers';
import { ACCOUNTING_USERS, readReconciliation } from './support/hdpe-accounting-world';

/** Final HDPE acceptance only: no fixture creation; the sole command must be refused without a write. */
test('the final locked month shows independent sign-offs and refuses a direct revision', async ({ page }) => {
  test.skip(process.env.HDPE_ONLY !== '1', 'Requires the completed final HDPE seed, including its locked previous month.');
  test.setTimeout(120_000);
  const author = await apiLogin(ACCOUNTING_USERS.author);
  const current = await call<MonthCloseView>(author.token, 'GET', '/v2/month-closes/current');
  expect(current.status).toBe(200);
  const previous = await call<MonthCloseView>(author.token, 'GET', `/v2/month-closes/${current.body.previousMonthKey}`);
  expect(previous.status).toBe(200);
  expect(previous.body.state).toBe('locked');
  await signIn(page, ACCOUNTING_USERS.author);
  await page.goto('/month-close');
  await page.getByTestId('close-month').selectOption(current.body.previousMonthKey);
  await expect(page).toHaveURL(new RegExp(`month=${current.body.previousMonthKey}`));
  await expect(page.getByTestId('close-state')).toHaveAttribute('data-state', 'locked');
  for (const id of ['signoff-quantities', 'signoff-finance', 'signoff-locked']) await expect(page.getByTestId(id)).toHaveAttribute('data-signed', 'true');
  expect(previous.body.signOffs.quantitiesClosedBy?.id).not.toBe(previous.body.signOffs.financeSignedOffBy?.id);
  await expect(page.getByTestId('step-reopen')).toHaveCount(0);
  const proposal = previous.body.prerequisites.openProposals.find((item) => item.planId && item.manualReason?.includes('Demo:'));
  expect(proposal, 'seeded locked-month proposal with a plan link').toBeDefined();
  // page 37: the sections are links in the navigation "Month close sections"
  await page.getByRole('navigation', { name: 'Month close sections' }).getByRole('link', { name: 'Proposals', exact: true }).click();
  // owner decision 2: the proposal's row opens its period (the former Review & close address now opens Accounting, owner P02 D2)
  await page.getByTestId('open-proposals').getByRole('row').filter({ hasText: proposal!.manualReason! }).first().click();
  await expect(page).toHaveURL(new RegExp(`/plans/${proposal!.planId}/periods/${proposal!.periodId}(\\?|#|$)`));
  const before = await readReconciliation(author.token, proposal!.periodId);
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'approved');
  await openPeriodSection(page, 'Accounting');
  // the page offers no Unlock on a locked month and says why (the month-lock note under the labels); the server still refuses a direct revision
  await expect(page.getByTestId('month-lock-banner')).toHaveAttribute('data-state', 'locked');
  await expect(page.getByTestId('month-lock-banner')).toContainText('approved figures change only through a correction proposal');
  await expect(page.getByTestId('wf-revise')).toHaveCount(0);
  const revise = await command<{ code?: string }>(author.token, `/v2/production-periods/${proposal!.periodId}/revise`, { approvedRevision: before.revision.revision, reason: 'Demo: verify the locked month refuses direct revision' });
  expect([revise.status, revise.body.code], JSON.stringify(revise.body)).toEqual([409, 'MONTH_LOCKED']);
  const after = await readReconciliation(author.token, proposal!.periodId);
  expect(after.revision).toMatchObject({ revision: before.revision.revision, lifecycle: 'approved' });
  expect(after.publishedRevision).toBe(before.publishedRevision);
});
