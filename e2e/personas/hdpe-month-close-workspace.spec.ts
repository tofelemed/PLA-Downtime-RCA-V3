import { test, expect, type Page } from '@playwright/test';
import type { MonthCloseView } from '../../src/api/v2/types/month-close';
import { API, apiLogin, call, signIn } from './support/admin-helpers';
import { ACCOUNTING_USERS } from './support/hdpe-accounting-world';

const sections = ['Overview', 'Periods', 'Days', 'Proposals', 'History'] as const;
type Section = typeof sections[number];

/** Page 37: the sections are links in the navigation "Month close sections"; the current one has aria-current="page". */
const sectionLink = (page: Page, section: Section) =>
  page.getByRole('navigation', { name: 'Month close sections' }).getByRole('link', { name: section, exact: true });

/** What each section shows first (the tab panels are gone with the tab row of links). */
const SECTION_CONTENT: Record<Section, string> = {
  Overview: '[data-testid="close-sign-offs"]',
  Periods: '[data-testid="pending-periods"]',
  Days: '[data-testid="uncertified-days"]',
  Proposals: '[data-testid="open-proposals"]',
  History: '[data-testid="close-history"], [data-testid="close-history-empty"]',
};

async function expectSection(page: Page, section: Section): Promise<void> {
  await expect(sectionLink(page, section)).toHaveAttribute('aria-current', 'page');
  await expect(page.locator(SECTION_CONTENT[section]).first()).toBeVisible();
}

async function selectSection(page: Page, section: Section): Promise<void> {
  await sectionLink(page, section).click();
  await expectSection(page, section);
}

async function readMonth(email: string, selection: 'current' | 'previous'): Promise<MonthCloseView> {
  const session = await apiLogin(email);
  const current = await call<MonthCloseView>(session.token, 'GET', '/v2/month-closes/current');
  expect(current.status).toBe(200);
  if (selection === 'current') return current.body;
  const previous = await call<MonthCloseView>(session.token, 'GET', `/v2/month-closes/${current.body.previousMonthKey}`);
  expect(previous.status).toBe(200);
  return previous.body;
}

async function assertSample(page: Page, input: { id: string; shown: number; total: number }): Promise<void> {
  const list = page.getByTestId(input.id);
  await expect(list).toBeVisible();
  if (input.total === 0) { await expect(list.locator('table')).toHaveCount(0); return; }
  if (input.shown === 0) {
    await expect(list).toContainText(`${input.total} records reported; sample rows are unavailable.`); return;
  }
  await expect(list.locator('tbody tr')).toHaveCount(input.shown);
  // page 37: the line shows only when the list is capped
  if (input.shown < input.total) await expect(list).toContainText(`The first ${input.shown} of ${input.total} are listed.`);
  else await expect(list).not.toContainText('are listed.');
  await expect(list.getByRole('navigation', { name: /pages/ })).toHaveCount(0);
}

async function assertSection(page: Page, section: Section, view: MonthCloseView): Promise<void> {
  const p = view.prerequisites;
  if (section === 'Overview') {
    await expect(page.getByTestId('close-count-periods-value')).toHaveText(String(p.pendingCount));
    await expect(page.getByTestId('close-count-days-value')).toHaveText(String(p.days - p.certifiedDays));
    await expect(page.getByTestId('close-count-proposals-value')).toHaveText(String(p.openProposalCount));
    await expect(page.getByTestId('close-sign-offs')).toHaveCount(1);
    await expect(page.getByTestId('close-state')).toHaveAttribute('data-state', view.state);
    return;
  }
  await expect(page.getByTestId('close-sign-offs')).toHaveCount(0);
  if (section === 'Periods') {
    await assertSample(page, { id: 'pending-periods', shown: p.pending.length, total: p.pendingCount });
    // UI review 37.2: a row opens its period ("Open period ↗") when the server names its plan
    await expect(page.getByTestId('pending-periods').getByRole('link', { name: 'Open period', exact: true })).toHaveCount(p.pending.filter((item) => item.planId).length); // redesign: verify on run
    await expect(page.getByRole('link', { name: 'My work', exact: true })).toHaveAttribute('href', '/my-queue');
  } else if (section === 'Days') {
    await assertSample(page, { id: 'uncertified-days', shown: p.uncertifiedDays.length, total: p.days - p.certifiedDays });
    // the rows do not link (the empty line may link to the days left out below, page 37 ruling 27)
    await expect(page.getByTestId('uncertified-days').locator('table a')).toHaveCount(0);
  } else if (section === 'Proposals') {
    await assertSample(page, { id: 'open-proposals', shown: p.openProposals.length, total: p.openProposalCount });
    await expect(page.getByTestId('open-proposals').getByRole('link', { name: 'Open period', exact: true })).toHaveCount(p.openProposals.filter((item) => item.planId).length);
  } else {
    await expect(page.getByTestId(view.history.length ? 'close-history' : 'close-history-empty')).toBeVisible();
  }
}

test.describe('HDPE month-close sections and responsive read-only navigation', () => {
  test.describe.configure({ timeout: 120_000 });
  test.beforeEach(() => {
    test.skip(!API.includes(':4006/'), 'Run against the isolated HDPE UI database on port 4006.');
  });

  for (const width of [1280, 390]) for (const month of ['current', 'previous'] as const) {
    test(`${month} month counts, capped samples and keyboard navigation at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const view = await readMonth(ACCOUNTING_USERS.author, month);
      expect(view.state).toBe(month === 'previous' ? 'locked' : 'open');
      await signIn(page, ACCOUNTING_USERS.author);
      const requests: string[] = []; const errors: string[] = [];
      page.on('request', (request) => { if (request.url().includes('/v2/month-closes/')) requests.push(request.method()); });
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(`/month-close?month=${view.monthKey}&source=review`);
      await expect(page.getByTestId('month-label')).toHaveAttribute('data-month', view.monthKey); // page 37: the month is a select
      for (const section of sections) {
        await selectSection(page, section); await assertSection(page, section, view);
        expect(new URL(page.url()).searchParams.get('month')).toBe(view.monthKey);
        expect(new URL(page.url()).searchParams.get('source')).toBe('review');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${section} overflow`).toBeLessThanOrEqual(1);
        if (section === 'Overview' && width === 1280) {
          const signOffs = await page.getByTestId('close-sign-offs').boundingBox();
          expect(signOffs).not.toBeNull(); expect(signOffs!.y).toBeLessThan(900);
        }
        await page.screenshot({ path: test.info().outputPath(`${month}-${width}-${section.toLowerCase()}.png`), fullPage: true });
      }
      expect(requests).toEqual(['GET']);
      await page.goBack(); await expect(sectionLink(page, 'Proposals')).toHaveAttribute('aria-current', 'page');
      await page.goForward(); await expect(sectionLink(page, 'History')).toHaveAttribute('aria-current', 'page');
      await page.reload(); await expectSection(page, 'History');
      // page 37: links in Tab order (no Home key on a row of links); Enter opens the focused section
      await sectionLink(page, 'Overview').focus();
      await page.keyboard.press('Tab');
      await expect(sectionLink(page, 'Periods')).toBeFocused(); // redesign: verify on run
      await page.keyboard.press('Shift+Tab');
      await expect(sectionLink(page, 'Overview')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('close-sign-offs')).toBeVisible();
      expect(requests.every((method) => method === 'GET')).toBe(true); expect(errors).toEqual([]);
    });
  }

  test('month navigation and count links preserve the selected section and query context', async ({ page }) => {
    const current = await readMonth(ACCOUNTING_USERS.accountant, 'current');
    await signIn(page, ACCOUNTING_USERS.accountant);
    await page.goto(`/month-close?month=${current.monthKey}&section=proposals&source=queue`);
    await page.getByTestId('month-previous').click();
    await expect(page.getByTestId('month-label')).toHaveAttribute('data-month', current.previousMonthKey);
    await expect(sectionLink(page, 'Proposals')).toHaveAttribute('aria-current', 'page');
    expect(new URL(page.url()).searchParams.get('source')).toBe('queue');
    await page.goBack(); await expect(page.getByTestId('month-label')).toHaveAttribute('data-month', current.monthKey);
    await page.goForward(); await expect(page.getByTestId('month-label')).toHaveAttribute('data-month', current.previousMonthKey);
    await selectSection(page, 'Overview');
    for (const section of ['periods', 'days', 'proposals']) {
      // page 37: each count is a tile whose drill link opens the section
      await page.getByTestId(`close-count-${section}`).getByRole('link').click(); // redesign: verify on run
      expect(new URL(page.url()).searchParams.get('section')).toBe(section);
      expect(new URL(page.url()).searchParams.get('month')).toBe(current.previousMonthKey);
      await selectSection(page, 'Overview');
    }
  });

  test('a viewer has no month-close command controls in any section', async ({ page }) => {
    await signIn(page, ACCOUNTING_USERS.viewer);
    await page.goto('/month-close?section=invalid');
    await expect(sectionLink(page, 'Overview')).toHaveAttribute('aria-current', 'page');
    for (const section of sections) {
      await selectSection(page, section);
      for (const step of ['close-quantities', 'materiality-review', 'finance-sign-off', 'lock', 'reopen']) {
        await expect(page.getByTestId(`step-${step}`)).toHaveCount(0);
      }
    }
  });
});
