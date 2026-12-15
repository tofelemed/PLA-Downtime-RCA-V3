import { expect, type Page } from '@playwright/test';

/** The period page's tabs (owner P02 D2, 13 Dec 2026): Accounting · Actuals & quality · History. */
type PeriodTab = 'Accounting' | 'Actuals & quality' | 'History';
/** Former section names: Reconciliation, Review & close and Value were folded into Accounting; History & exports is History. */
type FormerSection = 'Reconciliation' | 'Review & close' | 'Value' | 'History & exports';
type PeriodSection = PeriodTab | FormerSection;

const TAB_OF: Readonly<Record<PeriodSection, PeriodTab>> = {
  Accounting: 'Accounting',
  Reconciliation: 'Accounting',
  'Review & close': 'Accounting',
  Value: 'Accounting',
  'Actuals & quality': 'Actuals & quality',
  History: 'History',
  'History & exports': 'History',
};

/** Open the tab that owns a control before checking its state or permissions (a former section name opens its tab). */
export async function openPeriodSection(page: Page, section: PeriodSection): Promise<void> {
  const tab = TAB_OF[section];
  const link = page.getByRole('navigation', { name: 'Period sections' }).getByRole('link', { name: tab, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('period-section-heading')).toHaveText(tab);
}
