import type { AnalyticsScope } from '../model/analytics-scope';
import { parsePeriodListFilter } from '../model/period-list';
import { PeriodList } from './period-list';
import { QualityTab } from './quality-tab';
import { ReconciliationTab } from './reconciliation-tab';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * Reconciliation page: two views in the row under the tabs (`?inspection=`, page 6 ruling 1) — status counts (a count
 * opens its period list, `?periods=<state>`, UX D-6) or actuals quality.
 */
export function ReconciliationView({ scope }: { scope: AnalyticsScope }) {
  const [params] = useLatestSearchParams();
  const filter = parsePeriodListFilter(params);
  const status = filter ? <PeriodList scope={scope} filter={filter} /> : <ReconciliationTab scope={scope} />;
  return params.get('inspection') === 'quality' ? <QualityTab scope={scope} /> : status;
}
