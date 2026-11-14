import { useProductionByProduct } from '@/api/v2/queries/ops-reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { scopeBase, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { CapacityUnavailableNote } from '@/features/pla-analytics/reports/declared-capacity';
import { useDeclaredCapacity } from '@/features/pla-analytics/reports/use-declared-capacity';
import { ProductionRows } from './production-rows';

const PRODUCTION_INFO =
  'Output per product: plan, actual and plan attainment, prime, wide spec, off-grade and prime yield beside the capacity, from the shown runs. A product marked "Actuals incomplete" may still change; "No plan" when no plan target covers it.';

/**
 * Output per product (R1): plan, actual and attainment, prime, wide spec and off-grade beside the capacity —
 * the server's sums of the shown runs; a product with incomplete actuals carries its badge. On a declared plant the
 * Capacity column leaves and the not-available line sits once under the table (owner D22, page 40 Ask 1).
 */
export function ProductionTable({ scope, title, testId }: { scope: AnalyticsScope; title: string; testId: string }) {
  const env = useEventHubEnv();
  const query = useProductionByProduct({ ...scopeBase(scope), groupBy: 'total' }, env.timezone);
  const rows = query.data?.data.rows ?? [];
  const { declared } = useDeclaredCapacity();
  return (
    <AnalyticsCard title={title} testId={testId} query={query} response={query.data} approvedOnly={scope.approvedOnly} isEmpty={query.data !== undefined && rows.length === 0} emptyText="No production periods start on these dates." info={PRODUCTION_INFO}>
      <ProductionRows rows={rows} caption={title} withoutCapacity={declared} />
      {declared && <CapacityUnavailableNote columns="Capacity" />}
    </AnalyticsCard>
  );
}
