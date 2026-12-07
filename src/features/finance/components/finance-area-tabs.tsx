import { ValuationRatesLink } from './valuation-rates-link';
import { AreaTabs, type AreaTab } from '@/features/ux-kit/page-layout';
import { DEMAND_PATH } from '../model/finance-save-results';

/** The lists of Setup › Valuation (`/finance?tab=`); USD only (owner decision 9): no exchange rates. */
export type FinanceAreaTab = 'policies' | 'demand';

const TABS: readonly AreaTab[] = [
  { key: 'policies', label: 'Valuation policy', to: '/finance', testId: 'tab-policies' },
  { key: 'demand', label: 'Demand', to: DEMAND_PATH, testId: 'tab-demand' },
];

/** The one tab row of Valuation: Valuation policy · Demand, on the list page and on the policy pages (DECISIONS 2026-10-22). */
export function FinanceAreaTabs({ current }: { current: FinanceAreaTab }) {
  return <AreaTabs tabs={TABS} current={current} end={<ValuationRatesLink />} />;
}
